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
    search: $("#schemaSearch"), refresh: $("#schemaRefresh")
  };
  let report = null;
  let activeView = "index";
  let selectedStore = "";

  function status(message, kind = "") {
    el.status.textContent = message;
    el.status.className = "schema-status" + (kind ? " is-" + kind : "");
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
        if (!cursor || inspected >= 100) return;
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
    const table = make("table", "schema-fields-table");
    const head = make("thead");
    const header = make("tr");
    ["Field Name", "Data Type", "Key / Constraint", ...(includeIndex ? ["Index"] : [])].forEach(label => header.appendChild(make("th", "", label)));
    head.appendChild(header); table.appendChild(head);
    const body = make("tbody");
    store.fields.forEach(([field, type]) => {
      const row = make("tr");
      row.appendChild(make("td", "", field));
      const typeCell = make("td");
      typeCell.appendChild(make("span", "schema-type", type));
      row.appendChild(typeCell);
      const isPrimary = (Array.isArray(store.keyPath) ? store.keyPath : [store.keyPath]).includes(field);
      row.appendChild(make("td", isPrimary ? "schema-key" : "", isPrimary ? "PRIMARY KEY" : "—"));
      if (includeIndex) row.appendChild(make("td", "", indexForField(store, field) || "—"));
      body.appendChild(row);
    });
    if (!store.fields.length) {
      const row = make("tr"); const cell = make("td", "schema-empty", "No field metadata available.");
      cell.colSpan = includeIndex ? 4 : 3; row.appendChild(cell); body.appendChild(row);
    }
    table.appendChild(body);
    return table;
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
    el.leftHeading.textContent = activeView === "firebase" ? "COLLECTIONS" : "TABLES";
    el.leftCount.textContent = String(matches.length);
    el.list.replaceChildren();
    matches.forEach(store => {
      const button = make("button", "schema-object-button" + (store.name === selectedStore ? " is-selected" : ""));
      button.type = "button";
      button.appendChild(make("span", "schema-object-icon", activeView === "firebase" ? "▱" : "▦"));
      button.appendChild(make("span", "schema-object-name", store.name));
      button.setAttribute("aria-pressed", String(store.name === selectedStore));
      button.addEventListener("click", () => { selectedStore = store.name; render(); });
      el.list.appendChild(button);
    });
    const store = selected();
    el.detail.replaceChildren();
    if (!store) {
      el.selectedName.textContent = "No matching table";
      el.selectedDescription.textContent = "Change the search text to view available schema items.";
      el.detail.appendChild(make("div", "schema-empty", "No matching schema items."));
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
  el.refresh.addEventListener("click", refresh);
  refresh();
})();