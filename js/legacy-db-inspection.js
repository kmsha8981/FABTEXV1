(() => {
  "use strict";

  const DATABASE_NAME = "FABTEX_PRODUCT_MASTER_DB";
  const button = document.getElementById("runInspection");
  const report = document.getElementById("inspectionReport");
  const actionNote = document.getElementById("actionNote");

  if (!button || !report || !actionNote) return;

  function setReport(title, lines, isError = false) {
    report.replaceChildren();
    const heading = document.createElement("h3");
    heading.textContent = title;
    report.appendChild(heading);
    const list = document.createElement("ul");
    lines.forEach(line => {
      const item = document.createElement("li");
      item.textContent = line;
      list.appendChild(item);
    });
    report.appendChild(list);
    report.dataset.state = isError ? "error" : "complete";
  }

  function getIndexDetails(store) {
    return Array.from(store.indexNames).map(name => {
      const index = store.index(name);
      return {
        name: index.name,
        keyPath: index.keyPath,
        unique: index.unique,
        multiEntry: index.multiEntry
      };
    });
  }

  function describeKeyPath(keyPath) {
    return Array.isArray(keyPath) ? keyPath.join(", ") : (keyPath === null ? "(out-of-line)" : String(keyPath));
  }

  function assertJsonCompatible(value, path, seen) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return;
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("Non-finite number at " + path + "; JSON backup would be lossy.");
      return;
    }
    if (typeof value === "undefined" || typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
      throw new Error("Unsupported value at " + path + "; JSON backup would be lossy.");
    }
    if (typeof Blob !== "undefined" && value instanceof Blob) throw new Error("Blob data found at " + path + "; JSON backup cannot preserve it safely.");
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value) || value instanceof Map || value instanceof Set) {
      throw new Error("Binary or collection data found at " + path + "; JSON backup cannot preserve it safely.");
    }
    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) throw new Error("Invalid date at " + path + ".");
      return;
    }
    if (typeof value === "object") {
      if (seen.has(value)) throw new Error("Circular record reference found at " + path + "; JSON backup cannot preserve it safely.");
      seen.add(value);
      if (Array.isArray(value)) {
        value.forEach((entry, index) => assertJsonCompatible(entry, path + "[" + index + "]", seen));
      } else {
        Object.keys(value).forEach(key => assertJsonCompatible(value[key], path + "." + key, seen));
      }
      seen.delete(value);
    }
  }

  function readExistingDatabase(expectedVersion) {
    return new Promise((resolve, reject) => {
      let request;
      let upgradeWasRequired = false;
      try {
        // Supplying the enumerated version and aborting any upgrade prevents this
        // inspection path from creating a missing database or changing its schema.
        request = indexedDB.open(DATABASE_NAME, expectedVersion);
      } catch (error) {
        reject(error);
        return;
      }

      request.onupgradeneeded = event => {
        upgradeWasRequired = true;
        try { event.target.transaction.abort(); } catch (_) {}
      };
      request.onblocked = () => reject(new Error("Database is blocked by another open tab. Close other FABTEX tabs and retry."));
      request.onerror = () => {
        if (upgradeWasRequired) {
          reject(new Error("Database changed during inspection or an upgrade would be required. No upgrade was performed."));
          return;
        }
        reject(request.error || new Error("Unable to open the existing legacy database."));
      };
      request.onsuccess = () => {
        if (upgradeWasRequired) {
          request.result.close();
          reject(new Error("Unexpected database upgrade was prevented. No inspection data was read."));
          return;
        }
        resolve(request.result);
      };
    });
  }

  async function inspectDatabase() {
    if (!("indexedDB" in window) || typeof indexedDB.databases !== "function") {
      throw new Error("This browser does not support safe IndexedDB database enumeration. Inspection stopped without opening the target database.");
    }

    const databases = await indexedDB.databases();
    const match = databases.find(entry => entry.name === DATABASE_NAME);
    if (!match) {
      return {
        found: false,
        lines: ["Database: " + DATABASE_NAME, "Result: Not found in this browser profile.", "No database was opened or created.", "No backup file was generated."]
      };
    }
    if (!Number.isInteger(match.version) || match.version < 1) {
      throw new Error("The browser did not provide a reliable database version. Inspection stopped without opening the target database.");
    }

    const database = await readExistingDatabase(match.version);
    try {
      const storeNames = Array.from(database.objectStoreNames);
      const storeReports = [];
      const records = {};
      if (storeNames.length) {
        const transaction = database.transaction(storeNames, "readonly");
        storeNames.forEach(name => {
          const store = transaction.objectStore(name);
          storeReports.push({
            name,
            keyPath: store.keyPath,
            autoIncrement: store.autoIncrement,
            indexes: getIndexDetails(store),
            countRequest: store.count(),
            recordsRequest: store.getAll()
          });
        });
        await new Promise((resolve, reject) => {
        let settled = false;
        const fail = error => {
          if (settled) return;
          settled = true;
          try { transaction.abort(); } catch (_) {}
          reject(error instanceof Error ? error : new Error("Read-only database inspection failed."));
        };
        storeReports.forEach(store => {
          store.countRequest.onerror = () => fail(store.countRequest.error);
          store.recordsRequest.onerror = () => fail(store.recordsRequest.error);
          store.recordsRequest.onsuccess = () => {
            records[store.name] = store.recordsRequest.result;
          };
        });
        transaction.oncomplete = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        transaction.onabort = transaction.onerror = () => {
          if (!settled) {
            settled = true;
            reject(transaction.error || new Error("Read-only transaction did not complete."));
          }
        };
        });
      }

      const stores = storeReports.map(store => ({
        name: store.name,
        keyPath: store.keyPath,
        keyPathDescription: describeKeyPath(store.keyPath),
        autoIncrement: store.autoIncrement,
        indexes: store.indexes,
        recordCount: store.countRequest.result,
        records: records[store.name]
      }));

      stores.forEach(store => {
        store.records.forEach((record, index) => assertJsonCompatible(record, store.name + "[" + index + "]", new WeakSet()));
      });

      return {
        found: true,
        backup: {
          format: "FABTEX_LEGACY_PRODUCT_MASTER_DB_READ_ONLY_BACKUP",
          formatVersion: 1,
          exportedAt: new Date().toISOString(),
          database: { name: database.name, version: database.version },
          storeCount: stores.length,
          stores
        },
        lines: [
          "Database: " + database.name,
          "Version: " + database.version,
          "Object stores: " + stores.length,
          ...stores.map(store => store.name + ": " + store.recordCount + " records; keyPath " + store.keyPathDescription + "; " + store.indexes.length + " indexes."),
          "Read mode: readonly",
          "JSON compatibility: verified for all exported records."
        ]
      };
    } finally {
      database.close();
    }
  }

  function downloadBackup(backup) {
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    anchor.href = url;
    anchor.download = "FABTEX_PRODUCT_MASTER_DB_backup_" + stamp + ".json";
    anchor.hidden = true;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Inspecting…";
    actionNote.textContent = "Reading existing database in read-only mode. Keep this page open until the report appears.";
    try {
      const result = await inspectDatabase();
      if (!result.found) {
        setReport("Legacy database not found", result.lines);
        actionNote.textContent = "No database was opened or created.";
        return;
      }
      downloadBackup(result.backup);
      setReport("Inspection completed", result.lines.concat(["Backup download requested. Keep the downloaded JSON file in a safe location."]));
      actionNote.textContent = "Read-only inspection completed. No database or record was changed.";
    } catch (error) {
      setReport("Inspection stopped", [error && error.message ? error.message : "An unexpected inspection error occurred.", "No migration or database deletion was attempted."], true);
      actionNote.textContent = "Inspection did not complete. No database or record was intentionally modified.";
    } finally {
      button.disabled = false;
      button.textContent = "Run inspection & download backup";
    }
  });
})();
