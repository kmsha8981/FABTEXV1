(() => {
  "use strict";

  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 6;
  const LEGACY_PRODUCT_DB = "FABTEX_PRODUCT_MASTER_DB";
  let openPromise = null;
  let legacyCleanupPromise = null;

  const definitions = [
    ["suppliers", { keyPath: "supplierId" }, [
      ["supplierName", "supplierName", { unique: false }],
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["app_metadata", { keyPath: "key" }, []],
    ["products", { keyPath: "id" }, [
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["categories", { keyPath: "id" }, [
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["sizes", { keyPath: "id" }, [
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["colors", { keyPath: "id" }, [
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["brands", { keyPath: "id" }, [
      ["normalizedName", "normalizedName", { unique: true }],
      ["status", "status", { unique: false }]
    ]],
    ["metadata", { keyPath: "key" }, []],
    ["opening_stock_transactions", { keyPath: "id" }, [
      ["openingStockNo", "openingStockNo", { unique: true }],
      ["openingStockDate", "openingStockDate", { unique: false }]
    ]],
    ["purchase_transactions", { keyPath: "id" }, [
      ["poNumber", "poNumber", { unique: false }],
      ["purchaseDate", "purchaseDate", { unique: false }]
    ]],
    ["supplier_payments", { keyPath: "id" }, [
      ["paymentNo", "paymentNo", { unique: true }],
      ["supplierId", "supplierId", { unique: false }],
      ["paymentDate", "paymentDate", { unique: false }],
      ["status", "status", { unique: false }],
      ["entryType", "entryType", { unique: false }]
    ]],
    ["generic_code_balances", { keyPath: "genericCode" }, [
      ["availableQuantity", "availableQuantity", { unique: false }]
    ]],
    ["barcode_records", { keyPath: "id" }, [
      ["genericCode", "genericCode", { unique: false }],
      ["status", "status", { unique: false }]
    ]],
    ["sales_transactions", { keyPath: "id" }, []],
    ["sales_metadata", { keyPath: "key" }, []]
  ];

  function ensureIndex(store, name, keyPath, options) {
    if (!store.indexNames.contains(name)) {
      store.createIndex(name, keyPath, options);
    }
  }

  function upgradeSchema(db, transaction, oldVersion) {
    definitions.forEach(([name, options, indexes]) => {
      let store;
      if (!db.objectStoreNames.contains(name)) {
        store = db.createObjectStore(name, options);
      } else {
        store = transaction.objectStore(name);
        if (store.keyPath !== options.keyPath) {
          transaction.abort();
          throw new Error("Unexpected keyPath for " + name + ". Database upgrade stopped.");
        }
      }
      indexes.forEach(([indexName, keyPath, indexOptions]) =>
        ensureIndex(store, indexName, keyPath, indexOptions)
      );
    });

    // Version upgrades are additive: never clear existing business records.
  }

  function removeLegacyProductDatabase() {
    if (legacyCleanupPromise) return legacyCleanupPromise;
    legacyCleanupPromise = new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(LEGACY_PRODUCT_DB);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error("Unable to remove the old Product Master database."));
      request.onblocked = () => reject(new Error("Close other FABTEX tabs using the old Product Master database, then reload."));
    }).catch(error => {
      legacyCleanupPromise = null;
      throw error;
    });
    return legacyCleanupPromise;
  }


  function openExistingDatabase(name, knownNames) {
    if (!knownNames.has(name)) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onupgradeneeded = () => {
        request.transaction.abort();
        reject(new Error(name + " was not present during the safe database check. Migration stopped."));
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Unable to inspect " + name + "."));
      request.onblocked = () => reject(new Error("Close other FABTEX tabs before database backup and migration."));
    });
  }

  async function readDatabaseSnapshot(db) {
    const stores = {};
    for (const name of Array.from(db.objectStoreNames)) {
      const tx = db.transaction(name, "readonly");
      const request = tx.objectStore(name).getAll();
      const rows = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error || new Error("Unable to export " + name + "."));
        tx.onabort = () => reject(tx.error || new Error("Backup read failed for " + name + "."));
      });
      stores[name] = rows;
    }
    return { name: db.name, version: db.version, stores };
  }

  async function exportPreMigrationBackup(names, includeMainDatabase = false) {
    if (typeof indexedDB.databases !== "function") {
      throw new Error("Safe database listing is unavailable in this browser. Migration is stopped to protect existing data.");
    }
    const known = new Set(names);
    const snapshots = [];
    for (const name of (includeMainDatabase ? ["FABTEX_DB", "FABTEX_SALES_DB"] : ["FABTEX_SALES_DB"])) {
      if (!known.has(name)) continue;
      const db = await openExistingDatabase(name, known);
      if (!db) continue;
      try { snapshots.push(await readDatabaseSnapshot(db)); }
      finally { db.close(); }
    }
    if (!snapshots.length) return;
    const payload = {
      format: "FABTEX IndexedDB backup",
      exportedAt: new Date().toISOString(),
      purpose: includeMainDatabase ? "Verified pre-upgrade backup before FAB-27 Opening Stock schema upgrade" : "Pre-migration backup before consolidating Sales into FABTEX_DB",
      databases: snapshots
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const backupPrompt = includeMainDatabase
        ? "FABTEX must download a complete backup of the existing FABTEX_DB before the FAB-27 Opening Stock database upgrade. Select OK to create the backup file."
        : "FABTEX must download a backup of FABTEX_SALES_DB before consolidating Sales. Select OK to create the backup file.";
      if (!window.confirm(backupPrompt)) {
        throw new Error("Database migration cancelled. Download and save the backup before continuing.");
      }
      const link = document.createElement("a");
      link.href = url;
      link.download = (includeMainDatabase ? "FABTEX-IndexedDB-backup-before-FAB-27-opening-stock-upgrade-" : "FABTEX-IndexedDB-backup-before-sales-migration-") + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (!window.confirm("The backup download was started. Confirm that the JSON backup file has been saved before allowing the database migration to continue.")) {
        throw new Error("Database migration paused. Confirm the backup file is saved, then reload FABTEX to retry.");
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function migrateSalesDatabase(targetDb, knownNames) {
    if (!knownNames.has("FABTEX_SALES_DB")) return;
    const sourceDb = await openExistingDatabase("FABTEX_SALES_DB", knownNames);
    if (!sourceDb) return;
    let sourceTransactions = [];
    let sourceMetadata = [];
    try {
      if (!sourceDb.objectStoreNames.contains("sales_transactions") || !sourceDb.objectStoreNames.contains("metadata")) {
        throw new Error("The existing Sales database does not have the expected stores. It has been left untouched.");
      }
      sourceTransactions = await new Promise((resolve, reject) => {
        const tx = sourceDb.transaction("sales_transactions", "readonly");
        const req = tx.objectStore("sales_transactions").getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error || new Error("Unable to read existing Sales transactions."));
        tx.onabort = () => reject(tx.error || new Error("Unable to read existing Sales transactions."));
      });
      sourceMetadata = await new Promise((resolve, reject) => {
        const tx = sourceDb.transaction("metadata", "readonly");
        const req = tx.objectStore("metadata").getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error || new Error("Unable to read Sales numbering metadata."));
        tx.onabort = () => reject(tx.error || new Error("Unable to read Sales numbering metadata."));
      });
    } finally {
      sourceDb.close();
    }

    const existingTarget = await new Promise((resolve, reject) => {
      const readTx = targetDb.transaction(["sales_transactions", "sales_metadata"], "readonly");
      const salesRequest = readTx.objectStore("sales_transactions").getAll();
      const metadataRequest = readTx.objectStore("sales_metadata").getAll();
      readTx.oncomplete = () => resolve({
        sales: salesRequest.result || [],
        metadata: metadataRequest.result || []
      });
      readTx.onabort = readTx.onerror = () => reject(readTx.error || new Error("Unable to check the shared Sales stores before migration."));
    });
    const existingSales = new Map(existingTarget.sales.map(row => [String(row.id), row]));
    const existingMetadata = new Map(existingTarget.metadata.map(row => [String(row.key), row]));
    const hasSalesConflict = sourceTransactions.some(row =>
      existingSales.has(String(row.id)) &&
      JSON.stringify(existingSales.get(String(row.id))) !== JSON.stringify(row)
    );
    const hasMetadataConflict = sourceMetadata.some(row =>
      existingMetadata.has(String(row.key)) &&
      JSON.stringify(existingMetadata.get(String(row.key))) !== JSON.stringify(row)
    );
    if (hasSalesConflict || hasMetadataConflict) {
      throw new Error("Conflicting Sales records already exist in FABTEX_DB. Migration stopped without overwriting them; the old Sales database has been preserved.");
    }

    const tx = targetDb.transaction(["sales_transactions", "sales_metadata"], "readwrite");
    const salesStore = tx.objectStore("sales_transactions");
    const metadataStore = tx.objectStore("sales_metadata");
    sourceTransactions.forEach(record => salesStore.put(record));
    sourceMetadata.forEach(record => metadataStore.put(record));
    metadataStore.put({
      key: "migrationFromFABTEX_SALES_DB_v1",
      value: { completedAt: new Date().toISOString(), transactionCount: sourceTransactions.length, metadataCount: sourceMetadata.length }
    });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Sales data migration transaction failed. The original database remains available."));
    });

    const verifyTx = targetDb.transaction(["sales_transactions", "sales_metadata"], "readonly");
    const verifySales = verifyTx.objectStore("sales_transactions").getAll();
    const verifyMetadata = verifyTx.objectStore("sales_metadata").getAll();
    const verified = await new Promise((resolve, reject) => {
      verifyTx.oncomplete = () => resolve({ sales: verifySales.result || [], metadata: verifyMetadata.result || [] });
      verifyTx.onabort = verifyTx.onerror = () => reject(verifyTx.error || new Error("Unable to verify migrated Sales data."));
    });
    const migratedTransactions = new Map(verified.sales.map(row => [String(row.id), row]));
    const allTransactionsPresent = sourceTransactions.every(row =>
      migratedTransactions.has(String(row.id)) &&
      JSON.stringify(migratedTransactions.get(String(row.id))) === JSON.stringify(row)
    );
    const migratedMetadata = new Map(verified.metadata.map(row => [String(row.key), row]));
    const allMetadataPresent = sourceMetadata.every(row =>
      migratedMetadata.has(String(row.key)) &&
      JSON.stringify(migratedMetadata.get(String(row.key))) === JSON.stringify(row)
    );
    if (!allTransactionsPresent || !allMetadataPresent || verified.sales.length < sourceTransactions.length) {
      throw new Error("Sales migration verification failed. The original FABTEX_SALES_DB has been preserved; do not delete it.");
    }

    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase("FABTEX_SALES_DB");
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error || new Error("Migration verified, but the old Sales database could not be removed."));
      request.onblocked = () => reject(new Error("Migration verified, but another tab is using the old Sales database. Close other FABTEX tabs and reload."));
    });
  }

  async function open() {
    if (openPromise) return openPromise;
    openPromise = (async () => {
      if (typeof indexedDB.databases !== "function") {
        throw new Error("Safe IndexedDB database listing is unavailable. FABTEX database upgrade is blocked to protect existing data.");
      }
      const databaseList = await indexedDB.databases();
      const existingNames = new Set(databaseList.map(item => item.name));
      const existingMain = databaseList.find(item => item.name === DB_NAME);
      const needsSupplierPaymentUpgrade = Boolean(existingMain && Number(existingMain.version || 0) < DB_VERSION);
      await exportPreMigrationBackup(existingNames, needsSupplierPaymentUpgrade);
      const db = await new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = event => {
        try {
          upgradeSchema(request.result, request.transaction, event.oldVersion);
        } catch (error) {
          reject(error);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); openPromise = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("Unable to open FABTEX_DB."));
      request.onblocked = () => reject(new Error("Close other FABTEX tabs and reload to complete the shared database setup."));
      });
      try {
        await migrateSalesDatabase(db, existingNames);
        await removeLegacyProductDatabase();
        return db;
      } catch (error) {
        db.close();
        throw error;
      }
    })().catch(error => {
      openPromise = null;
      throw error;
    });
    return openPromise;
  }

  window.FABTEXDB = Object.freeze({
    name: DB_NAME,
    version: DB_VERSION,
    open
  });
})();