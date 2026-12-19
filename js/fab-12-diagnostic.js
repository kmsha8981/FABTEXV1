(() => {
  "use strict";

  const DB_NAME = "FABTEX_DB";
  const STORE_NAMES = ["purchase_transactions", "generic_code_balances", "barcode_records"];
  const $ = id => document.getElementById(id);
  const text = value => String(value ?? "");
  const codeOf = value => text(value).trim();

  function openExistingDatabase() {
    if (typeof indexedDB.databases !== "function") {
      throw new Error("This browser cannot safely verify whether the database exists. Please use an updated Chrome browser.");
    }
    return indexedDB.databases().then(list => {
      if (!list.some(item => item.name === DB_NAME)) {
        throw new Error("FABTEX_DB was not found on this tablet. Open FABTEX first, then return to this page.");
      }
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME);
        request.onupgradeneeded = () => {
          try { request.transaction.abort(); } catch (_) {}
          reject(new Error("Database version changed while opening. No data was changed; reload and try again."));
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Could not open FABTEX_DB."));
        request.onblocked = () => reject(new Error("Close other FABTEX tabs and try again."));
      });
    });
  }

  function readStores(db) {
    return new Promise((resolve, reject) => {
      const missing = STORE_NAMES.filter(name => !db.objectStoreNames.contains(name));
      if (missing.length) {
        reject(new Error("Required stores are missing: " + missing.join(", ")));
        return;
      }
      const tx = db.transaction(STORE_NAMES, "readonly");
      const data = {};
      STORE_NAMES.forEach(name => {
        const request = tx.objectStore(name).getAll();
        request.onsuccess = () => { data[name] = request.result || []; };
        request.onerror = () => {
          try { tx.abort(); } catch (_) {}
          reject(request.error || new Error("Could not read " + name + "."));
        };
      });
      tx.oncomplete = () => resolve(data);
      tx.onerror = () => reject(tx.error || new Error("Read-only transaction failed."));
      tx.onabort = () => reject(tx.error || new Error("Read-only transaction was aborted."));
    });
  }

  function compare(data) {
    const purchaseCodes = new Map();
    data.purchase_transactions.forEach(purchase => {
      (Array.isArray(purchase.items) ? purchase.items : []).forEach((item, index) => {
        const code = codeOf(item.genericCode);
        if (!code) return;
        const entry = purchaseCodes.get(code) || { lines: 0, quantity: 0, purchases: [] };
        entry.lines += 1;
        const quantity = Number(item.quantity);
        if (Number.isFinite(quantity)) entry.quantity += quantity;
        entry.purchases.push({
          purchaseId: purchase.id ?? null,
          poNumber: purchase.poNumber ?? null,
          lineId: item.lineId ?? null,
          itemIndex: index,
          quantity: item.quantity ?? null
        });
        purchaseCodes.set(code, entry);
      });
    });

    const balanceCodes = new Map();
    data.generic_code_balances.forEach(row => {
      const code = codeOf(row.genericCode);
      if (!code) return;
      balanceCodes.set(code, {
        availableQuantity: row.availableQuantity ?? null,
        duplicateRows: (balanceCodes.get(code)?.duplicateRows || 0) + 1
      });
    });

    const barcodeCodes = new Map();
    data.barcode_records.forEach(record => {
      const code = codeOf(record.genericCode);
      if (!code) return;
      barcodeCodes.set(code, (barcodeCodes.get(code) || 0) + 1);
    });

    const allCodes = [...new Set([
      ...purchaseCodes.keys(),
      ...balanceCodes.keys(),
      ...barcodeCodes.keys()
    ])].sort((a, b) => a.localeCompare(b));

    const rows = allCodes.map(code => ({
      genericCode: code,
      purchaseLines: purchaseCodes.get(code)?.lines || 0,
      purchasedQuantity: purchaseCodes.get(code)?.quantity ?? 0,
      hasBalanceRow: balanceCodes.has(code),
      availableQuantity: balanceCodes.get(code)?.availableQuantity ?? null,
      balanceDuplicateRows: balanceCodes.get(code)?.duplicateRows || 0,
      barcodeRecords: barcodeCodes.get(code) || 0,
      purchaseDetails: purchaseCodes.get(code)?.purchases || []
    }));

    return {
      rows,
      counts: {
        purchaseTransactions: data.purchase_transactions.length,
        purchaseLinesWithGenericCode: [...purchaseCodes.values()].reduce((sum, item) => sum + item.lines, 0),
        purchaseLinesWithoutGenericCode: data.purchase_transactions.reduce((sum, purchase) =>
          sum + (Array.isArray(purchase.items) ? purchase.items.filter(item => !codeOf(item.genericCode)).length : 0), 0),
        genericCodeBalanceRows: data.generic_code_balances.length,
        barcodeRecords: data.barcode_records.length,
        distinctPurchaseCodes: purchaseCodes.size,
        distinctBalanceCodes: balanceCodes.size,
        distinctBarcodeCodes: barcodeCodes.size,
        codesInAllThreeStores: rows.filter(row => row.purchaseLines > 0 && row.hasBalanceRow && row.barcodeRecords > 0).length,
        purchaseCodesMissingBalance: rows.filter(row => row.purchaseLines > 0 && !row.hasBalanceRow).length,
        balanceCodesMissingPurchase: rows.filter(row => row.hasBalanceRow && row.purchaseLines === 0).length,
        barcodeCodesMissingPurchase: rows.filter(row => row.barcodeRecords > 0 && row.purchaseLines === 0).length
      }
    };
  }

  function render(result, db) {
    const s = result.counts;
    $("diagnosticSummary").innerHTML = [
      ["Purchase Generic Codes", s.distinctPurchaseCodes],
      ["Balance Generic Codes", s.distinctBalanceCodes],
      ["Barcode Generic Codes", s.distinctBarcodeCodes],
      ["Purchase Codes Missing Balance", s.purchaseCodesMissingBalance],
      ["Purchase Lines Without Generic Code", s.purchaseLinesWithoutGenericCode]
    ].map(([label, value]) => '<article class="diagnostic-metric"><span>' + label + '</span><strong>' + value + '</strong></article>').join("");

    $("diagnosticRows").innerHTML = result.rows.map(row => {
      const balance = row.hasBalanceRow ? "Yes" : "No";
      const barcodeCount = String(row.barcodeRecords);
      const mismatch = row.purchaseLines > 0 && !row.hasBalanceRow;
      return '<tr class="' + (mismatch ? "is-mismatch" : "") + '">' +
        "<td><strong>" + escapeHtml(row.genericCode) + "</strong></td>" +
        "<td>" + row.purchaseLines + "</td>" +
        "<td>" + row.purchasedQuantity + "</td>" +
        "<td>" + balance + "</td>" +
        "<td>" + (row.hasBalanceRow ? escapeHtml(row.availableQuantity) : "—") + "</td>" +
        "<td>" + barcodeCount + "</td></tr>";
    }).join("") || '<tr><td colspan="6">No Generic Codes were found in these stores.</td></tr>';

    $("diagnosticCounts").innerHTML = '<dl>' +
      Object.entries(s).map(([key, value]) => "<div><dt>" + escapeHtml(key) + "</dt><dd>" + escapeHtml(value) + "</dd></div>").join("") +
      "</dl>";
    $("diagnosticDatabase").textContent = "Database: " + db.name + " · Version " + db.version;
    $("diagnosticResults").hidden = false;
    $("diagnosticDetails").hidden = false;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  async function run() {
    const button = $("runDiagnostic");
    button.disabled = true;
    $("diagnosticStatus").textContent = "Reading local database…";
    try {
      const db = await openExistingDatabase();
      try {
        const data = await readStores(db);
        const result = compare(data);
        render(result, db);
        $("diagnosticStatus").textContent = "Read-only check completed. No records were changed.";
        const exportReport = {
          diagnostic: "FAB-12 Generic Code Data Check",
          generatedAt: new Date().toISOString(),
          database: { name: db.name, version: db.version },
          counts: result.counts,
          genericCodeComparison: result.rows
        };
        const blob = new Blob([JSON.stringify(exportReport, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "FAB-12-Generic-Code-Data-Check.json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
      } finally {
        db.close();
      }
    } catch (error) {
      $("diagnosticStatus").textContent = error.message || "Data check failed.";
      console.error("FAB-12 diagnostic:", error);
    } finally {
      button.disabled = false;
    }
  }

  $("runDiagnostic").addEventListener("click", run);
})();
