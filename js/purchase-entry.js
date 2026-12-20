(() => {
  "use strict";
  const root = document.querySelector(".purchase-content");
  if (!root || root.dataset.purchaseJsReady === "true") return;
  root.dataset.purchaseJsReady = "true";

  const byLabel = (scope, text) => [...scope.querySelectorAll("label")].find(label => label.childNodes[0]?.textContent?.trim() === text || label.textContent.trim().startsWith(text));
  const field = (text) => byLabel(root, text)?.querySelector("input,select,textarea");
  const entryPanel = root.querySelector(".purchase-entry-panel");
  const transactionPanel = root.querySelector(".purchase-transaction-panel");
  const itemBody = root.querySelector(".table-card tbody");
  const transactionBody = root.querySelector(".transaction-results tbody");
  const itemTemplate = root.querySelector("#purchase-transaction-row-template");
  const addItemButton = root.querySelector(".line-action button");
  const saveButton = root.querySelector(".save-button");
  const countNode = root.querySelector(".transaction-count");
  const searchInput = root.querySelector('.transaction-filter-grid input[type="search"]');
  const dateInputs = root.querySelectorAll('.transaction-filter-grid input[type="date"]');
  const supplierSearch = root.querySelectorAll('.transaction-filter-grid input[type="search"]')[1];
  const state = { items: [], transactions: [], editingItem: null, editingTransaction: null, dirty: false, sequence: 1, nextLineSequence: 1 };
  let previousPaymentMode = "";
  const money = n => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
  const number = n => Number.isFinite(Number(n)) ? Number(n) : 0;
  const val = name => field(name)?.value?.trim() || "";
  const set = (name, value) => { const el = field(name); if (el) el.value = value ?? ""; };
  const confirmAction = message => window.confirm(message);
  const notify = (message, type = "info") => {
    let node = root.querySelector(".purchase-js-notice");
    if (!node) {
      node = document.createElement("div");
      node.className = "purchase-js-notice";
      node.setAttribute("role", "status");
      root.prepend(node);
    }
    node.textContent = message;
    node.dataset.type = type;
  };
  const getLine = () => ({
    product: val("Product"), category: val("Category"), genericCode: val("Generic Code"),
    quantity: number(val("Quantity")), unit: val("Unit"), rate: number(val("Purchase Rate"))
  });
  const buildGenericCode = (product, category, poNumber, lineNumber) => {
    const initials = value => String(value || "").normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
    const productCode = initials(product);
    const categoryCode = initials(category);
    const poDigits = String(poNumber || "").replace(/\D/g, "");
    if (productCode.length !== 2) throw new Error("Product name must contain at least two English letters to create Generic Code.");
    if (categoryCode.length !== 2) throw new Error("Category name must contain at least two English letters to create Generic Code.");
    if (poDigits.length < 3) throw new Error("PO Number must contain at least three digits to create Generic Code.");
    return productCode + categoryCode + poDigits.slice(-3) + "-" + String(lineNumber).padStart(3, "0");
  };
  const genericLineNumber = code => {
    const match = String(code || "").match(/-(\d+)$/);
    return match ? Number(match[1]) : 0;
  };
  const updateGenericCodePreview = () => {
    const lineNumber = state.editingItem === null
      ? state.nextLineSequence
      : (genericLineNumber(state.items[state.editingItem]?.genericCode) || state.editingItem + 1);
    try {
      const product = val("Product"), category = val("Category"), poNumber = val("PO Number");
      set("Generic Code", product && category && poNumber ? buildGenericCode(product, category, poNumber, lineNumber) : "");
    } catch (_) {
      set("Generic Code", "");
    }
  };
  const clearLine = () => { ["Product","Category","Generic Code","Quantity","Unit","Purchase Rate"].forEach(name => set(name, "")); clearHistoricalMasterOptions(); };
  const updateLineAmount = () => {
    const amount = number(val("Quantity")) * number(val("Purchase Rate"));
    set("Item Amount", money(amount));
  };
  const itemAmount = item => item.quantity * item.rate;
  const totals = () => {
    const gross = state.items.reduce((sum, item) => sum + itemAmount(item), 0);
    const quantity = state.items.reduce((sum, item) => sum + item.quantity, 0);
    const discount = number(val("Bill Discount"));
    const net = Math.max(0, gross - discount);
    const paid = number(val("Paid Amount"));
    return { gross, quantity, net, paid, balance: net - paid };
  };
  const renderItems = () => {
    itemBody.replaceChildren();
    if (!state.items.length) {
      const row = document.createElement("tr"); row.className = "empty-row";
      const cell = document.createElement("td"); cell.colSpan = 9; cell.textContent = "No items added. Enter a purchase line and use Add Item.";
      row.append(cell); itemBody.append(row);
    } else state.items.forEach((item, index) => {
      const row = document.createElement("tr");
      [index + 1, item.product, item.category, item.genericCode, item.quantity, item.unit, money(item.rate), money(itemAmount(item))].forEach(value => {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      });
      const action = document.createElement("td");
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "row-action-button"; edit.textContent = "Edit";
      edit.addEventListener("click", () => { state.editingItem = index; clearHistoricalMasterOptions(); setMasterSelection("Product",item.product,true); setMasterSelection("Category",item.category,true); set("Generic Code",item.genericCode); set("Quantity",item.quantity); set("Unit",item.unit); set("Purchase Rate",item.rate); updateLineAmount(); addItemButton.textContent = "Update Item"; });
      const del = document.createElement("button"); del.type = "button"; del.className = "row-action-button delete-row-action"; del.textContent = "Delete";
      del.addEventListener("click", () => { if (confirmAction("Delete this purchase item?")) { state.items.splice(index,1); state.dirty=true; renderItems(); renderTotals(); } });
      action.append(edit, document.createTextNode(" "), del); row.append(action); itemBody.append(row);
    });
  };
  const getPaymentStatus = ({ paid, balance }) => {
    const paidAmount = Math.round(paid * 100) / 100;
    const balanceAmount = Math.round(balance * 100) / 100;
    if (balanceAmount <= 0) return "Paid";
    if (paidAmount > 0) return "Partial Payment";
    return "Due";
  };
  const renderTotals = () => {
    const paidField = field("Paid Amount");
    if (val("Payment Mode") === "Credit") {
      if (number(val("Paid Amount")) !== 0) set("Paid Amount", "0.00");
      if (paidField) paidField.disabled = true;
    } else if (paidField) {
      paidField.disabled = false;
    }
    const t = totals();
    const metrics = root.querySelectorAll(".summary-metric strong");
    if (metrics[0]) metrics[0].textContent = String(state.items.length);
    if (metrics[1]) metrics[1].textContent = t.quantity.toFixed(3);
    if (metrics[2]) metrics[2].textContent = "₹ " + money(t.gross);
    const net = root.querySelector(".net-total strong"); if (net) net.textContent = "₹ " + money(t.net);
    set("Balance Amount", money(t.balance));
    const paymentStatus = root.querySelector("#payment-status");
    if (paymentStatus) paymentStatus.textContent = getPaymentStatus(t);
  };
  const validateHeader = () => {
    const required = [
      ["PO Number","PO Number is required."],
      ["Purchase Date","Purchase Date is required."],
      ["Supplier Name","Supplier Name is required."],
      ["Supplier Invoice No.","Supplier Invoice No. is required."],
      ["Supplier Invoice Date","Supplier Invoice Date is required."]
    ];
    for (const [name,message] of required) if (!val(name)) { field(name)?.focus(); notify(message,"error"); return false; }
    if (!state.items.length) { notify("Add at least one purchase item before saving.","error"); return false; }
    const t = totals();
    if (t.paid < 0 || t.paid > t.net) { field("Paid Amount")?.focus(); notify("Paid Amount must be between 0 and Net Bill Amount.","error"); return false; }
    if (number(val("Bill Discount")) > t.gross) { field("Bill Discount")?.focus(); notify("Bill Discount cannot exceed Gross Amount.","error"); return false; }
    return true;
  };
  const todayLocal = () => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0,10);
  };
  const setHeaderDefaults = () => {
    set("Purchase Date", todayLocal());
    set("Supplier Invoice Date", todayLocal());
    const po = field("PO Number");
    if (po && !po.value) po.value = "PO#1000";
  };
  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 3;
  const SUPPLIERS_STORE = "suppliers";
  const METADATA_STORE = "app_metadata";

  const PRODUCT_MASTER_STORES = { Product: "products", Category: "categories" };
  let productMasterDb = null;

  const openExistingProductMasterDatabase = async () => {
    if (!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
    return window.FABTEXDB.open();
  };

  const readActiveMasterRecords = async (storeName) => {
    const tx = productMasterDb.transaction(storeName, "readonly");
    const records = await requestResult(tx.objectStore(storeName).getAll());
    await transactionDone(tx);
    return records.filter(record => record.status === "Active" && String(record.name || "").trim())
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  };

  const clearHistoricalMasterOptions = () => {
    ["Product", "Category"].forEach(name => {
      const select = field(name);
      if (select) select.querySelectorAll('option[data-historical="true"]').forEach(option => option.remove());
    });
  };

  const setMasterSelection = (name, value, preserveHistorical = false) => {
    const select = field(name);
    if (!select) return;
    const target = String(value ?? "");
    if (target && ![...select.options].some(option => option.value === target) && preserveHistorical) {
      const option = new Option(target + " (Existing value)", target);
      option.dataset.historical = "true";
      select.add(option);
    }
    select.value = target;
  };

  const loadProductMasterDropdowns = async () => {
    const productSelect = field("Product");
    const categorySelect = field("Category");
    if (!productSelect || !categorySelect) return;
    productSelect.disabled = true;
    categorySelect.disabled = true;
    try {
      productMasterDb = await openExistingProductMasterDatabase();
      const [products, categories] = await Promise.all([
        readActiveMasterRecords(PRODUCT_MASTER_STORES.Product),
        readActiveMasterRecords(PRODUCT_MASTER_STORES.Category)
      ]);
      const populate = (select, records, placeholder) => {
        const selected = select.value;
        select.replaceChildren(new Option(placeholder, ""));
        records.forEach(record => select.add(new Option(record.name, record.name)));
        if (selected && [...select.options].some(option => option.value === selected)) select.value = selected;
        select.disabled = false;
      };
      populate(productSelect, products, "Select product");
      populate(categorySelect, categories, "Select category");
      if (!products.length || !categories.length) {
        const missing = !products.length && !categories.length ? "products or categories" : !products.length ? "products" : "categories";
        notify("Product Master loaded. No active " + missing + " are available.", "error");
      }
    } catch (error) {
      productSelect.replaceChildren(new Option("Product list unavailable", ""));
      categorySelect.replaceChildren(new Option("Category list unavailable", ""));
      productSelect.disabled = true;
      categorySelect.disabled = true;
      notify("Unable to load Product Master lists: " + error.message, "error");
    }
  };
  let purchaseDb = null;
  let poAllocation = Promise.resolve();

  const backfillPurchaseSupplierIds = async () => {
    if (!purchaseDb) throw new Error("Shared FABTEX database is not ready.");
    const markerKey = "purchaseSupplierIdBackfill_v1";
    const checkTx = purchaseDb.transaction([SUPPLIERS_STORE, "purchase_transactions", METADATA_STORE], "readonly");
    const suppliersRequest = checkTx.objectStore(SUPPLIERS_STORE).getAll();
    const purchasesRequest = checkTx.objectStore("purchase_transactions").getAll();
    const markerRequest = checkTx.objectStore(METADATA_STORE).get(markerKey);
    const snapshot = await new Promise((resolve, reject) => {
      checkTx.oncomplete = () => resolve({ suppliers: suppliersRequest.result || [], purchases: purchasesRequest.result || [], marker: markerRequest.result || null });
      checkTx.onabort = checkTx.onerror = () => reject(checkTx.error || new Error("Unable to inspect Purchase Supplier IDs."));
    });
    if (snapshot.marker) return snapshot.marker.value;
    const missing = snapshot.purchases.filter(item => !String(item.supplierId || "").trim());
    if (!missing.length) return { matched: 0, unmatched: 0, alreadyComplete: true };
    const backup = {
      format: "FABTEX Purchase Supplier ID backfill backup",
      exportedAt: new Date().toISOString(),
      purpose: "Pre-change backup of Supplier Master and Purchase Transactions",
      stores: { suppliers: snapshot.suppliers, purchase_transactions: snapshot.purchases }
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = "FABTEX-Purchase-Supplier-ID-backup-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (!window.confirm("A backup of Supplier Master and Purchase Transactions was downloaded. Confirm that you have saved the backup before continuing the Supplier ID backfill.")) {
        throw new Error("Supplier ID backfill paused. Save the downloaded backup and reload Purchase Entry to continue.");
      }
    } finally { URL.revokeObjectURL(url); }
    return new Promise((resolve, reject) => {
      const tx = purchaseDb.transaction([SUPPLIERS_STORE, "purchase_transactions", METADATA_STORE], "readwrite");
      const supplierStore = tx.objectStore(SUPPLIERS_STORE);
      const purchaseStore = tx.objectStore("purchase_transactions");
      const metadataStore = tx.objectStore(METADATA_STORE);
      const suppliersReq = supplierStore.getAll();
      const purchasesReq = purchaseStore.getAll();
      let reads = 0, result = null, failed = false;
      const fail = error => { if (failed) return; failed = true; try { tx.abort(); } catch (_) {} reject(error); };
      const apply = () => {
        if (failed || ++reads !== 2) return;
        const byName = new Map();
        (suppliersReq.result || []).forEach(supplier => {
          const key = normalizeSupplierName(supplier.supplierName);
          if (!key) return;
          if (!byName.has(key)) byName.set(key, []);
          byName.get(key).push(supplier);
        });
        let matched = 0;
        const unmatched = [];
        (purchasesReq.result || []).forEach(purchase => {
          if (String(purchase.supplierId || "").trim()) return;
          const key = normalizeSupplierName(purchase.supplierName);
          const matches = byName.get(key) || [];
          if (matches.length === 1 && matches[0].supplierId) {
            purchaseStore.put({ ...purchase, supplierId: matches[0].supplierId });
            matched += 1;
          } else {
            unmatched.push({ purchaseId: purchase.id, poNumber: purchase.poNumber, supplierName: purchase.supplierName, reason: matches.length ? "ambiguous supplier match" : "no supplier match" });
          }
        });
        result = { matched, unmatched: unmatched.length, unmatchedRecords: unmatched, completedAt: new Date().toISOString() };
        metadataStore.put({ key: markerKey, value: result });
      };
      suppliersReq.onsuccess = apply;
      purchasesReq.onsuccess = apply;
      suppliersReq.onerror = () => fail(suppliersReq.error || new Error("Unable to read Supplier Master."));
      purchasesReq.onerror = () => fail(purchasesReq.error || new Error("Unable to read Purchase Transactions."));
      tx.oncomplete = () => { if (!failed) resolve(result); };
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Supplier ID backfill failed; records were not committed.")); };
    });
  };


  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
  const transactionDone = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
  });
  const openPurchaseDatabase = async () => {
    if (!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
    purchaseDb = await window.FABTEXDB.open();
    if (!purchaseDb.objectStoreNames.contains(SUPPLIERS_STORE) ||
        !purchaseDb.objectStoreNames.contains(METADATA_STORE)) {
      throw new Error("Required FABTEX supplier/metadata stores are unavailable.");
    }
    return purchaseDb;
  };
  const normalizeSupplierName = value => String(value || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const loadActiveSuppliers = async () => {
    const select = field("Supplier Name");
    if (!select) return;
    try {
      if (!purchaseDb) await openPurchaseDatabase();
      const tx = purchaseDb.transaction(SUPPLIERS_STORE, "readonly");
      const records = await requestResult(tx.objectStore(SUPPLIERS_STORE).getAll());
      await transactionDone(tx);
      const selected = select.value;
      select.replaceChildren(new Option("Select supplier", ""));
      records.filter(item => item.status === "Active")
        .sort((a,b) => String(a.supplierName).localeCompare(String(b.supplierName)))
        .forEach(item => {
          const option = new Option(item.supplierName, item.supplierName);
          option.dataset.supplierId = String(item.supplierId || "");
          option.dataset.normalizedName = String(item.normalizedName || normalizeSupplierName(item.supplierName));
          select.add(option);
        });
      if ([...select.options].some(option => option.value === selected)) select.value = selected;
      if (!records.some(item => item.status === "Active")) notify("No active suppliers found in Supplier Master.", "error");
    } catch (error) {
      select.replaceChildren(new Option("Supplier list unavailable", ""));
      select.disabled = true;
      notify("Unable to load suppliers: " + error.message, "error");
    }
  };
  const allocatePurchaseOrderNumber = () => {
    poAllocation = poAllocation.then(async () => {
      if (!purchaseDb) await openPurchaseDatabase();
      // Reading the next number must not consume it. A page reload should
      // continue showing the same unsaved PO number.
      const tx = purchaseDb.transaction(METADATA_STORE, "readonly");
      const counter = await requestResult(tx.objectStore(METADATA_STORE).get("nextPurchaseOrderNumber"));
      await transactionDone(tx);
      const nextNumber = Math.max(1000, Number(counter?.value) || 1000);
      const po = field("PO Number");
      if (po && !state.editingTransaction) po.value = "PO#" + nextNumber;
      updateGenericCodePreview();
    }).catch(error => notify("Unable to allocate Purchase Order Number: " + error.message, "error"));
    return poAllocation;
  };
  const resetForm = (assignNewPo = true) => {
    ["Supplier Name","Supplier Invoice No.","Product","Quantity","Unit","Purchase Rate","Bill Discount","Payment Mode","Paid Amount"].forEach(name => set(name,""));
    previousPaymentMode = "";
    set("Supplier Invoice Date", todayLocal());
    set("Category",""); clearHistoricalMasterOptions(); set("Generic Code",""); set("Item Amount",""); set("Balance Amount","");
    state.items = []; state.editingItem = null; state.editingTransaction = null; state.dirty = false; state.nextLineSequence = 1;
    addItemButton.textContent = "＋ Add Item";
    setHeaderDefaults();
    if (assignNewPo) allocatePurchaseOrderNumber();
    renderItems(); renderTotals();
  };
  const createLineId = () => (window.crypto && typeof window.crypto.randomUUID === "function")
    ? window.crypto.randomUUID()
    : "line-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const lineContributions = transaction => {
    const result = new Map();
    (transaction?.items || []).forEach((item, index) => {
      const code = String(item.genericCode || "").trim();
      const quantity = Number(item.quantity);
      if (!code || !Number.isFinite(quantity) || quantity <= 0) throw new Error("Every purchase line must have a valid Generic Code and positive Quantity.");
      if (result.has(code)) throw new Error("Duplicate Generic Code " + code + " exists in this Purchase Entry. Each purchase line must have its own Generic Code.");
      result.set(code, quantity);
    });
    return result;
  };
  const persistPurchaseTransaction = transactionRecord => new Promise((resolve, reject) => {
    if (!purchaseDb) { reject(new Error("Shared FABTEX database is not ready.")); return; }
    const names = ["purchase_transactions", "generic_code_balances", "barcode_records", "opening_stock_transactions", METADATA_STORE];
    if (names.some(name => !purchaseDb.objectStoreNames.contains(name))) {
      reject(new Error("Required Purchase/Generic Code database stores are missing."));
      return;
    }
    const transaction = purchaseDb.transaction(names, "readwrite");
    const purchases = transaction.objectStore("purchase_transactions");
    const balances = transaction.objectStore("generic_code_balances");
    const barcodes = transaction.objectStore("barcode_records");
    const metadata = transaction.objectStore(METADATA_STORE);
    const openingStocks = transaction.objectStore("opening_stock_transactions");
    let oldRecord = null, allBalances = null, allBarcodes = null, allPurchases = null, allOpeningStocks = null, counterRecord = null, completedReads = 0, failed = false;
    const fail = error => {
      if (failed) return;
      failed = true;
      try { transaction.abort(); } catch (_) {}
      reject(error instanceof Error ? error : new Error("Unable to update purchase inventory."));
    };
    const apply = () => {
      if (failed || ++completedReads !== 6) return;
      try {
        const before = lineContributions(oldRecord);
        const submittedPo = String(transactionRecord?.poNumber || "").trim().toUpperCase();
        if (!submittedPo) throw new Error("Purchase Order Number is required.");
        const duplicatePo = (allPurchases || []).find(item =>
          String(item.poNumber || "").trim().toUpperCase() === submittedPo &&
          item.id !== transactionRecord?.id
        );
        if (duplicatePo) throw new Error("Purchase Order Number " + submittedPo + " already exists. Duplicate Purchase Entries are not allowed.");
        const after = lineContributions(transactionRecord);
        const duplicateCode = (allPurchases || []).find(purchase =>
          purchase.id !== transactionRecord?.id &&
          (purchase.items || []).some((item, index) => {
            const existingCode = String(item.genericCode || "").trim();
            return [...after.keys()].some(code => code === existingCode ||
              (!existingCode && code === buildGenericCode(item.product, item.category, purchase.poNumber, index + 1)));
          })
        );
        if (duplicateCode) throw new Error("A Generic Code in this Purchase Entry already exists in another saved Purchase Entry. Reload and review the purchase lines before saving.");
        const openingDuplicate = (allOpeningStocks || []).find(record => (record.items || []).some(item => after.has(String(item.genericCode || "").trim())));
        if (openingDuplicate) throw new Error("A Generic Code in this Purchase Entry already exists in Opening Stock " + openingDuplicate.openingStockNo + ". Generic Codes must be unique across both sources.");
        if (!oldRecord) {
          const nextNumber = Math.max(1000, Number(counterRecord?.value) || 1000);
          const submittedNumber = Number(String(transactionRecord.poNumber || "").replace(/\D/g, ""));
          if (submittedNumber !== nextNumber) {
            throw new Error("This Purchase No. is no longer current. Reload Purchase Entry to get the next available number.");
          }
          metadata.put({ key: "nextPurchaseOrderNumber", value: nextNumber + 1 });
        }
        const codes = new Set([...before.keys(), ...after.keys()]);
        const balanceByCode = new Map(allBalances.map(item => [item.genericCode, item]));
        const updates = [];
        codes.forEach(code => {
          const current = balanceByCode.get(code) || {
            genericCode: code, availableQuantity: 0, purchaseContributions: {}
          };
          const contributions = { ...(current.purchaseContributions || {}) };
          const oldQty = before.get(code) || 0;
          const newQty = after.get(code) || 0;
          const delta = newQty - oldQty;
          const nextAvailable = Number(current.availableQuantity || 0) + delta;
          if (!Number.isFinite(nextAvailable) || nextAvailable < -0.000001) {
            throw new Error("Cannot reduce Generic Code " + code + " because some purchased units have already been consumed by Barcode Management.");
          }
          const nextContributionKey = transactionRecord
            ? transactionRecord.id
            : null;
          if (oldRecord) delete contributions[oldRecord.id];
          if (transactionRecord && newQty > 0) contributions[transactionRecord.id] = newQty;
          updates.push({
            genericCode: code,
            availableQuantity: Math.max(0, nextAvailable),
            purchaseContributions: contributions,
            openingStockContributions: current.openingStockContributions || {},
            updatedAt: new Date().toISOString()
          });
        });
        updates.forEach(item => balances.put(item));
        if (transactionRecord) purchases.put(transactionRecord);
        else if (oldRecord) purchases.delete(oldRecord.id);
      } catch (error) { fail(error); }
    };
    const oldRequest = purchases.get(transactionRecord?.id || "");
    oldRequest.onsuccess = () => { oldRecord = oldRequest.result || null; apply(); };
    oldRequest.onerror = () => fail(oldRequest.error);
    const balanceRequest = balances.getAll();
    balanceRequest.onsuccess = () => { allBalances = balanceRequest.result || []; apply(); };
    balanceRequest.onerror = () => fail(balanceRequest.error);
    const barcodeRequest = barcodes.getAll();
    barcodeRequest.onsuccess = () => { allBarcodes = barcodeRequest.result || []; apply(); };
    barcodeRequest.onerror = () => fail(barcodeRequest.error);
    const purchasesRequest = purchases.getAll();
    purchasesRequest.onsuccess = () => { allPurchases = purchasesRequest.result || []; apply(); };
    purchasesRequest.onerror = () => fail(purchasesRequest.error);
    const openingRequest = openingStocks.getAll();
    openingRequest.onsuccess = () => { allOpeningStocks = openingRequest.result || []; apply(); };
    openingRequest.onerror = () => fail(openingRequest.error);
    const counterRequest = metadata.get("nextPurchaseOrderNumber");
    counterRequest.onsuccess = () => { counterRecord = counterRequest.result || null; apply(); };
    counterRequest.onerror = () => fail(counterRequest.error);
    transaction.oncomplete = () => { if (!failed) resolve(oldRecord); };
    transaction.onabort = transaction.onerror = () => {
      if (!failed) reject(transaction.error || new Error("Purchase transaction could not be saved."));
    };
  });
  const loadPurchaseTransactions = async () => {
    if (!purchaseDb) await openPurchaseDatabase();
    const tx = purchaseDb.transaction("purchase_transactions", "readonly");
    const records = await requestResult(tx.objectStore("purchase_transactions").getAll());
    await transactionDone(tx);
    state.transactions = records.sort((a, b) =>
      String(b.purchaseDate || "").localeCompare(String(a.purchaseDate || "")) ||
      String(b.poNumber || "").localeCompare(String(a.poNumber || ""))
    );
    renderTransactions();
  };
  const deletePurchaseTransaction = id => new Promise((resolve, reject) => {
    if (!purchaseDb) { reject(new Error("Shared FABTEX database is not ready.")); return; }
    const names = ["purchase_transactions", "generic_code_balances", "barcode_records"];
    const transaction = purchaseDb.transaction(names, "readwrite");
    const purchases = transaction.objectStore("purchase_transactions");
    const balances = transaction.objectStore("generic_code_balances");
    const request = purchases.get(id);
    let record = null, allBalances = null, readCount = 0, failed = false;
    const fail = error => {
      if (failed) return;
      failed = true;
      try { transaction.abort(); } catch (_) {}
      reject(error instanceof Error ? error : new Error("Unable to delete purchase transaction."));
    };
    const apply = () => {
      if (failed || ++readCount !== 2) return;
      try {
        if (!record) throw new Error("Purchase transaction was not found.");
        const before = lineContributions(record);
        const balanceByCode = new Map(allBalances.map(item => [item.genericCode, item]));
        const updates = [];
        before.forEach((quantity, code) => {
          const current = balanceByCode.get(code) || { genericCode: code, availableQuantity: 0, purchaseContributions: {} };
          const nextAvailable = Number(current.availableQuantity || 0) - quantity;
          if (nextAvailable < -0.000001) {
            throw new Error("Cannot delete this purchase. Barcode Management has already consumed units from Generic Code " + code + ".");
          }
          const contributions = { ...(current.purchaseContributions || {}) };
          delete contributions[record.id];
          updates.push({ genericCode: code, availableQuantity: Math.max(0, nextAvailable), purchaseContributions: contributions, updatedAt: new Date().toISOString() });
        });
        updates.forEach(item => balances.put(item));
        purchases.delete(id);
      } catch (error) { fail(error); }
    };
    request.onsuccess = () => { record = request.result || null; apply(); };
    request.onerror = () => fail(request.error);
    const balanceRequest = balances.getAll();
    balanceRequest.onsuccess = () => { allBalances = balanceRequest.result || []; apply(); };
    balanceRequest.onerror = () => fail(balanceRequest.error);
    transaction.oncomplete = () => { if (!failed) resolve(record); };
    transaction.onabort = transaction.onerror = () => { if (!failed) reject(transaction.error || new Error("Purchase transaction could not be deleted.")); };
  });

  const renderTransactions = () => {
    const query = (searchInput?.value || "").toLowerCase();
    const supplier = (supplierSearch?.value || "").toLowerCase();
    const from = dateInputs[0]?.value || "", to = dateInputs[1]?.value || "";
    const rows = state.transactions.filter(tx => {
      const text = [tx.poNumber,tx.supplierName,tx.invoice].join(" ").toLowerCase();
      return (!query || text.includes(query)) && (!supplier || tx.supplierName.toLowerCase().includes(supplier)) && (!from || tx.purchaseDate >= from) && (!to || tx.purchaseDate <= to);
    });
    transactionBody.replaceChildren();
    if (!rows.length) {
      const row=document.createElement("tr"); row.className="empty-row";
      const cell=document.createElement("td"); cell.colSpan=9; cell.textContent="No purchase transactions found."; row.append(cell); transactionBody.append(row);
    }
    rows.forEach(tx => {
      const row = itemTemplate.content.firstElementChild.cloneNode(true);
      const values = {poNumber:tx.poNumber,purchaseDate:tx.purchaseDate,supplierName:tx.supplierName,supplierInvoiceNo:tx.invoice,totalItems:tx.items.length,netBillAmount:"₹ "+money(tx.net),paidAmount:"₹ "+money(tx.paid),balanceAmount:"₹ "+money(tx.balance)};
      row.querySelectorAll("[data-field]").forEach(cell => cell.textContent = values[cell.dataset.field] ?? "");
      row.querySelector('[data-action="edit"]').addEventListener("click", () => loadTransaction(tx));
      row.querySelector('[data-action="delete"]').addEventListener("click", async () => {
        if (!confirmAction("Delete purchase transaction " + tx.poNumber + "?")) return;
        try {
          await deletePurchaseTransaction(tx.id);
          state.transactions = state.transactions.filter(item => item.id !== tx.id);
          renderTransactions();
          notify("Purchase transaction deleted successfully.");
        } catch (error) { notify(error.message, "error"); }
      });
      const view = document.createElement("button"); view.type="button"; view.className="row-action-button"; view.textContent="View";
      view.addEventListener("click", () => { notify(tx.poNumber + " • " + tx.supplierName + " • " + tx.items.length + " items • Net ₹ " + money(tx.net)); });
      row.querySelector(".transaction-row-actions").prepend(view);
      transactionBody.append(row);
    });
    if (countNode) countNode.textContent = rows.length + (rows.length === 1 ? " Record" : " Records");
  };
  const loadTransaction = tx => {
    if (state.dirty && !confirmAction("Discard the unsaved changes and edit this transaction?")) return;
    resetForm(false);
    state.editingTransaction = tx.id;
    set("PO Number",tx.poNumber); set("Purchase Date",tx.purchaseDate);
    const supplierSelect = field("Supplier Name");
    if (supplierSelect && tx.supplierName && ![...supplierSelect.options].some(option => option.value === tx.supplierName)) {
      const historicalSupplier = new Option(tx.supplierName + " (Existing value)", tx.supplierName);
      historicalSupplier.dataset.supplierId = String(tx.supplierId || "");
      historicalSupplier.dataset.historical = "true";
      supplierSelect.add(historicalSupplier);
    }
    set("Supplier Name",tx.supplierName);
    if (supplierSelect?.selectedOptions?.[0] && tx.supplierId) supplierSelect.selectedOptions[0].dataset.supplierId = String(tx.supplierId);
    set("Supplier Invoice No.",tx.invoice); set("Supplier Invoice Date",tx.invoiceDate);
    set("Bill Discount",tx.discount); set("Payment Mode",tx.paymentMode); set("Paid Amount",tx.paid);
    previousPaymentMode = tx.paymentMode || "";
    state.items = tx.items.map((item, index) => {
      const copy = {...item};
      if (!copy.genericCode) {
        try { copy.genericCode = buildGenericCode(copy.product, copy.category, tx.poNumber, index + 1); } catch (_) {}
      }
      return copy;
    });
    state.nextLineSequence = Math.max(1, ...state.items.map((item, index) => (genericLineNumber(item.genericCode) || index + 1) + 1));
    state.dirty=false;
    renderItems(); renderTotals();
    root.querySelector("#purchase-entry-tab").checked=true;
    showTab("entry");
    notify("Transaction loaded. Save changes to update the stored Purchase Entry.");
  };
  const showTab = tab => {
    root.querySelector("#purchase-entry-tab").checked = tab === "entry";
    root.querySelector("#purchase-transaction-tab").checked = tab === "transaction";
  };

  addItemButton.addEventListener("click", () => {
    const item = getLine();
    if (!item.product) { field("Product")?.focus(); notify("Select or enter a Product.","error"); return; }
    if (!(item.quantity > 0)) { field("Quantity")?.focus(); notify("Quantity must be greater than zero.","error"); return; }
    if (!item.unit) { field("Unit")?.focus(); notify("Unit is required.","error"); return; }
    if (!(item.rate >= 0)) { field("Purchase Rate")?.focus(); notify("Enter a valid Purchase Rate.","error"); return; }
    const lineNumber = state.editingItem === null
      ? state.nextLineSequence
      : (genericLineNumber(state.items[state.editingItem]?.genericCode) || state.editingItem + 1);
    try {
      item.genericCode = buildGenericCode(item.product, item.category, val("PO Number"), lineNumber);
    } catch (error) {
      notify(error.message, "error");
      return;
    }
    if (state.editingItem === null) {
      state.items.push(item);
      state.nextLineSequence = Math.max(state.nextLineSequence, lineNumber + 1);
    } else {
      state.items[state.editingItem] = item;
    }
    state.editingItem=null; addItemButton.textContent="＋ Add Item"; clearLine(); set("Item Amount",""); state.dirty=true;
    renderItems(); renderTotals();
  });
  ["Quantity","Purchase Rate"].forEach(name => field(name)?.addEventListener("input", updateLineAmount));

  ["Product","Category"].forEach(name => field(name)?.addEventListener("change", () => {
    const select = field(name);
    if (select) select.querySelectorAll('option[data-historical="true"]').forEach(option => { if (option.value !== select.value) option.remove(); });
    state.dirty = true;
    updateGenericCodePreview();
  }));

  field("Payment Mode")?.addEventListener("change", () => {
    const paidField = field("Paid Amount");
    const paymentMode = val("Payment Mode");
    const nonCreditModes = ["Cash", "UPI", "Bank Transfer"];
    if (paymentMode === "Credit") {
      set("Paid Amount", "0.00");
      if (paidField) paidField.disabled = true;
    } else {
      if (paidField) paidField.disabled = false;
      // Switching between non-credit methods must not replace an amount
      // that was already auto-filled or manually edited.
      // Entering a non-credit method from blank/Credit starts with the
      // current outstanding balance.
      if (nonCreditModes.includes(paymentMode) &&
          (!previousPaymentMode || previousPaymentMode === "Credit")) {
        const currentBalance = Math.max(0, totals().balance);
        set("Paid Amount", money(currentBalance));
      }
    }
    previousPaymentMode = paymentMode;
    state.dirty = true;
    renderTotals();
  });
  ["Bill Discount","Paid Amount"].forEach(name => field(name)?.addEventListener("input", () => { state.dirty=true; renderTotals(); }));
  root.querySelectorAll(".purchase-tab-control input").forEach(input => input.addEventListener("change", () => {
    if (input.id === "purchase-transaction-tab") renderTransactions();
  }));
  root.querySelector(".transaction-filter-button")?.addEventListener("click", renderTransactions);
  root.querySelector(".transaction-reset-button")?.addEventListener("click", () => {
    if (searchInput) searchInput.value="";
    if (supplierSearch) supplierSearch.value="";
    dateInputs.forEach(input => input.value="");
    renderTransactions();
  });
  [searchInput,supplierSearch,...dateInputs].filter(Boolean).forEach(input => input.addEventListener("input", renderTransactions));

  saveButton.addEventListener("click", async () => {
    if (!validateHeader()) return;
    if (!confirmAction(state.editingTransaction ? "Save changes to this purchase transaction?" : "Save this purchase entry?")) return;
    const isNew = !state.editingTransaction;
    const t = totals();
    const tx = {
      id: state.editingTransaction || "purchase-" + createLineId(),
      poNumber: val("PO Number") || "PO-" + String(state.sequence).padStart(5,"0"),
      purchaseDate: val("Purchase Date"), supplierName: val("Supplier Name"),
      supplierId: field("Supplier Name")?.selectedOptions?.[0]?.dataset?.supplierId || "",
      invoice: val("Supplier Invoice No."), invoiceDate: val("Supplier Invoice Date"),
      discount: number(val("Bill Discount")), paymentMode: val("Payment Mode"),
      items: state.items.map(item => ({...item, lineId: item.lineId || createLineId()})),
      net:t.net, paid:t.paid, balance:t.balance,
      updatedAt: new Date().toISOString()
    };
    saveButton.disabled = true;
    try {
      await persistPurchaseTransaction(tx);
      const index = state.transactions.findIndex(item => item.id === tx.id);
      if (index >= 0) state.transactions[index] = tx; else state.transactions.unshift(tx);
      if (isNew) {
        resetForm(true);
        await allocatePurchaseOrderNumber();
      } else {
        const po=field("PO Number"); if(po) po.value=tx.poNumber;
        state.dirty=false; state.editingTransaction=null;
      }
      renderTransactions();
      notify("Purchase entry saved successfully and stored on this device.");
    } catch (error) {
      notify("Purchase entry was not saved: " + error.message, "error");
    } finally { saveButton.disabled = false; }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && state.dirty && confirmAction("Discard unsaved Purchase Entry changes?")) resetForm();
  });
  window.addEventListener("beforeunload", event => {
    if (!state.dirty) return;
    event.preventDefault(); event.returnValue="";
  });
  setHeaderDefaults();
  updateGenericCodePreview();
  openPurchaseDatabase().then(async () => {
    await loadActiveSuppliers();
    const backfill = await backfillPurchaseSupplierIds();
    if (backfill?.unmatched) notify("Supplier ID backfill completed: " + backfill.matched + " matched; " + backfill.unmatched + " Purchase record(s) need Supplier Master review. No uncertain matches were changed.", "error");
    else if (backfill?.matched) notify("Supplier IDs added to " + backfill.matched + " existing Purchase record(s).");
    await Promise.all([allocatePurchaseOrderNumber(), loadPurchaseTransactions()]);
  }).catch(error => notify("Purchase Entry database unavailable: " + error.message, "error"));
  loadProductMasterDropdowns();
  field("Purchase Date")?.setAttribute("readonly", "readonly");
  field("Purchase Date")?.setAttribute("aria-readonly", "true");
  ["Supplier Name","Supplier Invoice No.","Supplier Invoice Date"].forEach(name => field(name)?.setAttribute("required", "required"));
  field("Supplier Invoice No.")?.addEventListener("input", () => { state.dirty = true; });
  field("Supplier Invoice Date")?.addEventListener("change", () => { state.dirty = true; });
  field("Supplier Name")?.addEventListener("change", () => { state.dirty = true; });
  renderItems(); renderTotals();
})();