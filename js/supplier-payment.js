(() => {
  "use strict";
  const diagnostic = (stage, details = {}) => console.info("[FAB-25 Supplier Payment Diagnostic]", { stage, time: new Date().toISOString(), ...details });
  diagnostic("script-start");
  if (typeof window.__FABTEX_SUPPLIER_PAYMENT_CLEANUP === "function") {
    diagnostic("previous-instance-cleanup-found");
    window.__FABTEX_SUPPLIER_PAYMENT_CLEANUP();
  } else {
    diagnostic("previous-instance-cleanup-not-found");
  }
  const root = document.querySelector(".supplier-payment-content");
  if (!root) { diagnostic("root-not-found"); return; }
  if (root.dataset.supplierPaymentReady === "true") { diagnostic("initialization-skipped-ready-guard"); return; }
  diagnostic("root-found", { connected: root.isConnected });
  root.dataset.supplierPaymentReady = "true";

  const form = root.querySelector(".sp-form");
  const fields = [...form.querySelectorAll("label")];
  const input = label => fields.find(node => node.textContent.trim().startsWith(label))?.querySelector("input,select,textarea");
  const paymentNo = input("Payment No");
  const paymentDate = input("Payment Date");
  const supplierSelect = input("Supplier");
  const amountInput = input("Payment Amount");
  const modeSelect = input("Payment Mode");
  const entryTypeField = root.querySelector("#sp-entry-type-field");
  const entryTypeSelect = root.querySelector("#sp-entry-type");
  const referenceInput = input("Reference No");
  const remarksInput = input("Remarks");
  const saveButton = form.querySelector(".sp-button-primary");
  const clearButton = form.querySelector(".sp-button-secondary");
  const filterLabels = [...root.querySelectorAll(".sp-filter-grid label")];
  const filterInput = label => filterLabels.find(node => node.textContent.trim().startsWith(label))?.querySelector("input,select");
  const paymentNumberFilter = filterInput("Payment Number");
  const supplierFilter = filterInput("Supplier");
  const modeFilter = filterInput("Payment Mode");
  const fromFilter = filterInput("From Date");
  const toFilter = filterInput("To Date");
  const tbody = root.querySelector(".sp-table tbody");
  const entryTab = root.querySelector("#sp-tab-entry");
  const transactionsTab = root.querySelector("#sp-tab-transactions");
  const entryPanel = root.querySelector("#sp-entry-panel");
  const transactionsPanel = root.querySelector("#sp-transactions-panel");
  const balanceOpening=root.querySelector("#sp-balance-opening");
  const balancePurchase=root.querySelector("#sp-balance-purchase");
  const balancePayment=root.querySelector("#sp-balance-payment");
  const balanceClosing=root.querySelector("#sp-balance-closing");
  const balanceOpeningType=root.querySelector("#sp-balance-opening-type");
  const balanceClosingType=root.querySelector("#sp-balance-closing-type");
  const stageNote = root.querySelector(".sp-stage-note");
  let db = null;
  let records = [];
  let suppliers = [];
  let editingId = null;
  let busy = false;
  let disposed = false;
  const lifecycle = new AbortController();
  const lifecycleOptions = { signal: lifecycle.signal };
  const isActive = () => !disposed && !lifecycle.signal.aborted && root.isConnected;

  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Database request failed."));
  });
  const transactionDone = tx => new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error || new Error("Database transaction failed."));
  });
  let notificationTimer = null;
  let notificationHost = null;
  const cleanup = () => {
    diagnostic("cleanup-executed", { rootConnected: root.isConnected });
    disposed = true;
    lifecycle.abort();
    // Reset only this instance's readiness guard so a recreated module root can initialize.
    if (root.dataset.supplierPaymentReady === "true") delete root.dataset.supplierPaymentReady;
    if (notificationTimer) clearTimeout(notificationTimer);
    notificationTimer = null;
    notificationHost?.remove();
    notificationHost = null;
    if (window.__FABTEX_SUPPLIER_PAYMENT_CLEANUP === cleanup) delete window.__FABTEX_SUPPLIER_PAYMENT_CLEANUP;
  };
  window.__FABTEX_SUPPLIER_PAYMENT_CLEANUP = cleanup;
  const notify = (message, error = false) => {
    if (disposed || !root.isConnected) return;
    if (!notificationHost?.isConnected) {
      const topbar = root.closest(".main-area")?.querySelector(".topbar") || document.querySelector(".topbar");
      if (topbar) {
        notificationHost = document.createElement("div");
        notificationHost.className = "supplier-payment-notifications";
        notificationHost.setAttribute("aria-live", "polite");
        notificationHost.setAttribute("aria-atomic", "true");
        notificationHost.hidden = true;
        const breadcrumb = topbar.querySelector(".breadcrumb");
        if (breadcrumb) breadcrumb.after(notificationHost);
        else topbar.prepend(notificationHost);
      }
    }
    if (!notificationHost) return;
    let node = notificationHost.querySelector(".sp-feedback");
    if (!node) {
      node = document.createElement("p");
      node.className = "sp-feedback";
      node.setAttribute("role", "status");
      notificationHost.append(node);
    }
    if (notificationTimer) clearTimeout(notificationTimer);
    node.textContent = message;
    node.classList.toggle("is-error", error);
    node.classList.toggle("is-info", !error && /^(info|information)\s*:/i.test(String(message)));
    notificationHost.hidden = false;
    notificationTimer = setTimeout(() => {
      if (!disposed && notificationHost?.isConnected) notificationHost.hidden = true;
      notificationTimer = null;
    }, 5000);
  };
  const today = () => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  };
  const money = value => Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const setBusy = value => {
    busy = value;
    saveButton.disabled = value;
    saveButton.textContent = value ? "Saving..." : (editingId ? "Update Payment" : "Save Payment");
  };
  const activeSupplier = supplier => String(supplier.status || "active").toLowerCase() === "active";

  async function openDatabase() {
    diagnostic("database-open-start");
    if (!window.FABTEXDB?.open) { diagnostic("database-service-unavailable"); throw new Error("Shared FABTEX database service is unavailable."); }
    db = await window.FABTEXDB.open();
    diagnostic("database-open-complete", { dbName: db.name, dbVersion: db.version, suppliersStorePresent: db.objectStoreNames.contains("suppliers"), paymentsStorePresent: db.objectStoreNames.contains("supplier_payments") });
    if (!db.objectStoreNames.contains("supplier_payments")) throw new Error("Supplier Payment database store is unavailable. Close other FABTEX tabs and reload.");
    const tx = db.transaction(["suppliers", "supplier_payments"], "readonly");
    const completed = transactionDone(tx);
    const supplierRequest = tx.objectStore("suppliers").getAll();
    const paymentRequest = tx.objectStore("supplier_payments").getAll();
    const values = await Promise.all([requestResult(supplierRequest), requestResult(paymentRequest)]);
    await completed;
    diagnostic("database-read-complete", { rawSupplierCount: values[0].length, paymentRecordCount: values[1].length, activeSupplierCount: values[0].filter(activeSupplier).length, inactiveOrFilteredSupplierCount: values[0].filter(supplier => !activeSupplier(supplier)).length, instanceActive: isActive() });
    if (!isActive()) { diagnostic("database-result-discarded-inactive-instance"); return; }
    suppliers = values[0].filter(activeSupplier).sort((a, b) => String(a.supplierName || "").localeCompare(String(b.supplierName || "")));
    records = values[1].sort((a, b) => String(b.paymentDate || "").localeCompare(String(a.paymentDate || "")) || String(b.paymentNo || "").localeCompare(String(a.paymentNo || "")));
    supplierSelect.replaceChildren(new Option("Select supplier", ""));
    suppliers.forEach(supplier => {
      supplierSelect.add(new Option(supplier.supplierName, supplier.supplierId));
    });
    if (supplierFilter) {
      supplierFilter.replaceChildren(new Option("All suppliers", ""));
      suppliers.forEach(supplier => {
        supplierFilter.add(new Option(supplier.supplierName, supplier.supplierId));
      });
    }
    diagnostic("supplier-dropdown-populated", { supplierCount: suppliers.length, optionCount: supplierSelect.options.length, rootConnected: root.isConnected });
    await allocateNextPaymentNumber();
    renderTransactions();
    await renderPaymentBalanceSummary();
  }

  async function allocateNextPaymentNumber() {
    const tx = db.transaction("app_metadata", "readonly");
    const completed = transactionDone(tx);
    const row = await requestResult(tx.objectStore("app_metadata").get("nextSupplierPaymentNumber"));
    await completed;
    if (!isActive()) return;
    paymentNo.value = "SP" + String(Math.max(1, Number(row?.value) || 1)).padStart(4, "0");
  }

  function resetEntry() {
    form.reset();
    editingId = null;
    paymentDate.value = today();
    saveButton.textContent = "Save Payment";
    entryTypeField.hidden = true;
    entryTypeSelect.disabled = true;
    entryTypeSelect.value = "payment";
    allocateNextPaymentNumber().catch(error => notify(error.message, true));
    renderPaymentBalanceSummary().catch(error=>notify("Unable to refresh supplier balances: "+error.message,true));
  }

  async function persistPayment(record) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(["supplier_payments", "app_metadata"], "readwrite");
      const store = tx.objectStore("supplier_payments");
      const metadata = tx.objectStore("app_metadata");
      let failure = null;
      if (editingId) {
        const get = store.get(editingId);
        get.onsuccess = () => {
          const old = get.result;
          if (!old || old.status === "Cancelled") {
            failure = new Error("This payment is no longer available for editing.");
            try { tx.abort(); } catch (_) {}
            return;
          }
          store.put({ ...old, ...record, id: editingId, paymentNo: old.paymentNo, entryType: record.entryType || old.entryType || "payment", updatedAt: new Date().toISOString() });
        };
        get.onerror = () => { failure = get.error; try { tx.abort(); } catch (_) {} };
      } else {
        const counterRequest = metadata.get("nextSupplierPaymentNumber");
        counterRequest.onsuccess = () => {
          const next = Math.max(1, Number(counterRequest.result?.value) || 1);
          const expected = "SP" + String(next).padStart(4, "0");
          if (record.paymentNo !== expected) {
            failure = new Error("Payment number changed in another session. Reload the screen and try again.");
            try { tx.abort(); } catch (_) {}
            return;
          }
          store.add({ ...record, id: "supplier-payment-" + expected, paymentNo: expected, entryType: "payment", status: "Active", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
          metadata.put({ key: "nextSupplierPaymentNumber", value: next + 1 });
        };
        counterRequest.onerror = () => { failure = counterRequest.error; try { tx.abort(); } catch (_) {} };
      }
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(failure || tx.error || new Error("Payment could not be saved."));
    });
  }

  async function cancelPayment(record) {
    const tx = db.transaction("supplier_payments", "readwrite");
    const completed = transactionDone(tx);
    const store = tx.objectStore("supplier_payments");
    const current = await requestResult(store.get(record.id));
    if (!current || current.status === "Cancelled") {
      try { tx.abort(); } catch (_) {}
      try { await completed; } catch (_) {}
      throw new Error("Payment is already cancelled or unavailable.");
    }
    store.put({ ...current, status: "Cancelled", cancelledAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    await completed;
  }

  function renderTransactions() {
    if (!tbody) return;
    const number = (paymentNumberFilter?.value || "").trim().toLowerCase();
    const supplierId = supplierFilter?.value || "";
    const mode = modeFilter?.value || "";
    const from = fromFilter?.value || "";
    const to = toFilter?.value || "";
    const rows = records.filter(row =>
      (!number || String(row.paymentNo || "").toLowerCase().includes(number)) &&
      (!supplierId || String(row.supplierId || "") === supplierId) &&
      (!mode || row.paymentMode === mode) &&
      (!from || row.paymentDate >= from) && (!to || row.paymentDate <= to)
    );
    tbody.replaceChildren();
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.className = "sp-empty";
      td.textContent = "No payment transactions to display.";
      tr.append(td);
      tbody.append(tr);
      return;
    }
    rows.forEach(row => {
      const tr = document.createElement("tr");
      [row.paymentNo, row.paymentDate, row.supplierName, "₹ " + money(row.paymentAmount), row.paymentMode, row.referenceNo || "—", row.status || "Active"].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      });
      const actions = document.createElement("td");
      const view = document.createElement("button");
      view.type = "button"; view.className = "sp-row-action"; view.textContent = "View";
      view.addEventListener("click", () => {
        notify(row.paymentNo + " • " + row.supplierName + " • ₹ " + money(row.paymentAmount) + " • " + row.paymentMode + (row.remarks ? " • " + row.remarks : ""));
      }, lifecycleOptions);
      actions.append(view);
      if (row.status !== "Cancelled") {
        const edit = document.createElement("button");
        edit.type = "button"; edit.className = "sp-row-action"; edit.textContent = "Edit";
        edit.addEventListener("click", () => loadForEdit(row), lifecycleOptions);
        const cancel = document.createElement("button");
        cancel.type = "button"; cancel.className = "sp-row-action"; cancel.textContent = "Cancel";
        cancel.addEventListener("click", async () => {
          if (!window.confirm("Cancel supplier payment " + row.paymentNo + "?")) return;
          try {
            await cancelPayment(row);
            await reloadRecords();
            notify("Payment " + row.paymentNo + " cancelled.");
          } catch (error) { if (isActive()) notify(error.message, true); }
        }, lifecycleOptions);
        actions.append(edit, cancel);
      }
      tr.append(actions);
      tbody.append(tr);
    });
  }

  function loadForEdit(row) {
    if (!window.confirm("Load " + row.paymentNo + " for editing?")) return;
    editingId = row.id;
    paymentNo.value = row.paymentNo;
    paymentDate.value = row.paymentDate || "";
    supplierSelect.value = row.supplierId || "";
    amountInput.value = String(row.paymentAmount ?? "");
    modeSelect.value = row.paymentMode || "";
    referenceInput.value = row.referenceNo || "";
    remarksInput.value = row.remarks || "";
    entryTypeSelect.value = row.entryType === "opening_balance" ? "opening_balance" : "payment";
    entryTypeField.hidden = false;
    entryTypeSelect.disabled = false;
    activatePaymentTab(entryTab);
    saveButton.textContent = "Update Payment";
    notify("Payment loaded. Save changes to update this record.");
    paymentDate.focus();
    renderPaymentBalanceSummary().catch(error=>notify("Unable to refresh supplier balances: "+error.message,true));
  }

  async function reloadRecords() {
    const tx = db.transaction("supplier_payments", "readonly");
    const completed = transactionDone(tx);
    records = await requestResult(tx.objectStore("supplier_payments").getAll());
    await completed;
    if (!isActive()) return;
    records.sort((a, b) => String(b.paymentDate || "").localeCompare(String(a.paymentDate || "")) || String(b.paymentNo || "").localeCompare(String(a.paymentNo || "")));
    renderTransactions();
    await renderPaymentBalanceSummary();
  }

  async function getSupplierLedger(supplierId) {
    const tx = db.transaction(["purchase_transactions", "supplier_payments"], "readonly");
    const completed = transactionDone(tx);
    const purchaseRequest = tx.objectStore("purchase_transactions").getAll();
    const paymentRequest = tx.objectStore("supplier_payments").getAll();
    const [purchases, payments] = await Promise.all([requestResult(purchaseRequest), requestResult(paymentRequest)]);
    await completed;
    if (!isActive()) return [];
    const entries = [];
    purchases.filter(row => String(row.supplierId || "") === String(supplierId)).forEach(row => {
      entries.push({ date: row.purchaseDate || "", reference: row.poNumber || "", type: "Purchase", debit: Number(row.net) || 0, credit: 0 });
      const paid = Number(row.paid) || 0;
      if (paid > 0) entries.push({ date: row.purchaseDate || "", reference: row.poNumber || "", type: "Existing Purchase Paid", debit: 0, credit: paid });
    });
    payments.filter(row => String(row.supplierId || "") === String(supplierId) && row.status !== "Cancelled").forEach(row => {
      if (row.entryType === "opening_balance") entries.push({ date: row.paymentDate || "", reference: row.paymentNo, type: "Opening Balance", debit: Number(row.paymentAmount) || 0, credit: 0 });
      else entries.push({ date: row.paymentDate || "", reference: row.paymentNo, type: "Supplier Payment", debit: 0, credit: Number(row.paymentAmount) || 0 });
    });
    entries.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.reference).localeCompare(String(b.reference)));
    let balance = 0;
    return entries.map(entry => ({ ...entry, balance: (balance += entry.debit - entry.credit) }));
  }

  async function renderPaymentBalanceSummary(){
    const id=supplierSelect.value;
    if(!id){[balanceOpening,balancePurchase,balancePayment,balanceClosing].forEach(n=>n.textContent="—");balanceOpeningType.textContent="Select supplier";balanceClosingType.textContent="Select supplier";balanceClosing.classList.remove("is-payable","is-receivable");return;}
    const entries=await getSupplierLedger(id);
    if (!isActive() || supplierSelect.value !== id) return;
    const opening=entries.filter(e=>e.type==="Opening Balance").reduce((n,e)=>n+e.debit,0);
    const purchase=entries.filter(e=>e.type==="Purchase").reduce((n,e)=>n+e.debit,0);
    const payment=entries.filter(e=>e.type==="Supplier Payment"||e.type==="Existing Purchase Paid").reduce((n,e)=>n+e.credit,0);
    const closing=entries.reduce((n,e)=>n+e.debit-e.credit,0);
    const type=v=>Math.abs(v)<.005?"Settled":v>0?"Payable":"Receivable";
    balanceOpening.textContent="₹ "+money(Math.abs(opening));balanceOpeningType.textContent=type(opening);
    balancePurchase.textContent="₹ "+money(purchase);balancePayment.textContent="₹ "+money(payment);
    balanceClosing.textContent="₹ "+money(Math.abs(closing));balanceClosingType.textContent=type(closing);
    balanceClosing.classList.toggle("is-payable",closing>.005);balanceClosing.classList.toggle("is-receivable",closing<-.005);
  }

  const entryTabLabel = root.querySelector("#sp-tab-entry-label");
  const transactionsTabLabel = root.querySelector("#sp-tab-transactions-label");
  function activatePaymentTab(tab) {
    const showTransactions = tab === transactionsTab;
    entryTab.checked = !showTransactions;
    transactionsTab.checked = showTransactions;
    entryTabLabel.setAttribute("aria-selected", String(!showTransactions));
    transactionsTabLabel.setAttribute("aria-selected", String(showTransactions));
    entryTabLabel.tabIndex = showTransactions ? -1 : 0;
    transactionsTabLabel.tabIndex = showTransactions ? 0 : -1;
    entryPanel.hidden = showTransactions;
    transactionsPanel.hidden = !showTransactions;
  }
  entryTab?.addEventListener("change", () => {
    if (entryTab.checked) activatePaymentTab(entryTab);
  }, lifecycleOptions);
  transactionsTab?.addEventListener("change", () => {
    if (transactionsTab.checked) {
      activatePaymentTab(transactionsTab);
      renderTransactions();
    }
  }, lifecycleOptions);
  [entryTabLabel, transactionsTabLabel].forEach((tab, index, tabs) => {
    tab.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = tabs[event.key === "ArrowRight" ? (index + 1) % tabs.length : (index + tabs.length - 1) % tabs.length];
      (next === entryTabLabel ? entryTab : transactionsTab).checked = true;
      activatePaymentTab(next === entryTabLabel ? entryTab : transactionsTab);
      next.focus();
    }, lifecycleOptions);
  });

  form.addEventListener("submit", event => event.preventDefault(), lifecycleOptions);
  saveButton.addEventListener("click", async () => {
    if (busy) return;
    const supplier = suppliers.find(row => row.supplierId === supplierSelect.value);
    const amount = Number(amountInput.value);
    if (!paymentDate.value) { notify("Payment Date is required.", true); paymentDate.focus(); return; }
    if (!supplier) { notify("Select an active Supplier.", true); supplierSelect.focus(); return; }
    if (!Number.isFinite(amount) || amount <= 0) { notify("Payment Amount must be greater than zero.", true); amountInput.focus(); return; }
    if (!modeSelect.value) { notify("Select a Payment Mode.", true); modeSelect.focus(); return; }
    if (!window.confirm(editingId ? "Save changes to this supplier payment?" : "Save this supplier payment?")) return;
    setBusy(true);
    try {
      const wasEditing = Boolean(editingId);
      const record = {
        paymentNo: paymentNo.value,
        paymentDate: paymentDate.value,
        supplierId: supplier.supplierId,
        supplierName: supplier.supplierName,
        paymentAmount: amount,
        entryType: wasEditing ? (entryTypeSelect.value === "opening_balance" ? "opening_balance" : "payment") : "payment",
        paymentMode: modeSelect.value,
        referenceNo: referenceInput.value.trim(),
        remarks: remarksInput.value.trim()
      };
      await persistPayment(record);
      if (!isActive()) return;
      await reloadRecords();
      if (!isActive()) return;
      resetEntry();
      notify(wasEditing ? "Supplier payment updated successfully." : "Supplier payment saved successfully.");
    } catch (error) {
      if (isActive()) notify("Supplier payment was not saved: " + error.message, true);
    } finally { if (isActive()) setBusy(false); }
  }, lifecycleOptions);
  clearButton.addEventListener("click", event => { event.preventDefault(); resetEntry(); }, lifecycleOptions);
  [paymentNumberFilter, fromFilter, toFilter].filter(Boolean).forEach(node => node.addEventListener("input", renderTransactions, lifecycleOptions));
  [supplierFilter, modeFilter].filter(Boolean).forEach(node => node.addEventListener("change", renderTransactions, lifecycleOptions));
  supplierSelect.addEventListener("change",()=>renderPaymentBalanceSummary().catch(error=>{if(isActive())notify(error.message,true);}), lifecycleOptions);
  form.addEventListener("keydown", event => { if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") event.preventDefault(); }, lifecycleOptions);

  diagnostic("event-listeners-bound", { rootConnected: root.isConnected, supplierSelectFound: Boolean(supplierSelect), formFound: Boolean(form) });
  paymentDate.value = today();
  openDatabase().then(() => {
    if (!isActive()) return;
    diagnostic("initialization-complete", { supplierCount: suppliers.length, dropdownOptionCount: supplierSelect.options.length });
    stageNote.textContent = "Supplier Payment records are stored locally on this device. Offline use is supported.";
    notify("Supplier Payment is ready.");
  }).catch(error => {
    if (!isActive()) return;
    diagnostic("initialization-failed", { errorName: error?.name || "Error", errorMessage: error?.message || String(error) });
    stageNote.textContent = "Supplier Payment could not connect to the local database.";
    notify(error.message, true);
  });

})();