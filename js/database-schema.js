(() => {
  "use strict";

  const root = document.querySelector(".database-schema-content");
  if (!root || root.dataset.initialized === "true") return;
  root.dataset.initialized = "true";

  const elements = {
    status: root.querySelector("#schemaStatus"),
    name: root.querySelector("#schemaDatabaseName"),
    version: root.querySelector("#schemaDatabaseVersion"),
    stores: root.querySelector("#schemaStoreCount"),
    indexes: root.querySelector("#schemaIndexCount"),
    body: root.querySelector("#schemaTableBody"),
    preview: root.querySelector("#schemaStructurePreview"),
    search: root.querySelector("#schemaSearch"),
    refresh: root.querySelector("#schemaRefresh"),
    heading: root.querySelector("#schemaViewHeading"),
    description: root.querySelector("#schemaViewDescription"),
    tag: root.querySelector("#schemaViewTag")
  };

  let report = null;
  let activeView = "index";

  function setStatus(message, kind) {
    elements.status.textContent = message;
    elements.status.className = "schema-status" + (kind ? " is-" + kind : "");
  }

  function safeKeyPath(value) {
    if (Array.isArray(value)) return value.join(", ");
    return value === null || value === undefined ? "(out-of-line key)" : String(value);
  }

  function typeName(value) {
    if (value === null) return "Null";
    if (value instanceof Date) return "Date";
    if (Array.isArray(value)) return "Array";
    if (typeof value === "number") return Number.isInteger(value) ? "Integer / Number" : "Number";
    if (typeof value === "object") return "Object";
    if (typeof value === "boolean") return "Boolean";
    if (typeof value === "string") return "String";
    return typeof value;
  }

  function mergeType(current, next) {
    if (!current) return next;
    if (current === next) return current;
    if (current.split(" | ").includes(next)) return current;
    return current + " | " + next;
  }

  function collectRecordFields(db, storeName, storeMeta) {
    return new Promise((resolve, reject) => {
      const fields = new Map();
      const transaction = db.transaction(storeName, "readonly");
      const store = transaction.objectStore(storeName);
      const request = store.openCursor();
      let inspected = 0;
      const maxRecords = 100;

      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || inspected >= maxRecords) return;
        inspected += 1;
        const record = cursor.value;
        if (record && typeof record === "object" && !Array.isArray(record)) {
          Object.keys(record).forEach(key => {
            const nextType = typeName(record[key]);
            fields.set(key, mergeType(fields.get(key), nextType));
          });
        }
        cursor.continue();
      };
      request.onerror = () => reject(request.error || new Error("Unable to inspect record structure for " + storeName + "."));
      transaction.oncomplete = () => {
        const declared = new Set();
        if (typeof storeMeta.keyPath === "string") declared.add(storeMeta.keyPath);
        else if (Array.isArray(storeMeta.keyPath)) storeMeta.keyPath.forEach(key => declared.add(key));
        storeMeta.indexes.forEach(index => {
          if (typeof index.keyPath === "string") declared.add(index.keyPath);
          else if (Array.isArray(index.keyPath)) index.keyPath.forEach(key => declared.add(key));
        });
        declared.forEach(key => { if (!fields.has(key)) fields.set(key, "Unknown (declared key/index)"); });
        resolve({ fields: [...fields.entries()].sort((a, b) => a[0].localeCompare(b[0])), inspected });
      };
      transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("Read-only schema inspection failed for " + storeName + "."));
    });
  }

  function openExistingDatabase(name, knownNames) {
    if (!knownNames.has(name)) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      let settled = false;
      request.onupgradeneeded = () => {
        try { request.transaction.abort(); } catch (_) { /* abort is best effort */ }
        if (!settled) {
          settled = true;
          reject(new Error("The database changed during inspection. No database was created or upgraded; refresh and retry."));
        }
      };
      request.onsuccess = () => {
        if (settled) { request.result.close(); return; }
        settled = true;
        resolve(request.result);
      };
      request.onerror = () => {
        if (settled) return;
        settled = true;
        reject(request.error || new Error("Unable to open the existing database in read-only inspection mode."));
      };
      request.onblocked = () => {
        if (settled) return;
        settled = true;
        reject(new Error("Database inspection is blocked by another open tab. Close other FABTEX tabs and retry."));
      };
    });
  }

  async function inspectDatabase() {
    if (!("indexedDB" in window) || typeof indexedDB.databases !== "function") {
      throw new Error("Safe database enumeration is unavailable in this browser. Inspection stopped without opening or changing any database.");
    }
    const listed = await indexedDB.databases();
    const existingNames = new Set(listed.map(item => item.name).filter(Boolean));
    if (!existingNames.has("FABTEX_DB")) throw new Error("FABTEX_DB was not found in this browser profile. No database was created.");
    const db = await openExistingDatabase("FABTEX_DB", existingNames);
    if (!db) throw new Error("FABTEX_DB is unavailable.");
    try {
      const stores = [];
      let totalIndexes = 0;
      for (const storeName of Array.from(db.objectStoreNames)) {
        const transaction = db.transaction(storeName, "readonly");
        const store = transaction.objectStore(storeName);
        const indexes = Array.from(store.indexNames).map(indexName => {
          const index = store.index(indexName);
          return {
            name: index.name,
            keyPath: index.keyPath,
            unique: index.unique,
            multiEntry: index.multiEntry
          };
        });
        totalIndexes += indexes.length;
        const meta = { name: store.name, keyPath: store.keyPath, autoIncrement: store.autoIncrement, indexes };
        const recordStructure = await collectRecordFields(db, storeName, meta);
        stores.push({ ...meta, fields: recordStructure.fields, inspected: recordStructure.inspected });
      }
      return { name: db.name, version: db.version, stores, totalIndexes };
    } finally {
      db.close();
    }
  }

  function escapeSqlIdentifier(value) {
    return '"' + String(value).replace(/"/g, '""') + '"';
  }

  function sqlType(type) {
    if (/Boolean|Integer|Number/.test(type)) return "REAL";
    if (/String|Date/.test(type)) return "TEXT";
    if (/Array|Object/.test(type)) return "TEXT /* JSON representation */";
    return "TEXT /* type not inferred */";
  }

  function buildSql(store) {
    const fields = new Map(store.fields);
    const keyPaths = Array.isArray(store.keyPath) ? store.keyPath : (typeof store.keyPath === "string" ? [store.keyPath] : []);
    keyPaths.forEach(key => { if (!fields.has(key)) fields.set(key, "Unknown"); });
    const columns = [...fields.entries()].map(([name, type]) =>
      "  " + escapeSqlIdentifier(name) + " " + sqlType(type)
    );
    if (!columns.length) columns.push("  /* No record fields observed in the inspected sample */");
    if (keyPaths.length) columns.push("  PRIMARY KEY (" + keyPaths.map(escapeSqlIdentifier).join(", ") + ")");
    else if (store.autoIncrement) columns.push("  /* IndexedDB auto-increment key; no SQL field is declared */");
    const statements = ["CREATE TABLE " + escapeSqlIdentifier(store.name) + " (\\n" + columns.join(",\\n") + "\\n);"];
    store.indexes.forEach(index => {
      const paths = Array.isArray(index.keyPath) ? index.keyPath : [index.keyPath];
      if (index.multiEntry || !paths.every(path => typeof path === "string")) {
        statements.push("-- Index " + index.name + " requires IndexedDB-specific multiEntry/key-path behavior; not mapped to SQL.");
        return;
      }
      statements.push("CREATE " + (index.unique ? "UNIQUE " : "") + "INDEX " + escapeSqlIdentifier(index.name) +
        " ON " + escapeSqlIdentifier(store.name) + " (" + paths.map(escapeSqlIdentifier).join(", ") + ");");
    });
    statements.push("-- Types are inferred from field metadata; unknown types are explicitly marked.");
    return statements.join("\\n");
  }

  function buildFirebaseShape(store) {
    const properties = {};
    store.fields.forEach(([name, type]) => { properties[name] = "<" + type + ">"; });
    return {
      collection: store.name,
      documentShape: Object.keys(properties).length ? properties : "No record fields observed in the inspected sample",
      keyPath: store.keyPath,
      indexes: store.indexes.map(index => ({
        name: index.name,
        fields: index.keyPath,
        unique: index.unique,
        multiEntry: index.multiEntry
      }))
    };
  }

  function getRows() {
    if (!report) return [];
    if (activeView === "index") return report.stores;
    return report.stores;
  }

  function render() {
    const query = elements.search.value.trim().toLowerCase();
    const rows = [];
    getRows().forEach(store => {
      const indexesByField = new Map();
      store.indexes.forEach(index => {
        const paths = Array.isArray(index.keyPath) ? index.keyPath : [index.keyPath];
        paths.forEach(path => indexesByField.set(path, index.name + (index.unique ? " (Unique)" : "")));
      });
      store.fields.forEach(([field, type]) => {
        const indexLabel = indexesByField.get(field) || (field === store.keyPath ? "Primary Key" : "—");
        const haystack = [store.name, safeKeyPath(store.keyPath), field, type, indexLabel].join(" ").toLowerCase();
        if (!query || haystack.includes(query)) rows.push({ store: store.name, keyPath: safeKeyPath(store.keyPath), field, type, indexLabel });
      });
      if (!store.fields.length && (!query || store.name.toLowerCase().includes(query))) {
        rows.push({ store: store.name, keyPath: safeKeyPath(store.keyPath), field: "No fields observed", type: "Unknown", indexLabel: "—" });
      }
    });

    elements.body.replaceChildren();
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "schema-empty";
      td.textContent = "No matching schema fields were found.";
      tr.appendChild(td);
      elements.body.appendChild(tr);
    } else {
      rows.forEach(row => {
        const tr = document.createElement("tr");
        [row.store, row.keyPath, row.field, row.type, row.indexLabel].forEach(value => {
          const td = document.createElement("td");
          td.textContent = String(value);
          tr.appendChild(td);
        });
        elements.body.appendChild(tr);
      });
    }

    if (activeView === "index") {
      elements.heading.textContent = "Index DB Structure";
      elements.description.textContent = "Actual browser IndexedDB metadata and source-record field structure.";
      elements.tag.textContent = "ACTUAL LOCAL SCHEMA";
      elements.preview.textContent = JSON.stringify({
        database: report.name,
        version: report.version,
        objectStores: report.stores.map(store => ({
          name: store.name,
          keyPath: store.keyPath,
          autoIncrement: store.autoIncrement,
          indexes: store.indexes,
          recordFields: Object.fromEntries(store.fields)
        }))
      }, null, 2);
    } else if (activeView === "cloudflare") {
      elements.heading.textContent = "Cloudflare Schema";
      elements.description.textContent = "D1-compatible SQL representation generated locally from the inspected schema.";
      elements.tag.textContent = "FORMAT REPRESENTATION ONLY";
      elements.preview.textContent = report.stores.map(buildSql).join("\n\n");
    } else {
      elements.heading.textContent = "Firebase Schema";
      elements.description.textContent = "Firebase-compatible document structure representation generated locally.";
      elements.tag.textContent = "FORMAT REPRESENTATION ONLY";
      elements.preview.textContent = JSON.stringify({
        database: report.name,
        collections: report.stores.map(buildFirebaseShape)
      }, null, 2);
    }
  }

  async function refresh() {
    setStatus("Inspecting existing FABTEX_DB metadata and record structure using read-only transactions...", "");
    elements.body.innerHTML = '<tr><td colspan="5" class="schema-empty">Inspecting existing schema...</td></tr>';
    try {
      report = await inspectDatabase();
      elements.name.textContent = report.name;
      elements.version.textContent = String(report.version);
      elements.stores.textContent = String(report.stores.length);
      elements.indexes.textContent = String(report.totalIndexes);
      setStatus("Schema inspection completed. Only field names and data types are displayed; business data values are not shown.", "success");
      render();
    } catch (error) {
      report = null;
      elements.name.textContent = "Unavailable";
      elements.version.textContent = "—";
      elements.stores.textContent = "—";
      elements.indexes.textContent = "—";
      elements.body.innerHTML = '<tr><td colspan="5" class="schema-empty"></td></tr>';
      elements.body.querySelector(".schema-empty").textContent = error.message || "Schema inspection is unavailable.";
      elements.preview.textContent = "Inspection unavailable. No database changes were made.";
      setStatus(error.message || "Schema inspection failed.", "error");
    }
  }

  root.querySelectorAll("[data-schema-tab]").forEach(button => {
    button.addEventListener("click", () => {
      activeView = button.dataset.schemaTab;
      root.querySelectorAll("[data-schema-tab]").forEach(tab => {
        const active = tab === button;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      render();
    });
  });
  elements.search.addEventListener("input", render);
  elements.refresh.addEventListener("click", refresh);
  refresh();
})();