(() => {
  "use strict";

  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 3;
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
    ["purchase_transactions", { keyPath: "id" }, [
      ["poNumber", "poNumber", { unique: false }],
      ["purchaseDate", "purchaseDate", { unique: false }]
    ]],
    ["generic_code_balances", { keyPath: "genericCode" }, [
      ["availableQuantity", "availableQuantity", { unique: false }]
    ]],
    ["barcode_records", { keyPath: "id" }, [
      ["genericCode", "genericCode", { unique: false }],
      ["status", "status", { unique: false }]
    ]]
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

    // Owner-approved fresh setup: existing FABTEX_DB records are intentionally discarded.
    if (oldVersion > 0) {
      ["suppliers", "app_metadata"].forEach(name => {
        if (db.objectStoreNames.contains(name)) transaction.objectStore(name).clear();
      });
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

  async function open() {
    if (openPromise) return openPromise;
    openPromise = new Promise((resolve, reject) => {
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
    }).then(async db => {
      try {
        await removeLegacyProductDatabase();
        return db;
      } catch (error) {
        db.close();
        throw error;
      }
    }).catch(error => {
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