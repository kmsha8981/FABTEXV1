(() => {
  "use strict";
  const root = document.querySelector(".supplier-payment-content");
  if (!root || root.dataset.supplierPaymentReady === "true") return;
  root.dataset.supplierPaymentReady = "true";

  const form = root.querySelector(".sp-form");
  const fields = [...form.querySelectorAll("label")];
  const input = label => fields.find(node => node.textContent.trim().startsWith(label))?.querySelector("input,select,textarea");
  const paymentNo = input("Payment No");
  const paymentDate = input("Payment Date");
  const supplierSelect = input("Supplier");
  const amountInput = input("Payment Amount");
  const modeSelect = input("Payment Mode");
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
  const ledgerBody = root.querySelector(".sp-ledger-table tbody");
  const ledgerDescription = root.querySelector("#sp-ledger-description");
  const ledgerSupplier = root.querySelector("#sp-ledger-supplier");
  const ledgerFrom = root.querySelector("#sp-ledger-from");
  const ledgerTo = root.querySelector("#sp-ledger-to");
  const ledgerView = root.querySelector("#sp-ledger-view");
  const ledgerSummary = root.querySelector("#sp-ledger-summary");
  const ledgerDetails = root.querySelector("#sp-ledger-details");
  const stageNote = root.querySelector(".sp-stage-note");
  let db = null;
  let records = [];
  let suppliers = [];
  let editingId = null;
  let busy = false;

  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Database request failed."));
  });
  const transactionDone = tx => new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error || new Error("Database transaction failed."));
  });
  const notify = (message, error = false) => {
    let node = root.querySelector(".sp-feedback");
    if (!node) {
      node = document.createElement("p");
      node.className = "sp-feedback";
      node.setAttribute("role", "status");
      root.querySelector(".sp-heading").append(node);
    }
    node.textContent = message;
    node.classList.toggle("is-error", error);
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
    if (!window.FABTEXDB?.open) throw new Error("Shared FABTEX database service is unavailable.");
    db = await window.FABTEXDB.open();
    if (!db.objectStoreNames.contains("supplier_payments")) throw new Error("Supplier Payment database store is unavailable. Close other FABTEX tabs and reload.");
    const tx = db.transaction(["suppliers", "supplier_payments"], "readonly");
    const supplierRequest = tx.objectStore("suppliers").getAll();
    const paymentRequest = tx.objectStore("supplier_payments").getAll();
    const values = await Promise.all([requestResult(supplierRequest), requestResult(paymentRequest)]);
    await transactionDone(tx);
    suppliers = values[0].filter(activeSupplier).sort((a, b) => String(a.supplierName || "").localeCompare(String(b.supplierName || "")));
    records = values[1].sort((a, b) => String(b.paymentDate || "").localeCompare(String(a.paymentDate || "")) || String(b.paymentNo || "").localeCompare(String(a.paymentNo || "")));
    supplierSelect.replaceChildren(new Option("Select supplier", ""));
    suppliers.forEach(supplier => {
      supplierSelect.add(new Option(supplier.supplierName, supplier.supplierId));
      ledgerSupplier.add(new Option(supplier.supplierName, supplier.supplierId));
    });
    await allocateNextPaymentNumber();
    renderTransactions();
    await renderSupplierLedger();
  }

  async function allocateNextPaymentNumber() {
    const tx = db.transaction("app_metadata", "readonly");
    const row = await requestResult(tx.objectStore("app_metadata").get("nextSupplierPaymentNumber"));
    await transactionDone(tx);
    paymentNo.value = "SP" + String(Math.max(1, Number(row?.value) || 1)).padStart(4, "0");
  }

  function resetEntry() {
    form.reset();
    editingId = null;
    paymentDate.value = today();
    saveButton.textContent = "Save Payment";
    allocateNextPaymentNumber().catch(error => notify(error.message, true));
    renderSupplierLedger().catch(error => notify("Unable to refresh Supplier Ledger: " + error.message, true));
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
          store.put({ ...old, ...record, id: editingId, paymentNo: old.paymentNo, entryType: old.entryType || "payment", updatedAt: new Date().toISOString() });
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
    const store = tx.objectStore("supplier_payments");
    const current = await requestResult(store.get(record.id));
    if (!current || current.status === "Cancelled") {
      try { tx.abort(); } catch (_) {}
      throw new Error("Payment is already cancelled or unavailable.");
    }
    store.put({ ...current, status: "Cancelled", cancelledAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    await transactionDone(tx);
  }

  function renderTransactions() {
    if (!tbody) return;
    const number = (paymentNumberFilter?.value || "").trim().toLowerCase();
    const supplier = (supplierFilter?.value || "").trim().toLowerCase();
    const mode = modeFilter?.value || "";
    const from = fromFilter?.value || "";
    const to = toFilter?.value || "";
    const rows = records.filter(row =>
      (!number || String(row.paymentNo || "").toLowerCase().includes(number)) &&
      (!supplier || String(row.supplierName || "").toLowerCase().includes(supplier)) &&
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
      });
      actions.append(view);
      if (row.status !== "Cancelled") {
        const edit = document.createElement("button");
        edit.type = "button"; edit.className = "sp-row-action"; edit.textContent = "Edit";
        edit.addEventListener("click", () => loadForEdit(row));
        const cancel = document.createElement("button");
        cancel.type = "button"; cancel.className = "sp-row-action"; cancel.textContent = "Cancel";
        cancel.addEventListener("click", async () => {
          if (!window.confirm("Cancel supplier payment " + row.paymentNo + "?")) return;
          try {
            await cancelPayment(row);
            await reloadRecords();
            notify("Payment " + row.paymentNo + " cancelled.");
          } catch (error) { notify(error.message, true); }
        });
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
    saveButton.textContent = "Update Payment";
    notify("Payment loaded. Save changes to update this record.");
    paymentDate.focus();
    renderSupplierLedger().catch(error => notify("Unable to load Supplier Ledger: " + error.message, true));
  }

  async function reloadRecords() {
    const tx = db.transaction("supplier_payments", "readonly");
    records = await requestResult(tx.objectStore("supplier_payments").getAll());
    await transactionDone(tx);
    records.sort((a, b) => String(b.paymentDate || "").localeCompare(String(a.paymentDate || "")) || String(b.paymentNo || "").localeCompare(String(a.paymentNo || "")));
    renderTransactions();
    await renderSupplierLedger();
  }

  async function getSupplierLedger(supplierId) {
    const tx = db.transaction(["purchase_transactions", "supplier_payments"], "readonly");
    const purchaseRequest = tx.objectStore("purchase_transactions").getAll();
    const paymentRequest = tx.objectStore("supplier_payments").getAll();
    const [purchases, payments] = await Promise.all([requestResult(purchaseRequest), requestResult(paymentRequest)]);
    await transactionDone(tx);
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

  async function renderSupplierLedger() {
    if (!ledgerBody) return;
    const supplierId = ledgerSupplier.value;
    const from = ledgerFrom.value;
    const to = ledgerTo.value;
    const showDetails = ledgerView.value === "details";
    ledgerSummary.hidden = showDetails;
    ledgerDetails.hidden = !showDetails;
    ledgerBody.replaceChildren();
    if (from && to && from > to) {
      ledgerDescription.textContent = "From Date cannot be later than To Date.";
      return;
    }
    if (!supplierId) {
      ledgerDescription.textContent = "Select a supplier and date period to view the ledger.";
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6; td.className = "sp-empty";
      td.textContent = "Select a supplier to view ledger transactions.";
      tr.append(td); ledgerBody.append(tr);
      ["opening","purchase","payment","closing"].forEach(key => { root.querySelector("#sp-ledger-" + key).textContent = "—"; });
      return;
    }
    const supplier = suppliers.find(row => String(row.supplierId) === String(supplierId));
    ledgerDescription.textContent = "Ledger for " + (supplier?.supplierName || "Selected Supplier") +
      (from || to ? " • " + (from || "Beginning") + " to " + (to || "Present") : " • All dates");
    const allEntries = await getSupplierLedger(supplierId);
    const beforePeriod = from ? allEntries.filter(entry => entry.date && entry.date < from) : [];
    const periodEntries = allEntries.filter(entry => (!from || entry.date >= from) && (!to || entry.date <= to));
    const opening = beforePeriod.length ? beforePeriod[beforePeriod.length - 1].balance : 0;
    const totalPurchase = periodEntries.filter(entry => entry.type === "Purchase").reduce((sum, entry) => sum + entry.debit, 0);
    const totalPayment = periodEntries.filter(entry => entry.type === "Supplier Payment" || entry.type === "Existing Purchase Paid").reduce((sum, entry) => sum + entry.credit, 0);
    const periodNet = periodEntries.reduce((sum, entry) => sum + entry.debit - entry.credit, 0);
    root.querySelector("#sp-ledger-opening").textContent = "₹ " + money(opening);
    root.querySelector("#sp-ledger-purchase").textContent = "₹ " + money(totalPurchase);
    root.querySelector("#sp-ledger-payment").textContent = "₹ " + money(totalPayment);
    root.querySelector("#sp-ledger-closing").textContent = "₹ " + money(opening + periodNet);
    if (!periodEntries.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6; td.className = "sp-empty";
      td.textContent = "No ledger transactions found for this supplier in the selected period.";
      tr.append(td); ledgerBody.append(tr);
      return;
    }
    let balance = opening;
    periodEntries.forEach(entry => {
      balance += entry.debit - entry.credit;
      const tr = document.createElement("tr");
      const values = [entry.date || "—", entry.reference || "—", entry.type, "₹ " + money(entry.debit), "₹ " + money(entry.credit), "₹ " + money(balance)];
      values.forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      });
      ledgerBody.append(tr);
    });
  }

  form.addEventListener("submit", event => event.preventDefault());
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
        paymentMode: modeSelect.value,
        referenceNo: referenceInput.value.trim(),
        remarks: remarksInput.value.trim()
      };
      await persistPayment(record);
      await reloadRecords();
      resetEntry();
      notify(wasEditing ? "Supplier payment updated successfully." : "Supplier payment saved successfully.");
    } catch (error) {
      notify("Supplier payment was not saved: " + error.message, true);
    } finally { setBusy(false); }
  });
  clearButton.addEventListener("click", event => { event.preventDefault(); resetEntry(); });
  [paymentNumberFilter, supplierFilter, modeFilter, fromFilter, toFilter].filter(Boolean).forEach(node => node.addEventListener("input", renderTransactions));
  modeFilter?.addEventListener("change", renderTransactions);
  supplierSelect.addEventListener("change", () => {
    ledgerSupplier.value = supplierSelect.value;
    renderSupplierLedger().catch(error => notify("Unable to load Supplier Ledger: " + error.message, true));
  });
  [ledgerSupplier, ledgerFrom, ledgerTo, ledgerView].forEach(node => node.addEventListener("change", () => {
    renderSupplierLedger().catch(error => notify("Unable to load Supplier Ledger: " + error.message, true));
  }));
  form.addEventListener("keydown", event => { if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") event.preventDefault(); });

  paymentDate.value = today();
  openDatabase().then(() => {
    stageNote.textContent = "Supplier Payment records are stored locally on this device. Offline use is supported.";
    notify("Supplier Payment is ready.");
  }).catch(error => {
    stageNote.textContent = "Supplier Payment could not connect to the local database.";
    notify(error.message, true);
  });

  root.getSupplierLedger = getSupplierLedger;
})();