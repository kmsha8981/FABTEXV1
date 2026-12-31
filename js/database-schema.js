(() => {
  "use strict";
  const root = document.querySelector(".database-schema-content");
  if (!root || root.dataset.initialized === "true") return;
  root.dataset.initialized = "true";

  const $ = selector => root.querySelector(selector);
  const el = {
    status: $("#schemaStatus"), name: $("#schemaDatabaseName"), version: $("#schemaDatabaseVersion"),
    stores: $("#schemaStoreCount"), indexes: $("#schemaIndexCount"), list: $("#schemaObjectList"),
    leftHeading: $("#schemaLeftHeading"), leftCount: $("#schemaLeftCount"),
    selectedName: $("#schemaSelectedName"), selectedDescription: $("#schemaSelectedDescription"),
    detail: $("#schemaDetailContent"), tag: $("#schemaViewTag"), preview: $("#schemaStructurePreview"),
    previewHeading: $("#schemaPreviewHeading"), previewDescription: $("#schemaPreviewDescription"),
    search: $("#schemaSearch"), refresh: $("#schemaRefresh"),
    recordsSection: $("#schemaRecordsSection"), recordsSummary: $("#schemaRecordsSummary"),
    recordsTable: $("#schemaRecordsTable"), recordsPageInfo: $("#schemaRecordsPageInfo"),
    recordsPrev: $("#schemaRecordsPrev"), recordsNext: $("#schemaRecordsNext"),
    exportPanel: $("#schemaExportPanel"), exportStores: $("#schemaExportStores"), exportCount: $("#schemaExportSelectedCount"),
    exportButton: $("#schemaExportButton"), exportStatus: $("#schemaExportStatus"), exportAll: $("#schemaExportSelectAll"), exportClear: $("#schemaExportClear")
  };
  let report = null;
  let activeView = "index";
  let selectedStore = "";
  let recordPage = 0;
  const recordPageSize = 50;
  let recordRenderToken = 0;

  function status(message, kind = "") {
    if (el.status) {
      el.status.textContent = message;
      el.status.className = "schema-status" + (kind ? " is-" + kind : "");
    }
    window.FABTEXTopbarNotification?.show(message, kind === "error" ? "error" : kind === "success" ? "success" : "info");
  }
  function typeName(value) {
    if (value === null) return "Null";
    if (value instanceof Date) return "Date";
    if (Array.isArray(value)) return "Array";
    if (typeof value === "number") return Number.isInteger(value) ? "Integer / Number" : "Number";
    if (typeof value === "object") return "Object";
    if (typeof value === "boolean") return "Boolean";
    return typeof value;
  }
  function mergeType(oldType, nextType) {
    if (!oldType || oldType === nextType || oldType.split(" | ").includes(nextType)) return oldType || nextType;
    return oldType + " | " + nextType;
  }
  function keyPathText(path) {
    if (Array.isArray(path)) return path.join(", ");
    return path == null ? "(out-of-line key)" : String(path);
  }
  function inspectFields(db, storeName, meta) {
    return new Promise((resolve, reject) => {
      const fields = new Map();
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const request = store.openCursor();
      let inspected = 0;
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        inspected++;
        const value = cursor.value;
        if (value && typeof value === "object" && !Array.isArray(value)) {
          Object.keys(value).forEach(key => fields.set(key, mergeType(fields.get(key), typeName(value[key]))));
        }
        cursor.continue();
      };
      request.onerror = () => reject(request.error || new Error("Unable to inspect " + storeName));
      tx.oncomplete = () => {
        const declared = [];
        if (typeof meta.keyPath === "string") declared.push(meta.keyPath);
        else if (Array.isArray(meta.keyPath)) declared.push(...meta.keyPath);
        meta.indexes.forEach(index => {
          if (typeof index.keyPath === "string") declared.push(index.keyPath);
          else if (Array.isArray(index.keyPath)) declared.push(...index.keyPath);
        });
        declared.forEach(key => { if (!fields.has(key)) fields.set(key, "Unknown (declared key/index)"); });
        resolve({ fields: [...fields.entries()].sort((a, b) => a[0].localeCompare(b[0])), inspected });
      };
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Read-only inspection failed for " + storeName));
    });
  }
  function openExisting(name, known) {
    if (!known.has(name)) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      let finished = false;
      request.onupgradeneeded = () => {
        try { request.transaction.abort(); } catch (_) {}
        if (!finished) { finished = true; reject(new Error("Database changed during inspection. Opening was aborted to prevent creation or upgrade.")); }
      };
      request.onsuccess = () => {
        if (finished) { request.result.close(); return; }
        finished = true; resolve(request.result);
      };
      request.onerror = () => {
        if (!finished) { finished = true; reject(request.error || new Error("Could not open existing database.")); }
      };
      request.onblocked = () => {
        if (!finished) { finished = true; reject(new Error("Inspection is blocked by another open tab. Close other FABTEX tabs and retry.")); }
      };
    });
  }
  async function inspect() {
    if (!("indexedDB" in window) || typeof indexedDB.databases !== "function") {
      throw new Error("Safe database enumeration is unavailable in this browser. Inspection stopped without opening a database.");
    }
    const listed = await indexedDB.databases();
    const names = new Set(listed.map(item => item.name).filter(Boolean));
    if (!names.has("FABTEX_DB")) throw new Error("FABTEX_DB was not found in this browser profile. No database was created.");
    const db = await openExisting("FABTEX_DB", names);
    if (!db) throw new Error("FABTEX_DB is unavailable.");
    try {
      const stores = [];
      let indexCount = 0;
      for (const name of Array.from(db.objectStoreNames)) {
        const tx = db.transaction(name, "readonly");
        const objectStore = tx.objectStore(name);
        const indexes = Array.from(objectStore.indexNames).map(indexName => {
          const index = objectStore.index(indexName);
          return { name: index.name, keyPath: index.keyPath, unique: index.unique, multiEntry: index.multiEntry };
        });
        indexCount += indexes.length;
        const meta = { name, keyPath: objectStore.keyPath, autoIncrement: objectStore.autoIncrement, indexes };
        const result = await inspectFields(db, name, meta);
        stores.push({ ...meta, fields: result.fields, inspected: result.inspected });
      }
      return { name: db.name, version: db.version, stores, indexCount };
    } finally { db.close(); }
  }
  function selected() { return report && report.stores.find(store => store.name === selectedStore); }
  function escapeIdentifier(value) { return '"' + String(value).replace(/"/g, '""') + '"'; }
  function sqlType(type) {
    if (/Boolean|Integer|Number/.test(type)) return "REAL";
    if (/String|Date/.test(type)) return "TEXT";
    if (/Array|Object/.test(type)) return "TEXT /* JSON representation */";
    return "TEXT /* type not inferred */";
  }
  function sqlFor(store) {
    const keys = Array.isArray(store.keyPath) ? store.keyPath : (typeof store.keyPath === "string" ? [store.keyPath] : []);
    const lines = store.fields.map(([name, type]) => "  " + escapeIdentifier(name) + " " + sqlType(type));
    if (!lines.length) lines.push("  /* No record fields observed in inspected sample */");
    if (keys.length) lines.push("  PRIMARY KEY (" + keys.map(escapeIdentifier).join(", ") + ")");
    else if (store.autoIncrement) lines.push("  /* IndexedDB auto-increment key; no SQL field declared */");
    const output = ["CREATE TABLE " + escapeIdentifier(store.name) + " (", lines.join(",\n"), ");"];
    store.indexes.forEach(index => {
      const paths = Array.isArray(index.keyPath) ? index.keyPath : [index.keyPath];
      if (index.multiEntry || !paths.every(path => typeof path === "string")) {
        output.push("-- Index " + index.name + " is not directly mapped (multiEntry or unsupported key path).");
      } else {
        output.push("CREATE " + (index.unique ? "UNIQUE " : "") + "INDEX " + escapeIdentifier(index.name) +
          " ON " + escapeIdentifier(store.name) + " (" + paths.map(escapeIdentifier).join(", ") + ");");
      }
    });
    return output.join("\n");
  }
  function indexForField(store, field) {
    const found = store.indexes.filter(index => {
      const paths = Array.isArray(index.keyPath) ? index.keyPath : [index.keyPath];
      return paths.includes(field);
    });
    return found.map(index => index.name + (index.unique ? " (Unique)" : "") + (index.multiEntry ? " (Multi-entry)" : "")).join(", ");
  }
  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  function renderFieldTable(store, includeIndex) {
    const table = make("table", "schema-fields-table schema-field-matrix");
    const head = make("thead");
    const names = make("tr");
    names.appendChild(make("th", "schema-meta-label", "Field Name"));
    store.fields.forEach(([field]) => names.appendChild(make("th", "", field)));
    head.appendChild(names);
    [["Data Type", field => store.fields.find(item => item[0] === field)?.[1] || "—"],
     ["Key / Constraint", field => {
       const paths = Array.isArray(store.keyPath) ? store.keyPath : [store.keyPath];
       return paths.includes(field) ? "PRIMARY KEY" : "—";
     }],
     ["Index", field => indexForField(store, field) || "—"]].forEach(([label, getValue]) => {
       const row = make("tr");
       row.appendChild(make("th", "schema-meta-label", label));
       store.fields.forEach(([field]) => row.appendChild(make("td", "", getValue(field))));
       head.appendChild(row);
     });
    table.appendChild(head);
    return table;
  }
  function displayValue(value) {
    if (value === undefined) return "—";
    if (value === null) return "null";
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "object") {
      try { return JSON.stringify(value); } catch (_) { return "[Complex value]"; }
    }
    return String(value);
  }
  function readRecordPage(storeName, offset, limit) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("FABTEX_DB");
      let finished = false;
      request.onupgradeneeded = () => {
        try { request.transaction.abort(); } catch (_) {}
        if (!finished) { finished = true; reject(new Error("Database upgrade was detected; read-only inspection was aborted.")); }
      };
      request.onerror = () => {
        if (!finished) { finished = true; reject(request.error || new Error("Unable to open existing database.")); }
      };
      request.onsuccess = () => {
        const db = request.result;
        if (finished) { db.close(); return; }
        finished = true;
        if (!db.objectStoreNames.contains(storeName)) { db.close(); reject(new Error("Selected object store is no longer available.")); return; }
        try {
          const tx = db.transaction(storeName, "readonly");
          const objectStore = tx.objectStore(storeName);
          const countRequest = objectStore.count();
          const rows = [];
          let skipped = 0;
          const cursorRequest = objectStore.openCursor();
          cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor || rows.length >= limit) return;
            if (skipped < offset) { skipped++; cursor.continue(); return; }
            rows.push(cursor.value);
            cursor.continue();
          };
          cursorRequest.onerror = () => { try { tx.abort(); } catch (_) {} };
          tx.oncomplete = () => { db.close(); resolve({ rows, total: countRequest.result }); };
          tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("Record read failed.")); };
        } catch (error) { db.close(); reject(error); }
      };
    });
  }
  async function renderRecords(store) {
    if (activeView !== "index") { el.recordsSection.hidden = true; return; }
    el.recordsSection.hidden = false;
    const token = ++recordRenderToken;
    el.recordsTable.replaceChildren(make("div", "schema-empty", "Loading existing records..."));
    try {
      const result = await readRecordPage(store.name, recordPage * recordPageSize, recordPageSize);
      if (token !== recordRenderToken || selectedStore !== store.name || activeView !== "index") return;
      const totalPages = Math.max(1, Math.ceil(result.total / recordPageSize));
      if (recordPage >= totalPages) recordPage = totalPages - 1;
      el.recordsSummary.textContent = result.total + " records • Showing " +
        (result.total ? recordPage * recordPageSize + 1 : 0) + "–" +
        Math.min((recordPage + 1) * recordPageSize, result.total) + " of " + result.total;
      el.recordsPageInfo.textContent = "Page " + (recordPage + 1) + " of " + totalPages;
      el.recordsPrev.disabled = recordPage <= 0;
      el.recordsNext.disabled = recordPage >= totalPages - 1;
      const table = make("table", "schema-records-table");
      const head = make("thead");
      const header = make("tr");
      header.appendChild(make("th", "", "#"));
      store.fields.forEach(([field]) => header.appendChild(make("th", "", field)));
      head.appendChild(header); table.appendChild(head);
      const body = make("tbody");
      result.rows.forEach((record, index) => {
        const row = make("tr");
        row.appendChild(make("td", "", recordPage * recordPageSize + index + 1));
        store.fields.forEach(([field]) => row.appendChild(make("td", "schema-record-value", displayValue(record && typeof record === "object" ? record[field] : undefined))));
        body.appendChild(row);
      });
      if (!result.rows.length) {
        const row = make("tr"); row.appendChild(make("td", "schema-empty", "No records in this object store.") );
        row.firstChild.colSpan = Math.max(1, store.fields.length + 1); body.appendChild(row);
      }
      table.appendChild(body);
      el.recordsTable.replaceChildren(table);
    } catch (error) {
      if (token !== recordRenderToken) return;
      el.recordsSummary.textContent = "Record inspection unavailable";
      el.recordsTable.replaceChildren(make("div", "schema-empty", error.message || "Unable to read records."));
    }
  }
  const exportSelection = new Set();
  function selectedExportStores() {
    return report ? report.stores.filter(store => exportSelection.has(store.name)) : [];
  }
  function renderExportStores() {
    if (!el.exportStores) return;
    el.exportStores.replaceChildren();
    (report?.stores || []).forEach(store => {
      const label = make("label", "schema-export-store");
      const checkbox = make("input");
      checkbox.type = "checkbox"; checkbox.checked = exportSelection.has(store.name);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) exportSelection.add(store.name); else exportSelection.delete(store.name);
        updateExportState();
      });
      label.appendChild(checkbox); label.appendChild(make("span", "", store.name));
      el.exportStores.appendChild(label);
    });
    updateExportState();
  }
  function updateExportState() {
    const count = selectedExportStores().length;
    el.exportCount.textContent = count + (count === 1 ? " selected" : " selected");
    el.exportButton.disabled = count === 0;
  }
  function csvCell(value) {
    let textValue = value === undefined ? "" : value === null ? "null" :
      value instanceof Date ? value.toISOString() :
      typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/^[=+@\\-\\t\\r]/.test(textValue)) textValue = "'" + textValue;
    return '"' + textValue.replace(/"/g, '""') + '"';
  }
  function recordsToCsv(store, records) {
    const headers = store.fields.map(([field]) => field);
    if (!headers.length) return "\uFEFF";
    const rows = [headers.map(csvCell).join(",")];
    records.forEach(record => rows.push(headers.map(field => csvCell(record && typeof record === "object" ? record[field] : undefined)).join(",")));
    return "\uFEFF" + rows.join("\r\n");
  }
  function readAllRecords(storeName) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("FABTEX_DB");
      let settled = false;
      request.onupgradeneeded = () => {
        try { request.transaction.abort(); } catch (_) {}
        if (!settled) { settled = true; reject(new Error("Database upgrade detected; export stopped safely.")); }
      };
      request.onerror = () => { if (!settled) { settled = true; reject(request.error || new Error("Unable to open database.")); } };
      request.onsuccess = () => {
        const db = request.result;
        if (settled) { db.close(); return; }
        settled = true;
        if (!db.objectStoreNames.contains(storeName)) { db.close(); reject(new Error("Store no longer exists: " + storeName)); return; }
        try {
          const tx = db.transaction(storeName, "readonly"), rows = [];
          const cursor = tx.objectStore(storeName).openCursor();
          cursor.onsuccess = () => { const item = cursor.result; if (item) { rows.push(item.value); item.continue(); } };
          cursor.onerror = () => { try { tx.abort(); } catch (_) {} };
          tx.oncomplete = () => { db.close(); resolve(rows); };
          tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || new Error("Read failed: " + storeName)); };
        } catch (error) { db.close(); reject(error); }
      };
    });
  }
  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }
  function makeZip(files) {
    const encoder = new TextEncoder(), local = [], central = [];
    let offset = 0;
    const stamp = new Date(), dosTime = (stamp.getHours() << 11) | (stamp.getMinutes() << 5) | Math.floor(stamp.getSeconds() / 2);
    const dosDate = ((Math.max(1980, stamp.getFullYear()) - 1980) << 9) | ((stamp.getMonth() + 1) << 5) | stamp.getDate();
    const u16 = (view, at, value) => view.setUint16(at, value, true);
    const u32 = (view, at, value) => view.setUint32(at, value, true);
    files.forEach(file => {
      const name = encoder.encode(file.name), data = encoder.encode(file.content), crc = crc32(data);
      const header = new Uint8Array(30 + name.length), hv = new DataView(header.buffer);
      u32(hv,0,0x04034b50); u16(hv,4,20); u16(hv,6,0x0800); u16(hv,8,0);
      u16(hv,10,dosTime); u16(hv,12,dosDate); u32(hv,14,crc); u32(hv,18,data.length); u32(hv,22,data.length);
      u16(hv,26,name.length); u16(hv,28,0); header.set(name,30);
      local.push(header,data);
      const entry = new Uint8Array(46 + name.length), ev = new DataView(entry.buffer);
      u32(ev,0,0x02014b50); u16(ev,4,20); u16(ev,6,20); u16(ev,8,0x0800); u16(ev,10,0);
      u16(ev,12,dosTime); u16(ev,14,dosDate); u32(ev,16,crc); u32(ev,20,data.length); u32(ev,24,data.length);
      u16(ev,28,name.length); u16(ev,30,0); u16(ev,32,0); u16(ev,34,0); u16(ev,36,0); u32(ev,38,0); u32(ev,42,offset);
      entry.set(name,46); central.push(entry); offset += header.length + data.length;
    });
    const centralSize = central.reduce((sum,item)=>sum+item.length,0);
    const end = new Uint8Array(22), view = new DataView(end.buffer);
    u32(view,0,0x06054b50); u16(view,4,0); u16(view,6,0); u16(view,8,files.length); u16(view,10,files.length);
    u32(view,12,centralSize); u32(view,16,offset); u16(view,20,0);
    return new Blob([...local,...central,end],{type:"application/zip"});
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function exportSelected() {
    const stores = selectedExportStores();
    if (!stores.length) return;
    el.exportButton.disabled = true;
    el.exportStatus.textContent = "Reading selected stores using read-only transactions...";
    try {
      const files = [];
      for (const store of stores) {
        const records = await readAllRecords(store.name);
        files.push({ name: store.name.replace(/[^a-z0-9._-]+/gi, "_") + ".csv", content: recordsToCsv(store, records) });
      }
      if (files.length === 1) {
        downloadBlob(new Blob([files[0].content], {type:"text/csv;charset=utf-8"}), files[0].name);
      } else {
        downloadBlob(makeZip(files), "FABTEX_IndexDB_Export.zip");
      }
      el.exportStatus.textContent = "Export prepared: " + files.length + " store(s). Database data was not modified.";
    } catch (error) {
      el.exportStatus.textContent = error.message || "Export failed. No database changes were made.";
    } finally { updateExportState(); }
  }
  function renderFirebase(store) {
    const layout = make("div", "schema-firebase-layout");
    const documentPane = make("section", "schema-firebase-document");
    documentPane.appendChild(make("div", "schema-subheading", "DOCUMENT STRUCTURE"));
    const doc = make("div", "schema-document-card");
    doc.appendChild(make("span", "schema-document-icon", "▤"));
    const docText = make("div");
    docText.appendChild(make("strong", "", "Document shape"));
    docText.appendChild(make("small", "", "Conceptual schema • no live document read"));
    doc.appendChild(docText); documentPane.appendChild(doc);
    documentPane.appendChild(make("p", "schema-firebase-note", "Firestore document IDs and field values are not generated or displayed."));
    const fieldsPane = make("section", "schema-firebase-fields");
    fieldsPane.appendChild(make("div", "schema-subheading", "FIELDS"));
    store.fields.forEach(([field, type]) => {
      const item = make("div", "schema-firebase-field");
      const left = make("div");
      left.appendChild(make("strong", "", field));
      left.appendChild(make("small", "", type));
      item.appendChild(left);
      item.appendChild(make("span", "schema-field-kind", "Field"));
      fieldsPane.appendChild(item);
    });
    if (!store.fields.length) fieldsPane.appendChild(make("div", "schema-empty", "No field metadata available."));
    layout.appendChild(documentPane); layout.appendChild(fieldsPane);
    return layout;
  }
  function render() {
    if (!report) return;
    const query = el.search.value.trim().toLowerCase();
    const matches = report.stores.filter(store => store.name.toLowerCase().includes(query) ||
      store.fields.some(([field, type]) => (field + " " + type).toLowerCase().includes(query)));
    if (!matches.some(store => store.name === selectedStore)) selectedStore = (matches[0] || {}).name || "";
    el.exportPanel.hidden = activeView !== "index";
    el.leftHeading.textContent = activeView === "firebase" ? "COLLECTIONS" : "TABLES";
    el.leftCount.textContent = String(matches.length);
    el.list.replaceChildren();
    matches.forEach(store => {
      const button = make("button", "schema-object-button" + (store.name === selectedStore ? " is-selected" : ""));
      button.type = "button";
      button.appendChild(make("span", "schema-object-icon", activeView === "firebase" ? "▱" : "▦"));
      button.appendChild(make("span", "schema-object-name", store.name));
      button.setAttribute("aria-pressed", String(store.name === selectedStore));
      button.addEventListener("click", () => { selectedStore = store.name; recordPage = 0; render(); });
      el.list.appendChild(button);
    });
    const store = selected();
    el.detail.replaceChildren();
    if (!store) {
      el.selectedName.textContent = "No matching table";
      el.selectedDescription.textContent = "Change the search text to view available schema items.";
      el.detail.appendChild(make("div", "schema-empty", "No matching schema items."));
      el.recordsSection.hidden = true;
      el.preview.textContent = "No matching schema items.";
      return;
    }
    el.selectedName.textContent = store.name;
    el.selectedDescription.textContent = activeView === "firebase"
      ? "Collection schema representation • " + store.fields.length + " fields"
      : "Key path: " + keyPathText(store.keyPath) + " • " + store.indexes.length + " indexes";
    if (activeView === "firebase") {
      el.tag.textContent = "FORMAT REPRESENTATION ONLY";
      el.detail.appendChild(renderFirebase(store));
      el.previewHeading.textContent = "Document Shape Preview";
      el.previewDescription.textContent = "Field names and types only; no document IDs or values.";
      el.preview.textContent = JSON.stringify({ collection: store.name, documentShape: Object.fromEntries(store.fields.map(([key, type]) => [key, "<" + type + ">"])) }, null, 2);
    } else if (activeView === "cloudflare") {
      el.tag.textContent = "FORMAT REPRESENTATION ONLY";
      el.detail.appendChild(renderFieldTable(store, true));
      el.previewHeading.textContent = "D1 SQL Preview";
      el.previewDescription.textContent = "Locally generated SQL-style schema representation.";
      el.preview.textContent = sqlFor(store);
    } else {
      el.tag.textContent = "ACTUAL LOCAL SCHEMA";
      el.detail.appendChild(renderFieldTable(store, true));
      el.previewHeading.textContent = "IndexedDB Structure Preview";
      el.previewDescription.textContent = "Actual object-store metadata and sampled field names/types.";
      el.preview.textContent = JSON.stringify({
        database: report.name, version: report.version, objectStore: store.name,
        keyPath: store.keyPath, autoIncrement: store.autoIncrement, indexes: store.indexes,
        recordFields: Object.fromEntries(store.fields), recordsInspectedForFieldTypes: store.inspected
      }, null, 2);
    }
    renderRecords(store);
  }
  async function refresh() {
    status("Inspecting existing FABTEX_DB metadata using read-only transactions...");
    el.list.replaceChildren(make("div", "schema-empty", "Inspecting database structure..."));
    try {
      report = await inspect();
      el.name.textContent = report.name;
      el.version.textContent = String(report.version);
      el.stores.textContent = String(report.stores.length);
      el.indexes.textContent = String(report.indexCount);
      if (!selectedStore || !report.stores.some(store => store.name === selectedStore)) selectedStore = report.stores[0]?.name || "";
      exportSelection.clear(); renderExportStores();
      status("Schema inspection completed. Only structure metadata, field names and inferred types are shown.", "success");
      render();
    } catch (error) {
      report = null;
      el.name.textContent = "Unavailable"; el.version.textContent = "—";
      el.stores.textContent = "—"; el.indexes.textContent = "—";
      el.list.replaceChildren(make("div", "schema-empty", error.message || "Schema inspection unavailable."));
      el.detail.replaceChildren(make("div", "schema-empty", "Inspection unavailable. No database changes were made."));
      el.preview.textContent = "Inspection unavailable. No database changes were made.";
      status(error.message || "Schema inspection failed.", "error");
    }
  }
  root.querySelectorAll("[data-schema-tab]").forEach(button => {
    button.addEventListener("click", () => {
      activeView = button.dataset.schemaTab;
      root.querySelectorAll("[data-schema-tab]").forEach(tab => {
        const isActive = tab === button;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });
      render();
    });
  });
  el.search.addEventListener("input", render);
  el.exportAll.addEventListener("click", () => { (report?.stores || []).forEach(store => exportSelection.add(store.name)); renderExportStores(); });
  el.exportClear.addEventListener("click", () => { exportSelection.clear(); renderExportStores(); });
  el.exportButton.addEventListener("click", exportSelected);
  el.refresh.addEventListener("click", refresh);
  el.recordsPrev.addEventListener("click", () => { if (recordPage > 0) { recordPage--; const store = selected(); if (store) renderRecords(store); } });
  el.recordsNext.addEventListener("click", () => { recordPage++; const store = selected(); if (store) renderRecords(store); });
  refresh();
})();