(() => {
  "use strict";
  const root = document.querySelector(".supplier-ledger-report");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";

  const $ = selector => root.querySelector(selector);
  const supplier = $("#sl-supplier");
  const from = $("#sl-from");
  const to = $("#sl-to");
  const view = $("#sl-view");
  const body = $("#sl-details tbody");
  const msg = $("#sl-message");
  const exp = $("#sl-export");

  let db;
  let allSuppliers = [];
  let entries = [];
  let periodOpening = 0;

  const req = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const done = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
  const money = value => Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  async function ledger(id) {
    const tx = db.transaction(["purchase_transactions", "supplier_payments"], "readonly");
    const [purchases, payments] = await Promise.all([
      req(tx.objectStore("purchase_transactions").getAll()),
      req(tx.objectStore("supplier_payments").getAll())
    ]);
    await done(tx);

    const ledgerEntries = [];
    purchases
      .filter(record => String(record.supplierId) === String(id))
      .forEach(record => {
        ledgerEntries.push({
          date: record.purchaseDate || "",
          ref: record.poNumber || "",
          type: "Purchase",
          debit: Number(record.net) || 0,
          credit: 0
        });
        if (Number(record.paid) > 0) {
          ledgerEntries.push({
            date: record.purchaseDate || "",
            ref: record.poNumber || "",
            type: "Existing Purchase Paid",
            debit: 0,
            credit: Number(record.paid) || 0
          });
        }
      });

    payments
      .filter(record => String(record.supplierId) === String(id) && record.status !== "Cancelled")
      .forEach(record => {
        ledgerEntries.push(record.entryType === "opening_balance"
          ? {
              date: record.paymentDate || "",
              ref: record.paymentNo,
              type: "Opening Balance",
              debit: Number(record.paymentAmount) || 0,
              credit: 0
            }
          : {
              date: record.paymentDate || "",
              ref: record.paymentNo,
              type: "Supplier Payment",
              debit: 0,
              credit: Number(record.paymentAmount) || 0
            });
      });

    ledgerEntries.sort((left, right) =>
      left.date.localeCompare(right.date) || left.ref.localeCompare(right.ref)
    );

    let balance = 0;
    return ledgerEntries.map(entry => ({
      ...entry,
      balance: (balance += entry.debit - entry.credit)
    }));
  }

  async function render() {
    const id = supplier.value;
    const fromDate = from.value;
    const toDate = to.value;
    const detail = view.value === "details";

    $("#sl-summary").hidden = detail;
    $("#sl-details").hidden = !detail;
    body.replaceChildren();

    if (fromDate && toDate && fromDate > toDate) {
      msg.textContent = "From Date cannot be later than To Date.";
      exp.disabled = true;
      return;
    }
    if (!id) {
      msg.textContent = "Select a supplier to view ledger.";
      exp.disabled = true;
      return;
    }

    entries = await ledger(id);
    const prior = fromDate ? entries.filter(entry => entry.date && entry.date < fromDate) : [];
    const opening = prior.length ? prior[prior.length - 1].balance : 0;
    const rows = entries.filter(entry =>
      (!fromDate || entry.date >= fromDate) &&
      (!toDate || entry.date <= toDate)
    );

    const purchase = rows
      .filter(entry => entry.type === "Purchase")
      .reduce((total, entry) => total + entry.debit, 0);
    const payment = rows
      .filter(entry => entry.type !== "Purchase" && entry.type !== "Opening Balance")
      .reduce((total, entry) => total + entry.credit, 0);
    const closing = opening + rows.reduce(
      (total, entry) => total + entry.debit - entry.credit,
      0
    );

    periodOpening = opening;
    $("#sl-opening").textContent = "₹ " + money(opening);
    $("#sl-purchase").textContent = "₹ " + money(purchase);
    $("#sl-payment").textContent = "₹ " + money(payment);
    $("#sl-closing").textContent = "₹ " + money(Math.abs(closing));
    $("#sl-kind").textContent =
      Math.abs(closing) < 0.005 ? "Settled" : closing > 0 ? "Payable" : "Receivable";
    $("#sl-kind").className =
      closing > 0 ? "is-payable" : closing < 0 ? "is-receivable" : "";
    msg.textContent =
      "Ledger for " +
      (allSuppliers.find(record => String(record.supplierId) === id)?.supplierName || "Supplier");

    let balance = opening;
    rows.forEach(entry => {
      balance += entry.debit - entry.credit;
      const tr = document.createElement("tr");
      [
        entry.date,
        entry.ref,
        entry.type,
        "₹ " + money(entry.debit),
        "₹ " + money(entry.credit),
        "₹ " + money(balance)
      ].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      });
      body.append(tr);
    });

    exp.disabled = !rows.length;
  }

  exp.addEventListener("click", () => {
    if (!rowsForExport()) return;
    const data = [
      ["Date", "Reference", "Particulars", "Debit", "Credit", "Balance"]
    ];
    let balance = periodOpening;
    rowsForExport().forEach(entry => {
      balance += entry.debit - entry.credit;
      data.push([
        entry.date,
        entry.ref,
        entry.type,
        entry.debit.toFixed(2),
        entry.credit.toFixed(2),
        balance.toFixed(2)
      ]);
    });

    const csv = data
      .map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8"
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "supplier-ledger.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function rowsForExport() {
    const fromDate = from.value;
    const toDate = to.value;
    return entries.filter(entry =>
      (!fromDate || entry.date >= fromDate) &&
      (!toDate || entry.date <= toDate)
    );
  }

  async function init() {
    db = await window.FABTEXDB.open();
    const tx = db.transaction("suppliers", "readonly");
    allSuppliers = await req(tx.objectStore("suppliers").getAll());
    await done(tx);
    allSuppliers
      .filter(record => String(record.status || "active").toLowerCase() === "active")
      .forEach(record => supplier.add(new Option(record.supplierName, record.supplierId)));
    await render();
  }

  [supplier, from, to, view].forEach(control =>
    control.addEventListener("change", () => render().catch(error => {
      msg.textContent = error.message;
    }))
  );

  init().catch(error => {
    msg.textContent = error.message;
  });
})();
