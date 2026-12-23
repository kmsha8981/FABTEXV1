(() => {
  "use strict";

  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 8;
  const LEGACY_PRODUCT_DB = "FABTEX_PRODUCT_MASTER_DB";
  const PRODUCT_MASTER_STORES = ["products", "categories", "sizes", "colors", "brands"];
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
    ["sales_transactions", { keyPath: "id" }, []]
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
      indexes.forEach(([indexName, keyPath, indexOptions]) => ensureIndex(store, indexName, keyPath, indexOptions));
    });

    // FAB-19 Owner-approved retirement of the empty legacy metadata store.
    // The complete database backup and explicit confirmation run before this upgrade.
    // Never discard unexpected records: abort and preserve the store if it is non-empty.
    if (oldVersion < DB_VERSION && db.objectStoreNames.contains("metadata")) {
      const legacyMetadata = transaction.objectStore("metadata");
      const countRequest = legacyMetadata.count();
      countRequest.onsuccess = () => {
        if (countRequest.result !== 0) {
          transaction.__fabtexMigrationError = new Error("Legacy metadata store is not empty. Database upgrade stopped; records were preserved.");
          transaction.abort();
          return;
        }
        try { db.deleteObjectStore("metadata"); }
        catch (error) {
          transaction.__fabtexMigrationError = new Error("Unable to retire empty metadata store: " + error.message);
          transaction.abort();
        }
      };
      countRequest.onerror = () => {
        transaction.__fabtexMigrationError = new Error("Unable to verify legacy metadata store. Database upgrade stopped.");
        transaction.abort();
      };
    }

    // FAB-19 Owner-approved Sales test-data cleanup.
    // The full FABTEX_DB backup is downloaded and explicitly confirmed before this upgrade starts.
    // Clear Sales transactions only; do not touch any non-Sales object store or database.
    if (oldVersion < 7) {
      transaction.objectStore("sales_transactions").clear();
      transaction.objectStore("app_metadata").put({ key: "nextSalesNumber", value: 1000 });
    }

    if (db.objectStoreNames.contains("sales_metadata")) {
      const source = transaction.objectStore("sales_metadata");
      const target = transaction.objectStore("app_metadata");
      const cursorRequest = source.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) {
          try { db.deleteObjectStore("sales_metadata"); }
          catch (error) { transaction.__fabtexMigrationError = new Error("Unable to retire sales_metadata: " + error.message); transaction.abort(); }
          return;
        }
        const record = cursor.value;
        if (!record || typeof record.key !== "string") {
          transaction.__fabtexMigrationError = new Error("Invalid sales_metadata record. Database upgrade stopped.");
          transaction.abort();
          return;
        }
        // Both old nextSalesNumber values are approved Sales test metadata; discard them.
        // The shared counter was explicitly reset to 1000 above.
        if (record.key === "nextSalesNumber") {
          cursor.continue();
          return;
        }
        const existingRequest = target.get(record.key);
        existingRequest.onsuccess = () => {
          const existing = existingRequest.result;
          if (existing && JSON.stringify(existing) !== JSON.stringify(record)) {
            transaction.__fabtexMigrationError = new Error("Metadata key conflict moving sales_metadata to app_metadata: " + record.key + ". Existing data was not overwritten.");
            transaction.abort();
            return;
          }
          if (!existing) target.put(record);
          cursor.continue();
        };
        existingRequest.onerror = () => { transaction.__fabtexMigrationError = new Error("Unable to check app_metadata during Sales metadata migration."); transaction.abort(); };
      };
      cursorRequest.onerror = () => { transaction.__fabtexMigrationError = new Error("Unable to read sales_metadata during database upgrade."); transaction.abort(); };
    }
    // All other existing records are retained; Sales metadata is retired only after its copy succeeds.
  }

  async function migrateProductMasterDatabase(targetDb, knownNames) {
    if (!knownNames.has(LEGACY_PRODUCT_DB)) return;
    const sourceDb = await openExistingDatabase(LEGACY_PRODUCT_DB, knownNames);
    if (!sourceDb) return;
    const source = {};
    try {
      const missing = PRODUCT_MASTER_STORES.filter(name => !sourceDb.objectStoreNames.contains(name));
      if (missing.length) {
        throw new Error("The existing Product Master database is missing required stores: " + missing.join(", ") + ". It has been left untouched.");
      }
      for (const storeName of PRODUCT_MASTER_STORES) {
        source[storeName] = await new Promise((resolve, reject) => {
          const tx = sourceDb.transaction(storeName, "readonly");
          const request = tx.objectStore(storeName).getAll();
          request.onsuccess = () => resolve(request.result || []);
          request.onerror = () => reject(request.error || new Error("Unable to read " + storeName + " from the Product Master database."));
          tx.onabort = () => reject(tx.error || new Error("Unable to read " + storeName + " from the Product Master database."));
        });
      }
    } finally {
      sourceDb.close();
    }

    const normalizeName = value => String(value ?? "").trim().normalize("NFKC").toLocaleLowerCase();
    const normalizedSource = {};
    for (const storeName of PRODUCT_MASTER_STORES) {
      const ids = new Set();
      const names = new Set();
      normalizedSource[storeName] = (source[storeName] || []).map(row => {
        if (!row || typeof row.id !== "string" || !row.name || typeof row.name !== "string") {
          throw new Error("Invalid " + storeName + " record in the legacy Product Master database.");
        }
        const name = row.name.trim();
        const normalizedName = normalizeName(name);
        const status = row.status || "Active";
        if (!normalizedName || ids.has(row.id) || names.has(normalizedName) || !["Active", "Inactive"].includes(status)) {
          throw new Error("Invalid or duplicate " + storeName + " record in the legacy Product Master database.");
        }
        ids.add(row.id);
        names.add(normalizedName);
        return { ...row, name, normalizedName, status };
      });
    }

    const existing = await new Promise((resolve, reject) => {
      const tx = targetDb.transaction(PRODUCT_MASTER_STORES, "readonly");
      const reads = PRODUCT_MASTER_STORES.map(storeName => tx.objectStore(storeName).getAll());
      tx.oncomplete = () => resolve(Object.fromEntries(PRODUCT_MASTER_STORES.map((storeName, index) => [storeName, reads[index].result || []])));
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to inspect Product Master data in FABTEX_DB."));
    });

    const rowsToCopy = {};
    for (const storeName of PRODUCT_MASTER_STORES) {
      const targetRows = existing[storeName] || [];
      const targetById = new Map(targetRows.map(row => [String(row.id), row]));
      const targetByName = new Map(targetRows.map(row => [normalizeName(row.name), String(row.id)]));
      rowsToCopy[storeName] = [];
      for (const sourceRow of normalizedSource[storeName]) {
        const targetRow = targetById.get(sourceRow.id);
        if (targetRow) {
          const targetName = normalizeName(targetRow.name);
          const targetStatus = targetRow.status || "Active";
          if (targetName !== sourceRow.normalizedName || targetStatus !== sourceRow.status) {
            throw new Error("Product Master conflict in " + storeName + " for ID " + sourceRow.id + ". Migration stopped; the legacy database was preserved.");
          }
        } else {
          const nameOwner = targetByName.get(sourceRow.normalizedName);
          if (nameOwner) {
            throw new Error("Product Master name conflict in " + storeName + ": " + sourceRow.name + ". Migration stopped; the legacy database was preserved.");
          }
          rowsToCopy[storeName].push(sourceRow);
        }
      }
    }

    const tx = targetDb.transaction(PRODUCT_MASTER_STORES, "readwrite");
    for (const storeName of PRODUCT_MASTER_STORES) {
      const store = tx.objectStore(storeName);
      for (const row of rowsToCopy[storeName]) store.add(row);
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Product Master migration write failed. The legacy database remains available."));
    });

    const verify = await new Promise((resolve, reject) => {
      const verifyTx = targetDb.transaction(PRODUCT_MASTER_STORES, "readonly");
      const reads = PRODUCT_MASTER_STORES.map(storeName => verifyTx.objectStore(storeName).getAll());
      verifyTx.oncomplete = () => resolve(Object.fromEntries(PRODUCT_MASTER_STORES.map((storeName, index) => [storeName, reads[index].result || []])));
      verifyTx.onabort = verifyTx.onerror = () => reject(verifyTx.error || new Error("Unable to verify Product Master migration."));
    });
    for (const storeName of PRODUCT_MASTER_STORES) {
      const finalById = new Map((verify[storeName] || []).map(row => [String(row.id), row]));
      for (const sourceRow of normalizedSource[storeName]) {
        const finalRow = finalById.get(sourceRow.id);
        if (!finalRow) {
          throw new Error("Product Master migration verification failed for " + storeName + ". The legacy database remains available.");
        }
        if (normalizeName(finalRow.name) !== sourceRow.normalizedName || (finalRow.status || "Active") !== sourceRow.status) {
          throw new Error("Product Master migration verification found conflicting " + storeName + " data. The legacy database remains available.");
        }
      }
    }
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
    const databaseNames = includeMainDatabase
      ? ["FABTEX_DB", "FABTEX_SALES_DB", "FABTEX_PRODUCT_MASTER_DB"]
      : ["FABTEX_SALES_DB", "FABTEX_PRODUCT_MASTER_DB"];
    for (const name of databaseNames) {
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
      purpose: "Verified pre-migration backup before consolidating Sales and Product Master into FABTEX_DB",
      databases: snapshots
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const backupPrompt = "FABTEX must download a complete backup of the existing FABTEX_DB, FABTEX_SALES_DB and FABTEX_PRODUCT_MASTER_DB databases (whichever exist) before database consolidation. Select OK to create the backup file.";
      if (!window.confirm(backupPrompt)) {
        throw new Error("Database migration cancelled. Download and save the backup before continuing.");
      }
      const link = document.createElement("a");
      link.href = url;
      link.download = "FABTEX-IndexedDB-backup-before-single-schema-consolidation-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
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
    let sourceTransactions = [], sourceMetadata = [];
    try {
      if (!sourceDb.objectStoreNames.contains("sales_transactions") || !sourceDb.objectStoreNames.contains("metadata")) {
        throw new Error("The existing Sales database does not have the expected stores. It has been left untouched.");
      }
      sourceTransactions = await new Promise((resolve, reject) => {
        const tx=sourceDb.transaction("sales_transactions","readonly"), req=tx.objectStore("sales_transactions").getAll();
        req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error||new Error("Unable to read existing Sales transactions."));
        tx.onabort=()=>reject(tx.error||new Error("Unable to read existing Sales transactions."));
      });
      sourceMetadata = await new Promise((resolve, reject) => {
        const tx=sourceDb.transaction("metadata","readonly"), req=tx.objectStore("metadata").getAll();
        req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error||new Error("Unable to read Sales numbering metadata."));
        tx.onabort=()=>reject(tx.error||new Error("Unable to read Sales numbering metadata."));
      });
    } finally { sourceDb.close(); }

    if (!targetDb.objectStoreNames.contains("sales_transactions") || !targetDb.objectStoreNames.contains("app_metadata")) {
      throw new Error("Shared Sales stores are unavailable. FABTEX_SALES_DB has been preserved.");
    }
    const existing = await new Promise((resolve,reject)=>{
      const tx=targetDb.transaction(["sales_transactions","app_metadata"],"readonly");
      const sr=tx.objectStore("sales_transactions").getAll(), mr=tx.objectStore("app_metadata").getAll();
      tx.oncomplete=()=>resolve({sales:sr.result||[],metadata:mr.result||[]});
      tx.onabort=tx.onerror=()=>reject(tx.error||new Error("Unable to inspect shared Sales data."));
    });
    const salesMap=new Map(existing.sales.map(row=>[String(row.id),row]));
    const metadataMap=new Map(existing.metadata.map(row=>[String(row.key),row]));
    const salesConflict=sourceTransactions.some(row=>salesMap.has(String(row.id))&&JSON.stringify(salesMap.get(String(row.id)))!==JSON.stringify(row));
    const metadataConflict=sourceMetadata.some(row=>metadataMap.has(String(row.key))&&JSON.stringify(metadataMap.get(String(row.key)))!==JSON.stringify(row));
    if(salesConflict||metadataConflict) throw new Error("Sales data or metadata key conflict in FABTEX_DB. Migration stopped without overwriting; FABTEX_SALES_DB is preserved.");

    const tx=targetDb.transaction(["sales_transactions","app_metadata"],"readwrite");
    const salesStore=tx.objectStore("sales_transactions"), metadataStore=tx.objectStore("app_metadata");
    sourceTransactions.forEach(row=>{if(!salesMap.has(String(row.id)))salesStore.add(row);});
    sourceMetadata.forEach(row=>{if(!metadataMap.has(String(row.key)))metadataStore.add(row);});
    await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||new Error("Sales migration write failed. Original database remains available."));});

    const verifyTx=targetDb.transaction(["sales_transactions","app_metadata"],"readonly");
    const verifySales=verifyTx.objectStore("sales_transactions").getAll(), verifyMetadata=verifyTx.objectStore("app_metadata").getAll();
    const verified=await new Promise((resolve,reject)=>{
      verifyTx.oncomplete=()=>resolve({sales:verifySales.result||[],metadata:verifyMetadata.result||[]});
      verifyTx.onabort=verifyTx.onerror=()=>reject(verifyTx.error||new Error("Unable to verify migrated Sales data."));
    });
    const finalSales=new Map(verified.sales.map(row=>[String(row.id),row]));
    const finalMetadata=new Map(verified.metadata.map(row=>[String(row.key),row]));
    const salesOk=sourceTransactions.every(row=>finalSales.has(String(row.id))&&JSON.stringify(finalSales.get(String(row.id)))===JSON.stringify(row));
    const metadataOk=sourceMetadata.every(row=>finalMetadata.has(String(row.key))&&JSON.stringify(finalMetadata.get(String(row.key)))===JSON.stringify(row));
    if(!salesOk||!metadataOk) throw new Error("Sales migration verification failed. FABTEX_SALES_DB has been preserved.");

    await new Promise((resolve,reject)=>{
      const request=indexedDB.deleteDatabase("FABTEX_SALES_DB");
      request.onsuccess=resolve;
      request.onerror=()=>reject(request.error||new Error("Migration verified, but FABTEX_SALES_DB could not be deleted."));
      request.onblocked=()=>reject(new Error("Migration verified, but another tab is using FABTEX_SALES_DB. Close other FABTEX tabs and reload to retry deletion."));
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
      const needsConsolidationBackup = existingNames.has("FABTEX_SALES_DB")
        || existingNames.has(LEGACY_PRODUCT_DB)
        || Boolean(existingMain && Number(existingMain.version || 0) < DB_VERSION);
      await exportPreMigrationBackup(existingNames, needsConsolidationBackup);
      const db = await new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      let upgradeTransaction = null;
      let upgradeError = null;
      request.onupgradeneeded = event => {
        upgradeTransaction = request.transaction;
        try {
          upgradeSchema(request.result, request.transaction, event.oldVersion);
        } catch (error) {
          upgradeError = error;
          reject(error);
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); openPromise = null; };
        resolve(db);
      };
      request.onerror = () => reject(upgradeTransaction?.__fabtexMigrationError || upgradeError || request.error || new Error("Unable to open FABTEX_DB."));
      request.onblocked = () => reject(new Error("Close other FABTEX tabs and reload to complete the shared database setup."));
      });
      try {
        await migrateProductMasterDatabase(db, existingNames);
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

  async function reconcileGenericCodeBalances() {
    const database = await open();
    const stores = ["purchase_transactions", "opening_stock_transactions", "barcode_records", "generic_code_balances"];
    if (stores.some(name => !database.objectStoreNames.contains(name))) {
      throw new Error("Required Generic Code reconciliation stores are unavailable.");
    }
    return new Promise((resolve, reject) => {
      const tx = database.transaction(stores, "readwrite");
      const purchasesReq = tx.objectStore("purchase_transactions").getAll();
      const openingReq = tx.objectStore("opening_stock_transactions").getAll();
      const barcodesReq = tx.objectStore("barcode_records").getAll();
      const balancesReq = tx.objectStore("generic_code_balances").getAll();
      let reads = 0, failed = false, repaired = 0, skipped = [];
      const fail = error => {
        if (failed) return;
        failed = true;
        try { tx.abort(); } catch (_) {}
        reject(error instanceof Error ? error : new Error("Generic Code balance reconciliation failed."));
      };
      const apply = () => {
        if (failed || ++reads !== 4) return;
        try {
          const totals = new Map(), purchaseContributions = new Map(), openingContributions = new Map();
          const invalid = new Set();
          const add = (code, quantity, sourceMap, sourceId) => {
            code = String(code || "").trim();
            quantity = Number(quantity);
            if (!code) return;
            if (!Number.isFinite(quantity) || quantity <= 0 || !sourceId) { invalid.add(code); return; }
            totals.set(code, (totals.get(code) || 0) + quantity);
            if (!sourceMap.has(code)) sourceMap.set(code, {});
            sourceMap.get(code)[String(sourceId)] = (sourceMap.get(code)[String(sourceId)] || 0) + quantity;
          };
          (purchasesReq.result || []).forEach(p => (p.items || []).forEach((item, index) => {
            let code = String(item.genericCode || "").trim();
            if (!code) {
              const initials = value => String(value || "").normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
              const digits = String(p.poNumber || "").replace(/\D/g, "");
              if (initials(item.product).length === 2 && initials(item.category).length === 2 && digits.length >= 3) {
                code = initials(item.product) + initials(item.category) + digits.slice(-3) + "-" + String(index + 1).padStart(3, "0");
              }
            }
            add(code, item.quantity, purchaseContributions, p.id);
          }));
          (openingReq.result || []).filter(p => (p.status || "Active") === "Active").forEach(p =>
            (p.items || []).forEach(item => add(item.genericCode, item.quantity, openingContributions, p.id))
          );
          const consumed = new Map();
          (barcodesReq.result || []).forEach(record => {
            const code = String(record.genericCode || "").trim();
            if (!code) return;
            const quantity = record.quantity === undefined || record.quantity === null || record.quantity === "" ? 1 : Number(record.quantity);
            if (!Number.isFinite(quantity) || quantity <= 0) { invalid.add(code); return; }
            consumed.set(code, (consumed.get(code) || 0) + quantity);
          });
          const existing = new Map((balancesReq.result || []).map(row => [String(row.genericCode || "").trim(), row]));
          const now = new Date().toISOString();
          const allCodes = new Set([...existing.keys(), ...totals.keys()]);
          allCodes.forEach(code => {
            if (invalid.has(code)) { skipped.push(code + " (invalid source or barcode quantity)"); return; }
            const total = totals.get(code) || 0;
            const remaining = total - (consumed.get(code) || 0);
            if (!Number.isFinite(remaining) || remaining < -0.000001) { skipped.push(code + " (barcode quantity exceeds source quantity)"); return; }
            const old = existing.get(code) || {};
            const next = { ...old, genericCode: code, availableQuantity: Math.max(0, remaining),
              purchaseContributions: purchaseContributions.get(code) || {},
              openingStockContributions: openingContributions.get(code) || {}, updatedAt: now };
            if (Number(old.availableQuantity) !== next.availableQuantity ||
                JSON.stringify(old.purchaseContributions || {}) !== JSON.stringify(next.purchaseContributions) ||
                JSON.stringify(old.openingStockContributions || {}) !== JSON.stringify(next.openingStockContributions)) {
              tx.objectStore("generic_code_balances").put(next); repaired++;
            }
          });
        } catch (error) { fail(error); }
      };
      [purchasesReq, openingReq, barcodesReq, balancesReq].forEach(req => {
        req.onsuccess = apply;
        req.onerror = () => fail(req.error);
      });
      tx.oncomplete = () => { if (!failed) resolve({ repaired, skipped }); };
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Generic Code balance reconciliation failed.")); };
    });
  }


  function reconcileWithinTransaction(tx, purchases, openings, barcodes, balances) {
    const totals = new Map(), purchaseContributions = new Map(), openingContributions = new Map(), invalid = new Set();
    const add = (code, quantity, map, sourceId) => {
      code = String(code || "").trim(); quantity = Number(quantity);
      if (!code) return;
      if (!Number.isFinite(quantity) || quantity <= 0 || !sourceId) { invalid.add(code); return; }
      totals.set(code, (totals.get(code) || 0) + quantity);
      if (!map.has(code)) map.set(code, {});
      map.get(code)[String(sourceId)] = (map.get(code)[String(sourceId)] || 0) + quantity;
    };
    purchases.forEach(p => (p.items || []).forEach((item, index) => {
      let code = String(item.genericCode || "").trim();
      if (!code) {
        const initials = value => String(value || "").normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
        const digits = String(p.poNumber || "").replace(/\D/g, "");
        if (initials(item.product).length === 2 && initials(item.category).length === 2 && digits.length >= 3) code = initials(item.product) + initials(item.category) + digits.slice(-3) + "-" + String(index + 1).padStart(3, "0");
      }
      add(code, item.quantity, purchaseContributions, p.id);
    }));
    openings.filter(p => (p.status || "Active") === "Active").forEach(p => (p.items || []).forEach(item => add(item.genericCode, item.quantity, openingContributions, p.id)));
    const consumed = new Map();
    barcodes.forEach(record => {
      const code = String(record.genericCode || "").trim();
      if (!code) return;
      const qty = record.quantity == null || record.quantity === "" ? 1 : Number(record.quantity);
      if (!Number.isFinite(qty) || qty <= 0) { invalid.add(code); return; }
      consumed.set(code, (consumed.get(code) || 0) + qty);
    });
    const balanceStore = tx.objectStore("generic_code_balances");
    const existing = new Map(balances.map(row => [String(row.genericCode || "").trim(), row]));
    const now = new Date().toISOString();
    const allCodes = new Set([...existing.keys(), ...totals.keys()]);
    allCodes.forEach(code => {
      if (invalid.has(code)) return;
      const total = totals.get(code) || 0;
      const remaining = total - (consumed.get(code) || 0);
      if (!Number.isFinite(remaining) || remaining < -0.000001) return;
      const old = existing.get(code) || {};
      balanceStore.put({ ...old, genericCode: code, availableQuantity: Math.max(0, remaining),
        purchaseContributions: purchaseContributions.get(code) || {},
        openingStockContributions: openingContributions.get(code) || {}, updatedAt: now });
    });
  }

  async function saveOpeningStockTransaction(record, editingId, sequence) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const names = ["app_metadata", "opening_stock_transactions", "purchase_transactions", "barcode_records", "generic_code_balances"];
      const tx = database.transaction(names, "readwrite");
      const metadata = tx.objectStore("app_metadata"), openingsStore = tx.objectStore("opening_stock_transactions");
      const requests = [
        openingsStore.getAll(), tx.objectStore("purchase_transactions").getAll(),
        tx.objectStore("barcode_records").getAll(), tx.objectStore("generic_code_balances").getAll(),
        metadata.get("openingStockSequence")
      ];
      let done = 0, failed = false, output = null;
      const fail = error => { if (failed) return; failed = true; try { tx.abort(); } catch (_) {} reject(error); };
      const apply = () => {
        if (failed || ++done !== requests.length) return;
        try {
          const openings = requests[0].result || [], purchases = requests[1].result || [];
          const barcodes = requests[2].result || [], balances = requests[3].result || [];
          const counter = Number(requests[4].result?.value || 0);
          const isEdit = Boolean(editingId);
          if (isEdit && !openings.some(row => row.id === editingId && (row.status || "Active") !== "Cancelled")) throw new Error("Opening Stock record is missing or Cancelled.");
          const expectedSequence = Math.max(1, counter + 1);
          if (!isEdit && Number(sequence) !== expectedSequence) throw new Error("Opening Stock number changed. Reload and try again.");
          const duplicate = openings.find(row => row.id !== editingId && (row.items || []).some(item => (record.items || []).some(next => String(item.genericCode || "").trim() === String(next.genericCode || "").trim())));
          if (duplicate) throw new Error("Generic Code already exists in saved Opening Stock " + duplicate.openingStockNo + ".");
          const purchaseDuplicate = purchases.find(row => (row.items || []).some(item => (record.items || []).some(next => String(item.genericCode || "").trim() === String(next.genericCode || "").trim())));
          if (purchaseDuplicate) throw new Error("Generic Code already exists in Purchase Entry " + purchaseDuplicate.poNumber + ".");
          const existingRecord = isEdit ? openings.find(row => row.id === editingId) : null;
          const nextRecord = { ...(existingRecord || {}), ...record, id: isEdit ? editingId : record.id, status: "Active" };
          if (isEdit) openingsStore.put(nextRecord); else { openingsStore.add(nextRecord); metadata.put({ key: "openingStockSequence", value: expectedSequence }); }
          const nextOpenings = isEdit ? openings.map(row => row.id === editingId ? nextRecord : row) : [...openings, nextRecord];
          reconcileWithinTransaction(tx, purchases, nextOpenings, barcodes, balances);
          output = nextRecord;
        } catch (error) { fail(error); }
      };
      requests.forEach(req => { req.onsuccess = apply; req.onerror = () => fail(req.error || new Error("Opening Stock atomic save failed.")); });
      tx.oncomplete = () => { if (!failed) resolve(output); };
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Opening Stock atomic save failed.")); };
    });
  }

  async function cancelOpeningStockTransaction(id) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const names = ["opening_stock_transactions", "purchase_transactions", "barcode_records", "generic_code_balances"];
      const tx = database.transaction(names, "readwrite");
      const openingsStore = tx.objectStore("opening_stock_transactions");
      const requests = [openingsStore.getAll(), tx.objectStore("purchase_transactions").getAll(), tx.objectStore("barcode_records").getAll(), tx.objectStore("generic_code_balances").getAll()];
      let done = 0, failed = false, output = null;
      const fail = error => { if (failed) return; failed = true; try { tx.abort(); } catch (_) {} reject(error); };
      const apply = () => {
        if (failed || ++done !== requests.length) return;
        try {
          const openings = requests[0].result || [], current = openings.find(row => row.id === id);
          if (!current) throw new Error("Opening Stock record not found.");
          if ((current.status || "Active") === "Cancelled") throw new Error("Opening Stock record is already Cancelled.");
          const next = { ...current, status: "Cancelled", cancelledAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
          openingsStore.put(next);
          reconcileWithinTransaction(tx, requests[1].result || [], openings.map(row => row.id === id ? next : row),
            requests[2].result || [], requests[3].result || []);
          output = next;
        } catch (error) { fail(error); }
      };
      requests.forEach(req => { req.onsuccess = apply; req.onerror = () => fail(req.error || new Error("Opening Stock cancellation failed.")); });
      tx.oncomplete = () => { if (!failed) resolve(output); };
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Opening Stock cancellation failed.")); };
    });
  }

  window.FABTEXDB = Object.freeze({
    name: DB_NAME,
    version: DB_VERSION,
    open,
    reconcileGenericCodeBalances,
    saveOpeningStockTransaction,
    cancelOpeningStockTransaction
  });
})();
