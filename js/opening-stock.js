(() => {
  "use strict";

  const root = document.querySelector(".opening-stock-content");
  if (!root || root.dataset.openingStockJsReady === "true") return;
  root.dataset.openingStockJsReady = "true";

  const byId = id => root.querySelector("#" + id);
  const productField = byId("opening-stock-product");
  const categoryField = byId("opening-stock-category");
  const codeField = byId("opening-stock-generic-code");
  const quantityField = byId("opening-stock-quantity");
  const unitField = byId("opening-stock-unit");
  const rateField = byId("opening-stock-rate");
  const amountField = byId("opening-stock-amount");
  const numberField = byId("opening-stock-number");
  const dateField = byId("opening-stock-date");
  const remarksField = byId("opening-stock-remarks");
  const addButton = root.querySelector(".opening-stock-small-primary");
  const clearButton = root.querySelector(".opening-stock-clear-button");
  const cancelButton = root.querySelector(".opening-stock-cancel-button");
  const saveButton = root.querySelector(".opening-stock-save-button");
  const itemBody = root.querySelector(".opening-stock-table-scroll tbody");
  const summaryValues = root.querySelectorAll(".opening-stock-metric strong");
  const transactionsPanel = root.querySelector(".opening-stock-transactions-placeholder");
  const state = { items: [], editingIndex: null, editingTransactionId: null, nextLineSequence: 1, db: null, saving: false };

  const number = value => { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : 0; };
  const money = value => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number(value));
  const valueOf = field => String(field?.value ?? "").trim();
  const notify = (message, type = "info") => {
    let node = root.querySelector(".opening-stock-notice");
    if (!node) { node = document.createElement("p"); node.className = "opening-stock-notice"; node.setAttribute("role", "status"); root.prepend(node); }
    node.textContent = message; node.dataset.type = type;
  };
  const initials = value => String(value || "").normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
  const documentNo = sequence => "OP#" + String(sequence).padStart(4, "0");
  const buildGenericCode = (product, category, openingNo, lineNumber) => {
    const productCode = initials(product), categoryCode = initials(category);
    const digits = String(openingNo || "").replace(/\D/g, "");
    if (productCode.length !== 2) throw new Error("Product name must contain at least two English letters to create Generic Code.");
    if (categoryCode.length !== 2) throw new Error("Category name must contain at least two English letters to create Generic Code.");
    if (digits.length < 3) throw new Error("Opening Stock No. is not available for Generic Code generation.");
    return "O" + productCode + categoryCode + digits.slice(-3) + "-" + String(lineNumber).padStart(3, "0");
  };
  const updateAmount = () => { amountField.value = money(number(quantityField.value) * number(rateField.value)); };
  const lineNumberFor = () => {
    if (state.editingIndex !== null) {
      const match = String(state.items[state.editingIndex]?.genericCode || "").match(/-(\d+)$/);
      if (match) return Number(match[1]);
    }
    return state.nextLineSequence;
  };
  const updateCodePreview = () => {
    try {
      const product = valueOf(productField), category = valueOf(categoryField);
      const sequence = Number(numberField.dataset.previewSequence || 0);
      codeField.value = product && category && sequence
        ? buildGenericCode(product, category, documentNo(sequence), lineNumberFor()) : "";
    } catch (_) { codeField.value = ""; }
  };
  const clearLine = () => {
    [productField, categoryField, codeField, quantityField, unitField, rateField, amountField].forEach(field => { if (field) field.value = ""; });
    state.editingIndex = null; addButton.textContent = "＋ Add Item"; updateCodePreview();
  };
  const totals = () => ({
    quantity: state.items.reduce((sum, item) => sum + item.quantity, 0),
    amount: state.items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
  });
  const render = () => {
    itemBody.replaceChildren();
    if (!state.items.length) {
      const row = document.createElement("tr"); row.className = "opening-stock-empty-row";
      const cell = document.createElement("td"); cell.colSpan = 9; cell.textContent = "No items added. Enter an opening stock line and use Add Item.";
      row.appendChild(cell); itemBody.appendChild(row);
    } else {
      state.items.forEach((item, index) => {
        const row = document.createElement("tr");
        [index + 1, item.product, item.category, item.genericCode, item.quantity, item.unit, money(item.rate), money(item.quantity * item.rate)].forEach(value => {
          const cell = document.createElement("td"); cell.textContent = String(value); row.appendChild(cell);
        });
        const actions = document.createElement("td");
        const edit = document.createElement("button"); edit.type = "button"; edit.className = "row-action-button"; edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          state.editingIndex = index; productField.value = item.product; categoryField.value = item.category;
          codeField.value = item.genericCode; quantityField.value = String(item.quantity); unitField.value = item.unit;
          rateField.value = String(item.rate); updateAmount(); addButton.textContent = "Update Item"; productField.focus();
        });
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "row-action-button delete-row-action"; remove.textContent = "Delete";
        remove.addEventListener("click", () => {
          if (!window.confirm("Delete this opening stock item?")) return;
          state.items.splice(index, 1); state.items.forEach((line, i) => { line.lineNumber = i + 1; });
          state.nextLineSequence = state.items.length + 1; render(); updateCodePreview();
        });
        actions.append(edit, document.createTextNode(" "), remove); row.appendChild(actions); itemBody.appendChild(row);
      });
    }
    const summary = totals();
    if (summaryValues[0]) summaryValues[0].textContent = String(state.items.length);
    if (summaryValues[1]) summaryValues[1].textContent = summary.quantity.toFixed(3);
    if (summaryValues[2]) summaryValues[2].textContent = "₹ " + money(summary.amount);
  };
  const loadMasterOptions = async (storeName, select, placeholder) => {
    const tx = state.db.transaction(storeName, "readonly"), request = tx.objectStore(storeName).getAll();
    const records = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("Unable to read " + storeName + "."));
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to read " + storeName + "."));
    });
    select.replaceChildren(new Option(placeholder, ""));
    records.filter(record => record.status === "Active" && String(record.name || "").trim())
      .sort((a, b) => String(a.name).localeCompare(String(b.name))).forEach(record => select.add(new Option(record.name, record.name)));
    select.disabled = false;
  };
  const readNextSequence = async () => {
    const tx = state.db.transaction("app_metadata", "readonly"), req = tx.objectStore("app_metadata").get("openingStockSequence");
    const row = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("Unable to read Opening Stock numbering metadata."));
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to read Opening Stock numbering metadata."));
    });
    const sequence = Math.max(1, Number(row?.value || 0) + 1);
    numberField.dataset.previewSequence = String(sequence);
    numberField.value = documentNo(sequence);
    updateCodePreview();
  };
  const loadProductMaster = async () => {
    productField.disabled = true; categoryField.disabled = true;
    try {
      if (!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
      state.db = await window.FABTEXDB.open();
      await Promise.all([loadMasterOptions("products", productField, "Select product"), loadMasterOptions("categories", categoryField, "Select category")]);
      await readNextSequence();
      if (productField.options.length === 1 || categoryField.options.length === 1) notify("Product Master loaded. No active products or categories are available.", "error");
    } catch (error) {
      productField.replaceChildren(new Option("Product list unavailable", "")); categoryField.replaceChildren(new Option("Category list unavailable", ""));
      productField.disabled = true; categoryField.disabled = true; saveButton.disabled = true;
      notify("Unable to load Opening Stock database or Product Master: " + error.message, "error");
    }
  };
  const renderTransactions = async () => {
    if (!state.db) return;
    try {
      const tx = state.db.transaction("opening_stock_transactions", "readonly"), req = tx.objectStore("opening_stock_transactions").getAll();
      const records = await new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error || new Error("Unable to load Opening Stock transactions."));
        tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to load Opening Stock transactions."));
      });
      const old = transactionsPanel.querySelector(".opening-stock-transactions-table-wrap");
      if (old) old.remove();
      const note = transactionsPanel.querySelector("p");
      if (note) note.textContent = records.length ? "Saved Opening Stock transactions." : "No Opening Stock transactions found.";
      if (!records.length) return;
      const wrap = document.createElement("div"); wrap.className = "opening-stock-table-scroll opening-stock-transactions-table-wrap";
      const table = document.createElement("table");
      table.innerHTML = "<thead><tr><th>Opening Stock No.</th><th>Date</th><th>Total Items</th><th>Total Quantity</th><th>Total Stock Value</th><th>Remarks</th><th>Status</th><th>Action</th></tr></thead>";
      const body = document.createElement("tbody");
      records.sort((a, b) => String(b.openingStockNo).localeCompare(String(a.openingStockNo))).forEach(record => {
        const row = document.createElement("tr");
        [record.openingStockNo, record.openingStockDate, (record.items || []).length, Number(record.totalQuantity || 0).toFixed(3), "₹ " + money(record.totalStockValue), record.remarks || "", record.status || "Active"].forEach(value => {
          const cell = document.createElement("td"); cell.textContent = String(value); row.appendChild(cell);
        });
        const actions = document.createElement("td");
        const view = document.createElement("button"); view.type = "button"; view.className = "row-action-button"; view.textContent = "View";
        view.addEventListener("click", () => {
          const lines = (record.items || []).map((item, index) =>
            (index + 1) + ". " + item.product + " | " + item.category + " | " + item.genericCode +
            " | Qty: " + item.quantity + " " + item.unit + " | Rate: ₹ " + money(item.rate) +
            " | Amount: ₹ " + money(item.quantity * item.rate));
          window.alert([
            "Opening Stock: " + record.openingStockNo,
            "Date: " + record.openingStockDate,
            "Status: " + (record.status || "Active"),
            "Remarks: " + (record.remarks || "—"),
            "",
            ...lines,
            "",
            "Total Items: " + (record.items || []).length,
            "Total Quantity: " + Number(record.totalQuantity || 0).toFixed(3),
            "Total Stock Value: ₹ " + money(record.totalStockValue)
          ].join("\n"));
        });
        actions.appendChild(view);
        if ((record.status || "Active") !== "Cancelled") {
          const edit = document.createElement("button"); edit.type = "button"; edit.className = "row-action-button"; edit.textContent = "Edit";
          edit.addEventListener("click", () => {
            state.editingTransactionId = record.id;
            state.items = (record.items || []).map((item, index) => ({ ...item, lineNumber: index + 1 }));
            state.nextLineSequence = state.items.length + 1;
            numberField.value = record.openingStockNo;
            dateField.value = record.openingStockDate || "";
            remarksField.value = record.remarks || "";
            numberField.dataset.previewSequence = String(Number(String(record.openingStockNo).replace(/\D/g, "")) || 1);
            clearLine(); render();
            byId("opening-stock-entry-tab").checked = true;
            notify("Editing " + record.openingStockNo + ". Save to update this transaction.", "info");
          });
          const remove = document.createElement("button"); remove.type = "button"; remove.className = "row-action-button delete-row-action"; remove.textContent = "Delete";
          remove.addEventListener("click", async () => {
            if (!window.confirm("Cancel Opening Stock transaction " + record.openingStockNo + "? The transaction will be retained with Cancelled status.")) return;
            try {
              const writeTx = state.db.transaction("opening_stock_transactions", "readwrite");
              const store = writeTx.objectStore("opening_stock_transactions");
              const request = store.get(record.id);
              request.onsuccess = () => {
                const current = request.result;
                if (!current) { writeTx.abort(); return; }
                current.status = "Cancelled";
                current.cancelledAt = new Date().toISOString();
                current.updatedAt = current.cancelledAt;
                store.put(current);
              };
              await new Promise((resolve, reject) => {
                writeTx.oncomplete = resolve;
                writeTx.onabort = writeTx.onerror = () => reject(writeTx.error || new Error("Unable to cancel transaction."));
              });
              try {
                if (!window.FABTEXDB?.reconcileGenericCodeBalances) throw new Error("Shared stock reconciliation service is unavailable.");
                await window.FABTEXDB.reconcileGenericCodeBalances();
              } catch (error) {
                notify("Opening Stock was cancelled, but Generic Code balance refresh failed: " + error.message, "error");
                return;
              }
              notify(record.openingStockNo + " marked as Cancelled.", "success");
              await renderTransactions();
            } catch (error) { notify("Unable to cancel transaction: " + error.message, "error"); }
          });
          actions.append(document.createTextNode(" "), edit, document.createTextNode(" "), remove);
        }
        row.appendChild(actions); body.appendChild(row);
      });
      table.appendChild(body); wrap.appendChild(table); transactionsPanel.appendChild(wrap);
    } catch (error) { notify("Unable to load Opening Stock transactions: " + error.message, "error"); }
  };

  unitField.replaceChildren(new Option("Select unit", ""), new Option("Pcs", "Pcs"), new Option("Mtr", "Mtr"));
  saveButton.disabled = true;
  saveButton.title = "Loading shared FABTEX database.";
  [productField, categoryField].forEach(field => field.addEventListener("change", updateCodePreview));
  [quantityField, rateField].forEach(field => field.addEventListener("input", updateAmount));

  addButton.addEventListener("click", () => {
    const product = valueOf(productField), category = valueOf(categoryField), quantity = Number(quantityField.value);
    const unit = valueOf(unitField), rate = Number(rateField.value);
    if (!product) { productField.focus(); notify("Select a Product.", "error"); return; }
    if (!category) { categoryField.focus(); notify("Select a Category.", "error"); return; }
    if (!Number.isFinite(quantity) || quantity <= 0) { quantityField.focus(); notify("Quantity must be greater than zero.", "error"); return; }
    if (!unit) { unitField.focus(); notify("Select a Unit.", "error"); return; }
    if (!valueOf(rateField) || !Number.isFinite(rate) || rate < 0) { rateField.focus(); notify("Purchase Rate is required and must be zero or greater.", "error"); return; }
    let genericCode;
    try { genericCode = buildGenericCode(product, category, numberField.value, lineNumberFor()); }
    catch (error) { notify(error.message, "error"); return; }
    const item = { product, category, genericCode, quantity, unit, rate, lineNumber: lineNumberFor() };
    if (state.editingIndex === null) state.items.push(item); else state.items[state.editingIndex] = item;
    state.nextLineSequence = state.items.length + 1; clearLine(); render();
  });

  const clearEntry = () => {
    state.items = []; state.nextLineSequence = 1; state.editingIndex = null; state.editingTransactionId = null;
    dateField.value = ""; remarksField.value = ""; clearLine(); render();
  };
  clearButton.addEventListener("click", () => {
    if (!window.confirm("Clear all Opening Stock entry fields and items?")) return;
    clearEntry(); notify("Opening Stock entry fields cleared.");
  });
  cancelButton.addEventListener("click", () => {
    if (!window.confirm("Cancel this unsaved Opening Stock entry?")) return;
    clearEntry(); notify("Unsaved Opening Stock entry cancelled.");
  });

  const validateCrossSourceGenericCodes = async (items, editingId) => {
    const db = state.db;
    const tx = db.transaction(["purchase_transactions", "opening_stock_transactions"], "readonly");
    const purchasesRequest = tx.objectStore("purchase_transactions").getAll();
    const openingRequest = tx.objectStore("opening_stock_transactions").getAll();
    const [purchases, openingStocks] = await Promise.all([
      new Promise((resolve, reject) => { purchasesRequest.onsuccess = () => resolve(purchasesRequest.result || []); purchasesRequest.onerror = () => reject(purchasesRequest.error); }),
      new Promise((resolve, reject) => { openingRequest.onsuccess = () => resolve(openingRequest.result || []); openingRequest.onerror = () => reject(openingRequest.error); })
    ]);
    const codes = new Set();
    for (const item of items) {
      const code = String(item.genericCode || "").trim();
      if (!code || codes.has(code)) throw new Error("Duplicate Generic Code " + code + " exists in this Opening Stock entry.");
      codes.add(code);
    }
    const purchaseConflict = purchases.find(record => (record.items || []).some(item => codes.has(String(item.genericCode || "").trim())));
    if (purchaseConflict) throw new Error("A Generic Code already exists in Purchase Entry " + purchaseConflict.poNumber + ". Generic Codes must be unique across both sources.");
    const openingConflict = openingStocks.find(record => record.id !== editingId && (record.items || []).some(item => codes.has(String(item.genericCode || "").trim())));
    if (openingConflict) throw new Error("A Generic Code already exists in Opening Stock " + openingConflict.openingStockNo + ". Generic Codes must be unique across saved Opening Stock records.");
  };

  saveButton.addEventListener("click", async () => {
    if (state.saving) return;
    if (!valueOf(dateField)) { dateField.focus(); notify("Select Opening Stock Date.", "error"); return; }
    if (!state.items.length) { notify("Add at least one item before saving.", "error"); return; }
    state.saving = true; saveButton.disabled = true;
    try {
      const db = state.db;
      const previewNo = state.editingTransactionId
        ? await new Promise((resolve, reject) => {
            const readTx = db.transaction("opening_stock_transactions", "readonly");
            const req = readTx.objectStore("opening_stock_transactions").get(state.editingTransactionId);
            req.onsuccess = () => resolve(req.result?.openingStockNo || "");
            req.onerror = () => reject(req.error);
          })
        : "";
      const sequenceValue = state.editingTransactionId ? 0 : await new Promise((resolve, reject) => {
        const readTx = db.transaction("app_metadata", "readonly");
        const req = readTx.objectStore("app_metadata").get("openingStockSequence");
        req.onsuccess = () => resolve(req.result?.value || 0);
        req.onerror = () => reject(req.error);
      });
      const candidateNo = previewNo || documentNo(Math.max(1, Number(sequenceValue) + 1));
      const candidateItems = state.items.map((item, index) => ({ ...item, genericCode: buildGenericCode(item.product, item.category, candidateNo, index + 1) }));
      await validateCrossSourceGenericCodes(candidateItems, state.editingTransactionId);
      let savedNo = "";
      if (state.editingTransactionId) {
        const tx = db.transaction("opening_stock_transactions", "readwrite");
        const store = tx.objectStore("opening_stock_transactions");
        const request = store.get(state.editingTransactionId);
        let openingStockNo = "";
        request.onsuccess = () => {
          const current = request.result;
          if (!current || (current.status || "Active") === "Cancelled") { tx.abort(); return; }
          openingStockNo = current.openingStockNo;
          const items = state.items.map((item, index) => ({
            product: item.product, category: item.category,
            genericCode: buildGenericCode(item.product, item.category, openingStockNo, index + 1),
            quantity: item.quantity, unit: item.unit, rate: item.rate, lineNumber: index + 1
          }));
          current.openingStockDate = valueOf(dateField);
          current.remarks = valueOf(remarksField);
          current.items = items;
          current.totalItems = items.length;
          current.totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
          current.totalStockValue = items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
          current.updatedAt = new Date().toISOString();
          store.put(current);
        };
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve;
          tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to update transaction; it may be missing or Cancelled."));
        });
        savedNo = openingStockNo;
        state.editingTransactionId = null;
        await readNextSequence();
        notify(savedNo + " updated successfully.", "success");
      } else {
        const tx = db.transaction(["app_metadata", "opening_stock_transactions"], "readwrite");
        const metadata = tx.objectStore("app_metadata"), store = tx.objectStore("opening_stock_transactions");
        const sequenceRequest = metadata.get("openingStockSequence");
        let savedRecord = null;
        sequenceRequest.onsuccess = () => {
          const sequence = Math.max(1, Number(sequenceRequest.result?.value || 0) + 1);
          const openingStockNo = documentNo(sequence);
          const items = state.items.map((item, index) => ({
            product: item.product, category: item.category,
            genericCode: buildGenericCode(item.product, item.category, openingStockNo, index + 1),
            quantity: item.quantity, unit: item.unit, rate: item.rate, lineNumber: index + 1
          }));
          savedRecord = {
            id: "opening-stock-" + sequence + "-" + Date.now(),
            openingStockNo, openingStockDate: valueOf(dateField), remarks: valueOf(remarksField),
            items, totalItems: items.length,
            totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
            totalStockValue: items.reduce((sum, item) => sum + item.quantity * item.rate, 0),
            status: "Active", createdAt: new Date().toISOString()
          };
          metadata.put({ key: "openingStockSequence", value: sequence });
          store.add(savedRecord);
        };
        await new Promise((resolve, reject) => {
          tx.oncomplete = resolve;
          tx.onabort = tx.onerror = () => reject(tx.error || new Error("Opening Stock save transaction failed."));
          sequenceRequest.onerror = () => { try { tx.abort(); } catch (_) {} };
        });
        savedNo = savedRecord.openingStockNo;
        notify(savedNo + " saved successfully.", "success");
        await readNextSequence();
      }
      if (!window.FABTEXDB?.reconcileGenericCodeBalances) throw new Error("Shared stock reconciliation service is unavailable.");
      await window.FABTEXDB.reconcileGenericCodeBalances();
      clearEntry(); await renderTransactions();
    } catch (error) { notify("Unable to save Opening Stock or refresh Generic Code balances: " + error.message, "error"); }
    finally { state.saving = false; saveButton.disabled = !state.db; }
  });

  const tab = byId("opening-stock-transactions-tab");
  tab.addEventListener("change", () => { if (tab.checked) renderTransactions(); });
  loadProductMaster().then(() => {
    if (state.db) { saveButton.disabled = false; saveButton.removeAttribute("aria-disabled"); saveButton.title = ""; }
  });
  render();
})();