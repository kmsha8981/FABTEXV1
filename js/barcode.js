/*
 * Code 128 pattern data adapted from ReportLab's Code128 implementation.
 *
 * Copyright (c) 2000 Tyler C. Sarna <tsarna@sarna.org>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 * 1. Redistributions of source code must retain the above copyright notice,
 *    this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 * 3. All advertising materials mentioning features of this software must
 *    display the following acknowledgement:
 *    "This product includes software developed by Tyler C. Sarna."
 * 4. Neither the name of the author nor contributors may be used to endorse
 *    products derived from this software without prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDER AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */
(() => {
  "use strict";
  const pattern = {"0":"212222","1":"222122","2":"222221","3":"121223","4":"121322","5":"131222","6":"122213","7":"122312","8":"132212","9":"221213","10":"221312","11":"231212","12":"112232","13":"122132","14":"122231","15":"113222","16":"123122","17":"123221","18":"223211","19":"221132","20":"221231","21":"213212","22":"223112","23":"312131","24":"311222","25":"321122","26":"321221","27":"312212","28":"322112","29":"322211","30":"212123","31":"212321","32":"232121","33":"111323","34":"131123","35":"131321","36":"112313","37":"132113","38":"132311","39":"211313","40":"231113","41":"231311","42":"112133","43":"112331","44":"132131","45":"113123","46":"113321","47":"133121","48":"313121","49":"211331","50":"231131","51":"213113","52":"213311","53":"213131","54":"311123","55":"311321","56":"331121","57":"312113","58":"312311","59":"332111","60":"314111","61":"221411","62":"431111","63":"111224","64":"111422","65":"121124","66":"121421","67":"141122","68":"141221","69":"112214","70":"112412","71":"122114","72":"122411","73":"142112","74":"142211","75":"241211","76":"221114","77":"413111","78":"241112","79":"134111","80":"111242","81":"121142","82":"121241","83":"114212","84":"124112","85":"124211","86":"411212","87":"421112","88":"421211","89":"212141","90":"214121","91":"412121","92":"111143","93":"111341","94":"131141","95":"114113","96":"114311","97":"411113","98":"411311","99":"113141","100":"114131","101":"311141","102":"411131","103":"211412","104":"211214","105":"211232","106":"2331112"};
  const state = window.FABTEXBarcodeState || (window.FABTEXBarcodeState = { records: [], selectedId: null, editingId: null, pending: null, sequence: 1, generatedRecord: null, pendingAction: "form", selectedIds: new Set() });
  state.selectedIds = state.selectedIds || new Set();
  const $ = (id) => document.getElementById(id);
  const form = $("barcodeGenerationForm");
  if (!form || form.dataset.bound === "true") return;
  form.dataset.bound = "true";

  // TEMPORARY FAB-12 runtime diagnostic. Remove after the Generic Code issue is resolved.
  const runtimeDiagnostic = (() => {
    const panel = document.createElement("section");
    panel.id = "fab12RuntimeDiagnostic";
    panel.setAttribute("aria-live", "polite");
    panel.style.cssText = "margin:12px 0;padding:12px 14px;border:1px solid #d5a84b;border-radius:10px;background:#fffaf0;color:#332b1d;font:13px/1.45 system-ui,sans-serif";
    panel.innerHTML = '<strong>Temporary Runtime Diagnostic · FAB-12</strong><p id="fab12RuntimeSummary" style="margin:6px 0">Initializing…</p><pre id="fab12RuntimeDetails" style="margin:0;white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    const heading = document.querySelector(".barcode-heading");
    if (heading) heading.insertAdjacentElement("afterend", panel);
    const checks = [];
    const update = (stage, status, detail = "") => {
      const entry = { stage, status, detail, at: new Date().toISOString() };
      checks.push(entry);
      const summary = document.getElementById("fab12RuntimeSummary");
      const details = document.getElementById("fab12RuntimeDetails");
      if (summary) summary.textContent = stage + ": " + status + (detail ? " — " + detail : "");
      if (details) details.textContent = checks.map(item => item.stage + " [" + item.status + "]" + (item.detail ? " — " + item.detail : "")).join("\n");
      window.FABTEX_FAB12_RUNTIME_DIAGNOSTIC = { generatedAt: new Date().toISOString(), checks: checks.slice() };
    };
    return { update, panel };
  })();
  runtimeDiagnostic.update("Barcode JavaScript initialization", "PASS", "Module script executed and form handlers are being initialized.");

  // TEMPORARY FAB-12 diagnostic: capture synchronous initialization errors and unhandled rejections.
  window.addEventListener("error", event => {
    const message = event && event.message ? event.message : "Unknown JavaScript runtime error.";
    const location = event && event.filename
      ? " (" + event.filename.split("/").pop() + ":" + (event.lineno || "?") + ":" + (event.colno || "?") + ")"
      : "";
    runtimeDiagnostic.update("JavaScript initialization error", "FAILED", message + location);
    console.error("FAB-12 Barcode runtime error:", event.error || message);
  });
  window.addEventListener("unhandledrejection", event => {
    const reason = event && event.reason;
    const message = reason && reason.message ? reason.message : String(reason || "Unknown rejected promise.");
    runtimeDiagnostic.update("Unhandled initialization rejection", "FAILED", message);
    console.error("FAB-12 Barcode unhandled rejection:", reason);
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function money(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? "₹ " + amount.toFixed(2) : "—";
  } 
  const DB_STORES = ["barcode_records", "generic_code_balances", "purchase_transactions", "sizes", "colors"];
  let db = null;
  let purchaseLines = [];
  let balances = [];
  let activeSizes = [];
  let activeColours = [];
  let selectedPage = 1;
  const PAGE_SIZE = 10;
  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
  const transactionDone = tx => new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed."));
  });
  async function openDatabase() {
    if (!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
    db = await window.FABTEXDB.open();
    const missing = DB_STORES.filter(name => !db.objectStoreNames.contains(name));
    if (missing.length) throw new Error("Required shared database stores are missing: " + missing.join(", "));
    return db;
  }
  async function readStore(name) {
    const tx = db.transaction(name, "readonly");
    const rows = await requestResult(tx.objectStore(name).getAll());
    await transactionDone(tx);
    return rows || [];
  }
  // Keep legacy Generic Code reconstruction identical to Purchase Entry's buildGenericCode rule.
  function deriveLegacyGenericCode(purchase, item, lineNumber) {
    const initials = value => String(value || "").normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
    const productCode = initials(item.product);
    const categoryCode = initials(item.category);
    const poDigits = String(purchase.poNumber || "").replace(/\D/g, "");
    if (productCode.length !== 2 || categoryCode.length !== 2 || poDigits.length < 3) return "";
    return productCode + categoryCode + poDigits.slice(-3) + "-" + String(lineNumber).padStart(3, "0");
  }
  function normalizePurchaseLines(purchases) {
    return (purchases || []).map(purchase => ({
      ...purchase,
      items: (purchase.items || []).map((item, index) => ({
        ...item,
        genericCode: String(item.genericCode || "").trim() ||
          deriveLegacyGenericCode(purchase, item, index + 1)
      }))
    }));
  }
  function purchaseLineFor(code) {
    for (const purchase of purchaseLines) {
      const line = (purchase.items || []).find(item => String(item.genericCode || "") === String(code));
      if (line) return { ...line, purchaseId: purchase.id, poNumber: purchase.poNumber };
    }
    return null;
  }
  function renderGenericCodes(selectedValue) {
    const select = $("genericCode");
    const current = selectedValue === undefined ? select.value : selectedValue;
    const positiveBalances = balances.filter(item => Number(item.availableQuantity) > 0);
    let purchaseMatches = 0;
    select.replaceChildren(new Option("Select Generic Code", ""));
    positiveBalances
      .sort((a, b) => String(a.genericCode).localeCompare(String(b.genericCode)))
      .forEach(item => {
        if (!purchaseLineFor(item.genericCode)) return;
        purchaseMatches += 1;
        select.add(new Option(item.genericCode + " (Available: " + Number(item.availableQuantity) + ")", item.genericCode));
      });
    if (current && [...select.options].some(option => option.value === current)) select.value = current;
    select.disabled = Boolean(state.editingId);
    runtimeDiagnostic.update(
      "Generic Code dropdown rendering",
      "PASS",
      positiveBalances.length + " positive balance row(s), " + purchaseMatches +
        " purchase match(es), " + Math.max(0, select.options.length - 1) + " dropdown option(s)."
    );
  }
  function populateVariantSelect(id, records, placeholder, selected = "") {
    const select = $(id);
    select.replaceChildren(new Option(placeholder, ""));
    records.filter(item => item.status === "Active" && String(item.name || "").trim())
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
      .forEach(item => select.add(new Option(item.name, item.name)));
    if (selected && ![...select.options].some(option => option.value === selected)) select.add(new Option(selected + " (Existing value)", selected));
    select.value = selected;
  }
  async function loadMasterVariants() {
    runtimeDiagnostic.update("Master variant store reads", "RUNNING", "Reading sizes and colors.");
    try {
      const [sizes, colours] = await Promise.all([readStore("sizes"), readStore("colors")]);
      activeSizes = sizes.filter(item => item.status === "Active");
      activeColours = colours.filter(item => item.status === "Active");
      populateVariantSelect("productSize", activeSizes, "Select Size");
      populateVariantSelect("productColour", activeColours, "Select Colour");
      runtimeDiagnostic.update(
        "Master variant store reads",
        "PASS",
        sizes.length + " size row(s), " + colours.length + " color row(s); " +
          activeSizes.length + " active size(s), " + activeColours.length + " active color(s)."
      );
    } catch (error) {
      runtimeDiagnostic.update("Master variant store reads", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }
  }
  async function rebuildMissingGenericCodeBalances() {
    return new Promise((resolve, reject) => {
      if (!db) { reject(new Error("Shared FABTEX database is not ready.")); return; }
      const tx = db.transaction(["purchase_transactions", "barcode_records", "generic_code_balances"], "readwrite");
      const purchasesStore = tx.objectStore("purchase_transactions");
      const barcodesStore = tx.objectStore("barcode_records");
      const balancesStore = tx.objectStore("generic_code_balances");
      let purchases = null, barcodes = null, existingBalances = null;
      let reads = 0, failed = false, repaired = 0, skipped = [];
      const fail = error => {
        if (failed) return;
        failed = true;
        try { tx.abort(); } catch (_) {}
        reject(error instanceof Error ? error : new Error("Unable to reconstruct legacy Generic Code balances."));
      };
      const apply = () => {
        if (failed || ++reads !== 3) return;
        try {
          const purchaseTotals = new Map();
          const contributionsByCode = new Map();
          const invalidCodes = new Set();
          (purchases || []).forEach(purchase => {
            const perPurchase = new Map();
            (purchase.items || []).forEach((item, index) => {
              const code = String(item.genericCode || "").trim() ||
                deriveLegacyGenericCode(purchase, item, index + 1);
              const quantity = Number(item.quantity);
              if (!code) return;
              if (!Number.isFinite(quantity) || quantity <= 0) {
                invalidCodes.add(code);
                return;
              }
              perPurchase.set(code, (perPurchase.get(code) || 0) + quantity);
            });
            perPurchase.forEach((quantity, code) => {
              purchaseTotals.set(code, (purchaseTotals.get(code) || 0) + quantity);
              if (!contributionsByCode.has(code)) contributionsByCode.set(code, {});
              const purchaseId = String(purchase.id || "");
              if (purchaseId) contributionsByCode.get(code)[purchaseId] = quantity;
              else invalidCodes.add(code);
            });
          });

          const consumedByCode = new Map();
          (barcodes || []).forEach(record => {
            const code = String(record.genericCode || "").trim();
            if (!code) return;
            const quantity = record.quantity === undefined || record.quantity === null || record.quantity === ""
              ? 1 : Number(record.quantity);
            if (!Number.isFinite(quantity) || quantity <= 0) {
              invalidCodes.add(code);
              return;
            }
            consumedByCode.set(code, (consumedByCode.get(code) || 0) + quantity);
          });

          const existingByCode = new Map((existingBalances || []).map(item => [String(item.genericCode || "").trim(), item]));
          const now = new Date().toISOString();
          purchaseTotals.forEach((purchased, code) => {
            if (invalidCodes.has(code)) {
              skipped.push(code + " (invalid historical quantity or purchase ID)");
              return;
            }
            const consumed = consumedByCode.get(code) || 0;
            const remaining = purchased - consumed;
            if (!Number.isFinite(remaining) || remaining < -0.000001) {
              skipped.push(code + " (barcode quantity exceeds purchased quantity)");
              return;
            }
            const existing = existingByCode.get(code) || {};
            const nextBalance = {
              ...existing,
              genericCode: code,
              availableQuantity: Math.max(0, remaining),
              purchaseContributions: contributionsByCode.get(code) || {},
              updatedAt: now
            };
            // Reconcile stale/zero balances as well as missing rows from the
            // authoritative purchase totals minus saved barcode quantities.
            if (!existing.genericCode ||
                Number(existing.availableQuantity) !== nextBalance.availableQuantity ||
                JSON.stringify(existing.purchaseContributions || {}) !== JSON.stringify(nextBalance.purchaseContributions)) {
              balancesStore.put(nextBalance);
              repaired += 1;
            }
          });
        } catch (error) { fail(error); }
      };
      const purchaseRequest = purchasesStore.getAll();
      purchaseRequest.onsuccess = () => { purchases = purchaseRequest.result || []; apply(); };
      purchaseRequest.onerror = () => fail(purchaseRequest.error);
      const barcodeRequest = barcodesStore.getAll();
      barcodeRequest.onsuccess = () => { barcodes = barcodeRequest.result || []; apply(); };
      barcodeRequest.onerror = () => fail(barcodeRequest.error);
      const balanceRequest = balancesStore.getAll();
      balanceRequest.onsuccess = () => { existingBalances = balanceRequest.result || []; apply(); };
      balanceRequest.onerror = () => fail(balanceRequest.error);
      tx.oncomplete = () => {
        if (failed) return;
        if (skipped.length) console.warn("FAB-12 legacy balance reconstruction skipped inconsistent Generic Codes:", skipped);
        resolve({ repaired, skipped });
      };
      tx.onabort = tx.onerror = () => {
        if (!failed) reject(tx.error || new Error("Legacy Generic Code balance reconstruction failed."));
      };
    });
  }

  async function loadBarcodeData() {
    runtimeDiagnostic.update("Shared database open", "RUNNING", "Opening FABTEX_DB through the shared database service.");
    try {
      await openDatabase();
      runtimeDiagnostic.update(
        "Shared database open",
        "PASS",
        "Database " + db.name + " version " + db.version + "; required stores are present."
      );
    } catch (error) {
      runtimeDiagnostic.update("Shared database open", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }

    runtimeDiagnostic.update("Generic Code balance reconciliation", "RUNNING", "Checking saved purchase and barcode quantities.");
    let reconstruction;
    try {
      reconstruction = await rebuildMissingGenericCodeBalances();
      runtimeDiagnostic.update(
        "Generic Code balance reconciliation",
        "PASS",
        reconstruction.repaired + " balance row(s) reconciled; " + reconstruction.skipped.length + " code(s) skipped."
      );
    } catch (error) {
      runtimeDiagnostic.update("Generic Code balance reconciliation", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }

    runtimeDiagnostic.update("Barcode, balance and purchase store reads", "RUNNING", "Reading the three Barcode/Purchase data stores.");
    let records, balanceRows, purchases;
    try {
      [records, balanceRows, purchases] = await Promise.all([
        readStore("barcode_records"), readStore("generic_code_balances"), readStore("purchase_transactions")
      ]);
      runtimeDiagnostic.update(
        "Barcode, balance and purchase store reads",
        "PASS",
        records.length + " barcode record(s), " + balanceRows.length + " balance row(s), " + purchases.length + " purchase transaction(s)."
      );
    } catch (error) {
      runtimeDiagnostic.update("Barcode, balance and purchase store reads", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }

    state.records = records.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    balances = balanceRows;
    purchaseLines = normalizePurchaseLines(purchases);
    runtimeDiagnostic.update(
      "Purchase line normalization",
      "PASS",
      purchaseLines.length + " purchase transaction(s), " +
        purchaseLines.reduce((total, purchase) => total + (purchase.items || []).length, 0) + " purchase line(s)."
    );

    await loadMasterVariants();

    runtimeDiagnostic.update("Generic Code dropdown rendering", "RUNNING", "Applying positive-balance and matching-purchase filters.");
    try {
      renderGenericCodes();
    } catch (error) {
      runtimeDiagnostic.update("Generic Code dropdown rendering", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }
    runtimeDiagnostic.update("Barcode screen rendering", "RUNNING", "Rendering barcode records and selected-code details.");
    try {
      renderRows();
      renderSelectedCodeRows();
      runtimeDiagnostic.update(
        "Barcode screen rendering",
        "PASS",
        state.records.length + " barcode record(s); " + $("genericCode").options.length +
          " total dropdown option(s), including the placeholder."
      );
    } catch (error) {
      runtimeDiagnostic.update("Barcode screen rendering", "FAILED", error && error.message ? error.message : String(error));
      throw error;
    }
    if (reconstruction.skipped.length) {
      toast("Some legacy Generic Codes were skipped because their historical quantities need review.", true);
    }
  }
  function populateFromGenericCode(code) {
    const line = purchaseLineFor(code);
    if (!line) {
      ["productName", "categoryName", "productUnit", "purchaseRate"].forEach(id => $(id).value = "");
      toast("Purchase details for this Generic Code could not be found.", true);
      return;
    }
    $("productName").value = line.product || "";
    $("categoryName").value = line.category || "";
    $("productUnit").value = line.unit || "";
    $("purchaseRate").value = Number(line.rate || 0).toFixed(2);
    renderSelectedCodeRows();
  }
  function renderSelectedCodeRows() {
    const code = $("genericCode").value;
    const body = $("selectedGenericCodeRows");
    const label = $("selectedBarcodeRecordCount");
    const pageLabel = $("selectedGenericCodePageLabel");
    const previous = $("previousGenericCodePage");
    const next = $("nextGenericCodePage");
    if (!body || !label || !pageLabel || !previous || !next) return;
    const records = state.records.filter(record => record.genericCode === code).sort((a,b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const pages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
    selectedPage = Math.min(selectedPage, pages);
    const visible = records.slice((selectedPage - 1) * PAGE_SIZE, selectedPage * PAGE_SIZE);
    label.textContent = code ? records.length + (records.length === 1 ? " barcode record" : " barcode records") : "Select a Generic Code to view its barcode records.";
    $("selectedGenericCodeLabel").textContent = code ? "(" + code + ")" : "(—)";
    const qty = records.reduce((sum,r) => sum + (Number(r.quantity) || 1), 0);
    const amount = records.reduce((sum,r) => sum + (Number(r.amount) || Number(r.salesRate || 0) * (Number(r.quantity) || 1)), 0);
    $("barcodeTotalRecords").textContent = String(records.length);
    $("barcodeTotalQuantity").textContent = String(qty);
    $("barcodeTotalAmount").textContent = money(amount);
    body.innerHTML = visible.length ? visible.map((r,i) => {
      const quantity = Number(r.quantity) || 1;
      const total = Number(r.amount) || Number(r.salesRate || 0) * quantity;
      return "<tr>" +
        "<td>" + ((selectedPage - 1) * PAGE_SIZE + i + 1) + "</td>" +
        "<td>" + escapeHtml(r.reference) + "</td><td>" + escapeHtml(r.genericCode) + "</td>" +
        "<td>" + escapeHtml(r.product) + "</td><td>" + escapeHtml(r.category || "—") + "</td>" +
        "<td>" + escapeHtml(r.size || "—") + "</td><td>" + escapeHtml(r.colour || "—") + "</td>" +
        "<td>" + escapeHtml(r.unit || "—") + "</td><td>" + money(r.purchaseRate) + "</td>" +
        "<td>" + money(r.salesRate) + "</td><td>" + quantity + "</td><td>" + money(total) + "</td>" +
        '<td><div class="barcode-row-actions"><button type="button" data-record-action="view" data-id="' + escapeHtml(r.id) + '">View</button><button type="button" data-record-action="edit" data-id="' + escapeHtml(r.id) + '">Edit</button><button type="button" data-record-action="delete" data-id="' + escapeHtml(r.id) + '">Delete</button><button type="button" data-record-action="print" data-id="' + escapeHtml(r.id) + '">Print</button></div></td></tr>';
    }).join("") : '<tr class="barcode-empty-row"><td colspan="13">' + (code ? "No barcode records for this Generic Code." : "No Generic Code selected.") + "</td></tr>";
    pageLabel.textContent = "Page " + selectedPage + " of " + pages;
    previous.disabled = selectedPage <= 1;
    next.disabled = selectedPage >= pages;
  }
    function persistBarcodeRecord(record) {
    return new Promise((resolve, reject) => {
      if (!db) { reject(new Error("Shared FABTEX database is not ready.")); return; }
      const isEdit = Boolean(record.id && state.records.some(item => item.id === record.id));
      const tx = db.transaction(["barcode_records", "generic_code_balances"], "readwrite");
      const records = tx.objectStore("barcode_records");
      const balancesStore = tx.objectStore("generic_code_balances");
      let failed = false;
      const fail = error => { if (failed) return; failed = true; try { tx.abort(); } catch (_) {} reject(error instanceof Error ? error : new Error("Unable to save barcode record.")); };
      if (isEdit) {
        const recordRequest = records.get(record.id);
        const balanceRequest = balancesStore.get(record.genericCode);
        let currentRecord, currentBalance, reads = 0;
        const apply = () => {
          if (failed || ++reads !== 2) return;
          if (!currentRecord || !currentBalance) { fail(new Error("Barcode record or Generic Code balance was not found.")); return; }
          if (String(currentRecord.genericCode) !== String(record.genericCode)) { fail(new Error("Changing the Generic Code of an existing barcode is not permitted.")); return; }
          const oldQty = Number(currentRecord.quantity) || 1;
          const newQty = Number(record.quantity);
          const delta = newQty - oldQty;
          const available = Number(currentBalance.availableQuantity || 0);
          if (!Number.isInteger(newQty) || newQty < 1) { fail(new Error("Quantity must be a positive whole number.")); return; }
          if (delta > 0 && (!Number.isFinite(available) || available < delta)) { fail(new Error("Insufficient available quantity. Available: " + available + ".")); return; }
          if (!Number.isFinite(available - delta) || available - delta < 0) { fail(new Error("Generic Code stock balance is invalid.")); return; }
          const now = new Date().toISOString();
          balancesStore.put({ ...currentBalance, availableQuantity: available - delta, updatedAt: now });
          records.put({ ...currentRecord, ...record, quantity: newQty, amount: Number(record.salesRate) * newQty, updatedAt: now });
        };
        recordRequest.onsuccess = () => { currentRecord = recordRequest.result; apply(); };
        recordRequest.onerror = () => fail(recordRequest.error);
        balanceRequest.onsuccess = () => { currentBalance = balanceRequest.result; apply(); };
        balanceRequest.onerror = () => fail(balanceRequest.error);
      } else {
        const request = balancesStore.get(record.genericCode);
        const duplicateIdRequest = records.get(record.id);
        const allRecordsRequest = records.getAll();
        let duplicateIdChecked = false, allRecordsChecked = false, currentBalance = null, allExistingRecords = null;
        const applyNewRecord = () => {
          if (failed || !duplicateIdChecked || !allRecordsChecked || !currentBalance) return;
          if (allExistingRecords.some(item => String(item.reference || "").trim() === String(record.reference || "").trim())) {
            fail(new Error("Duplicate Barcode Reference detected. Generate a new reference before saving."));
            return;
          }
          if (duplicateIdChecked && duplicateIdRequest.result) {
            fail(new Error("This Barcode Record ID already exists. Duplicate save was blocked."));
            return;
          }
          const current = currentBalance;
          const available = Number(current?.availableQuantity || 0);
          const quantity = Number(record.quantity);
          if (!Number.isInteger(quantity) || quantity < 1) { fail(new Error("Quantity must be a positive whole number.")); return; }
          if (!current || !Number.isFinite(available) || available < quantity) { fail(new Error("Insufficient available quantity. Available: " + (Number.isFinite(available) ? available : 0) + ".")); return; }
          const now = new Date().toISOString();
          balancesStore.put({ ...current, availableQuantity: available - quantity, updatedAt: now });
          records.add({ ...record, quantity, amount: Number(record.salesRate) * quantity, createdAt: now, updatedAt: now });
        };
        request.onsuccess = () => { currentBalance = request.result; applyNewRecord(); };
        request.onerror = () => fail(request.error);
        duplicateIdRequest.onsuccess = () => { duplicateIdChecked = true; applyNewRecord(); };
        duplicateIdRequest.onerror = () => fail(duplicateIdRequest.error);
        allRecordsRequest.onsuccess = () => { allExistingRecords = allRecordsRequest.result || []; allRecordsChecked = true; applyNewRecord(); };
        allRecordsRequest.onerror = () => fail(allRecordsRequest.error);
      }
      tx.oncomplete = () => { if (!failed) resolve(); };
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Barcode save transaction failed.")); };
    });
  }
    function deleteBarcodeRecord(id) {
    return new Promise((resolve,reject) => {
      if (!db) { reject(new Error("Shared FABTEX database is not ready.")); return; }
      const tx = db.transaction(["barcode_records","generic_code_balances"],"readwrite");
      const records = tx.objectStore("barcode_records");
      const balancesStore = tx.objectStore("generic_code_balances");
      let failed = false;
      const fail = error => { if (failed) return; failed = true; try { tx.abort(); } catch (_) {} reject(error instanceof Error ? error : new Error("Unable to delete barcode record.")); };
      const getRecord = records.get(id);
      getRecord.onsuccess = () => {
        const record = getRecord.result;
        if (!record) { fail(new Error("Barcode record no longer exists.")); return; }
        const getBalance = balancesStore.get(record.genericCode);
        getBalance.onsuccess = () => {
          const balance = getBalance.result;
          if (!balance) { fail(new Error("Generic Code stock balance was not found.")); return; }
          const quantity = Number(record.quantity) || 1;
          balancesStore.put({ ...balance, availableQuantity: Number(balance.availableQuantity || 0) + quantity, updatedAt: new Date().toISOString() });
          records.delete(id);
        };
        getBalance.onerror = () => fail(getBalance.error);
      };
      getRecord.onerror = () => fail(getRecord.error);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => { if (!failed) reject(tx.error || new Error("Barcode delete transaction failed.")); };
    });
  }
    function code128Svg(value) {
    const chars = Array.from(String(value));
    if (!chars.length || chars.some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) > 126)) return "";
    const codes = [104, ...chars.map((char) => char.charCodeAt(0) - 32)];
    let checksum = 104;
    for (let i = 1; i < codes.length; i += 1) checksum += codes[i] * i;
    codes.push(checksum % 103, 106);
    let x = 10;
    const rects = [];
    codes.forEach((code) => {
      const widths = pattern[String(code)];
      if (!widths) return;
      for (let i = 0; i < widths.length; i += 1) {
        const width = Number(widths[i]) * 2;
        if (i % 2 === 0) rects.push('<rect x="' + x + '" y="4" width="' + width + '" height="66"/>');
        x += width;
      }
    });
    return '<svg class="barcode-svg" role="img" aria-label="Code 128 barcode preview" viewBox="0 0 ' + (x + 10) + ' 76" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/>' + rects.join("") + '</svg>';
  }
  function currentValues() {
    return {
      genericCode: $("genericCode").value.trim(), product: $("productName").value.trim(),
      category: $("categoryName").value.trim(), size: $("productSize").value.trim(),
      colour: $("productColour").value.trim(), unit: $("productUnit").value.trim(),
      purchaseRate: $("purchaseRate").value.trim(), salesRate: $("salesRate").value.trim(), quantity: $("barcodeQuantity").value.trim()
    };
  }
  function setForm(record) {
    state.editingId = record?.id || null;
    renderGenericCodes(record?.genericCode || "");
    if (record?.genericCode && ![...$("genericCode").options].some(option => option.value === record.genericCode)) {
      $("genericCode").add(new Option(record.genericCode + " (Existing record)", record.genericCode));
    }
    $("genericCode").value = record?.genericCode || "";
    $("productName").value = record?.product || "";
    $("categoryName").value = record?.category || "";
    populateVariantSelect("productSize", activeSizes, "Select Size", record?.size || "");
    populateVariantSelect("productColour", activeColours, "Select Colour", record?.colour || "");
    $("productUnit").value = record?.unit || "";
    $("purchaseRate").value = record?.purchaseRate ?? "";
    $("salesRate").value = record?.salesRate ?? "";
    $("barcodeQuantity").value = record?.quantity ?? 1;
    $("genericCode").disabled = Boolean(record);
    renderPreview(record?.reference || "");
    selectedPage = 1;
    renderSelectedCodeRows();
  }
  function renderPreview(reference) {
    const host = $("barcodePreview");
    if (!reference) {
      host.innerHTML = '<div class="barcode-preview-empty"><span class="preview-glyph">▥</span><strong>Barcode preview</strong><span>Save confirmation will assign an internal barcode reference.</span></div>';
      $("previewReference").textContent = "Not generated";
      return;
    }
    host.innerHTML = code128Svg(reference) + '<div class="barcode-preview-reference">' + escapeHtml(reference) + '</div>';
    $("previewReference").textContent = reference;
  }
  function makeReference() {
    const stamp = Date.now().toString(36).toUpperCase();
    return ("FTX" + stamp.slice(-7) + String(state.sequence++).padStart(3, "0")).slice(0, 18);
  }
  function toast(message, error = false) {
    const node = $("barcodeToast");
    node.textContent = message;
    node.classList.toggle("error", error);
    node.hidden = false;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => { node.hidden = true; }, 3200);
  }
  function showDialog(record) {
    state.pending = record;
    $("barcodeDialogTitle").textContent = "Confirm Barcode Save";
    $("barcodeDialog").querySelector("p").textContent = "Review the barcode details before saving.";
    $("barcodeConfirmActions").hidden = false;
    $("barcodeSuccessActions").hidden = true;
    const items = [
      ["Generic Code", record.genericCode], ["Product", record.product], ["Category", record.category || "—"],
      ["Size", record.size || "—"], ["Colour", record.colour || "—"], ["Unit", record.unit],
      ["Purchase Rate", record.purchaseRate ? money(record.purchaseRate) : "Pending Generic Batch data"],
      ["Sales Rate", money(record.salesRate)], ["Quantity", record.quantity], ["Amount", money(record.amount)], ["Barcode Preview Reference", record.reference]
    ];
    $("barcodeConfirmationSummary").innerHTML = items.map(([label, value]) => '<div><dt>' + escapeHtml(label) + '</dt><dd>' + escapeHtml(value) + '</dd></div>').join("");
    renderPreview(record.reference);
    $("barcodeDialog").hidden = false;
    $("confirmBarcodeSave").focus();
  }
  function closeDialog() { $("barcodeDialog").hidden = true; state.pending = null; state.pendingAction = "form"; }
  function renderRows() {
    const search = ($("barcodeSearch")?.value || "").trim().toLowerCase();
    const category = ($("transactionCategory")?.value || "").trim().toLowerCase();
    const status = $("transactionStatus")?.value || "all";
    const records = state.records.filter((record) => {
      const haystack = [record.reference, record.genericCode, record.product, record.category].join(" ").toLowerCase();
      return (!search || haystack.includes(search)) && (!category || (record.category || "").toLowerCase().includes(category)) && (status === "all" || record.status === status);
    });
    $("barcodeRecordCount").textContent = records.length + (records.length === 1 ? " record" : " records");
    $("barcodeTransactionRows").innerHTML = records.length ? records.map((record) => {
      const variant = [record.size, record.colour].filter(Boolean).join(" / ") || "—";
      return '<tr><td><strong>' + escapeHtml(record.reference) + '</strong></td><td>' + escapeHtml(record.genericCode) + '</td><td>' + escapeHtml(record.product) + '</td><td>' + escapeHtml(variant) + '</td><td>' + escapeHtml(record.unit) + '</td><td>' + money(record.salesRate) + '</td><td><span class="barcode-status ' + (record.status === "inactive" ? "inactive" : "") + '">' + (record.status === "active" ? "Active" : "Inactive") + '</span></td><td><div class="barcode-row-actions"><button type="button" data-action="view" data-id="' + record.id + '">View</button><button type="button" data-action="edit" data-id="' + record.id + '">Edit</button><button type="button" data-action="print" data-id="' + record.id + '">Print</button><button type="button" data-action="deactivate" data-id="' + record.id + '">' + (record.status === "active" ? "Deactivate" : "Activate") + '</button></div></td></tr>';
    }).join("") : '<tr class="barcode-empty-row"><td colspan="8">No matching barcode transactions.</td></tr>';
  }
  function showDetails(record) {
    $("barcodeRecordDetails").querySelector(".barcode-table-heading p").textContent = "Selected barcode transaction details.";
    $("barcodeRecordDetails").querySelector(".barcode-detail-empty")?.remove();
    let grid = $("barcodeRecordDetails").querySelector(".barcode-detail-grid");
    if (!grid) { grid = document.createElement("div"); grid.className = "barcode-detail-grid"; $("barcodeRecordDetails").appendChild(grid); }
    const variant = [record.size, record.colour].filter(Boolean).join(" / ") || "—";
    const items = [["Barcode Reference", record.reference], ["Generic Code", record.genericCode], ["Product", record.product], ["Category", record.category || "—"], ["Variant", variant], ["Unit", record.unit], ["Purchase Rate", record.purchaseRate ? money(record.purchaseRate) : "—"], ["Sales Rate", money(record.salesRate)], ["Status", record.status]];
    grid.innerHTML = items.map(([label, value]) => '<div><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(value) + '</strong></div>').join("");
  }
  function printRecord(record) {
    const graphic = code128Svg(record.reference);
    if (!graphic) { toast("Unable to prepare the barcode label.", true); return; }
    const win = window.open("", "_blank", "width=480,height=360");
    if (!win) { toast("Allow pop-ups to print the barcode label.", true); return; }
    win.document.write('<!doctype html><html><head><title>Barcode Label</title><style>body{margin:0;padding:24px;font-family:Arial,sans-serif}.label{width:280px;min-height:130px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border:1px solid #ddd;padding:18px}.price{font-size:20px;font-weight:700}.barcode-svg{width:100%;height:70px}</style></head><body><div class="label"><div class="price">' + escapeHtml(money(record.salesRate)) + '</div>' + graphic + '</div><script>window.onload=function(){window.print()}<\/script></body></html>');
    win.document.close();
  }
  function changeScreen(screen) {
    const generation = screen === "generation";
    $("barcodeGenerationScreen").hidden = !generation;
    $("barcodeTransactionScreen").hidden = generation;
    document.querySelectorAll(".barcode-tab").forEach((tab) => {
      const active = tab.dataset.screen === screen;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("#navigation .nav-item").forEach((item) => {
      const active = item.dataset.label === (generation ? "Barcode Generation" : "Barcode Transaction");
      item.classList.toggle("active", active);
      if (active) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
    });
    const current = $("currentSection");
    if (current) current.textContent = generation ? "Barcode Generation" : "Barcode Transaction";
  }

  document.querySelectorAll(".barcode-tab").forEach((tab) => tab.addEventListener("click", () => changeScreen(tab.dataset.screen)));
  async function prepareBarcodeRecord(action) {
    const value = currentValues();
    const quantity = Number(value.quantity);
    const salesRate = Number(value.salesRate);
    if (!value.genericCode || !value.product || !value.unit || value.salesRate === "" || !Number.isFinite(salesRate) || salesRate < 0 || !Number.isInteger(quantity) || quantity < 1) {
      toast("Enter a Generic Code, Product, Unit, valid Sales Rate and a positive whole-number Quantity.", true); return;
    }
    const existing = state.records.find(item => item.id === state.editingId);
    if (!existing && !purchaseLineFor(value.genericCode)) { toast("Select a valid Generic Code linked to a saved Purchase Entry.", true); return; }
    const record = { ...value, quantity, salesRate, purchaseRate: Number(value.purchaseRate || 0), amount: salesRate * quantity,
      id: state.editingId || "barcode-" + (window.crypto?.randomUUID ? window.crypto.randomUUID() : Date.now()),
      reference: existing?.reference || makeReference(), status: existing?.status || "active" };
    if (action === "product") {
      const generateButton = $("generateProductBarcode");
      generateButton.disabled = true;
      state.generatedRecord = null;
      $("printProductBarcode").hidden = true;
      $("printProductBarcode").disabled = true;
      try {
        await persistBarcodeRecord(record);
        await loadBarcodeData();
        state.generatedRecord = { ...record };
        state.editingId = null;
        $("printProductBarcode").hidden = false;
        $("printProductBarcode").disabled = false;
        toast(existing ? "Barcode record updated successfully." : "Barcode generated and saved. Print is now available.");
      } catch (error) {
        toast("Barcode was not saved: " + error.message, true);
        await loadBarcodeData().catch(() => {});
      } finally {
        generateButton.disabled = false;
      }
      return;
    }
    state.pendingAction = action;
    showDialog(record);
  }
  form.addEventListener("submit", event => { event.preventDefault(); toast("Use Generate to save the barcode record.", true); });
  $("generateProductBarcode").addEventListener("click", () => { prepareBarcodeRecord("product"); });
  $("printProductBarcode").addEventListener("click", () => {
    if (!state.generatedRecord) { toast("Generate and save a barcode before printing.", true); return; }
    printRecord(state.generatedRecord);
  });
    $("confirmBarcodeSave").addEventListener("click", async () => {
    if (!state.pending) return;
    const record = { ...state.pending };
    const action = state.pendingAction;
    $("confirmBarcodeSave").disabled = true;
    try {
      await persistBarcodeRecord(record);
      closeDialog();
      await loadBarcodeData();
      if (action === "product") {
        state.generatedRecord = { ...record };
        $("printProductBarcode").hidden = false;
        $("printProductBarcode").disabled = false;
        toast("Barcode generated and saved. Print is now available.");
      } else {
        setForm(null); form.reset(); renderPreview("");
        toast("Barcode saved. Available quantity reduced by " + record.quantity + ".");
      }
      $("barcodeDialogTitle").textContent = "Barcode Generated Successfully";
      $("barcodeDialog").querySelector("p").textContent = "The barcode record and quantity have been saved on this device.";
      $("barcodeConfirmationSummary").innerHTML = '<div><dt>Barcode Reference</dt><dd>' + escapeHtml(record.reference) + '</dd></div><div><dt>Product</dt><dd>' + escapeHtml(record.product) + '</dd></div><div><dt>Generic Code</dt><dd>' + escapeHtml(record.genericCode) + '</dd></div><div><dt>Quantity</dt><dd>' + escapeHtml(record.quantity) + '</dd></div><div><dt>Amount</dt><dd>' + escapeHtml(money(record.amount)) + '</dd></div>';
      $("barcodeConfirmActions").hidden = true;
      $("barcodeSuccessActions").hidden = false;
      $("barcodeDialog").hidden = false;
    } catch (error) {
      toast("Barcode was not saved: " + error.message, true);
      closeDialog();
      await loadBarcodeData().catch(() => {});
    } finally { $("confirmBarcodeSave").disabled = false; }
  });
    $("cancelBarcodeSave").addEventListener("click", closeDialog);
  $("generateAnotherBarcode").addEventListener("click", () => { closeDialog(); form.reset(); setForm(null); renderPreview(""); changeScreen("generation"); });
  $("goToBarcodeGeneration").addEventListener("click", () => { closeDialog(); changeScreen("generation"); });
  $("barcodeDialog").addEventListener("click", (event) => { if (event.target === $("barcodeDialog")) closeDialog(); });
  ["barcodeSearch", "transactionCategory", "transactionStatus"].forEach((id) => $(id).addEventListener("input", renderRows));
  $("resetBarcodeFilters").addEventListener("click", () => { $("barcodeSearch").value = ""; $("transactionCategory").value = ""; $("transactionStatus").value = "all"; renderRows(); });
  $("selectedGenericCodeRows").addEventListener("click", async event => {
    const button = event.target.closest("button[data-record-action]");
    if (!button) return;
    const record = state.records.find(item => item.id === button.dataset.id);
    if (!record) return;
    if (button.dataset.recordAction === "view") { changeScreen("transaction"); showDetails(record); return; }
    if (button.dataset.recordAction === "print") { printRecord(record); return; }
    if (button.dataset.recordAction === "edit") { setForm(record); changeScreen("generation"); window.scrollTo({top:0,behavior:"smooth"}); return; }
    if (button.dataset.recordAction === "delete") {
      if (!window.confirm("Delete this barcode and restore its quantity to Generic Code stock?")) return;
      try { await deleteBarcodeRecord(record.id); state.selectedIds.delete(record.id); await loadBarcodeData(); toast("Barcode deleted and " + (Number(record.quantity) || 1) + " unit(s) restored."); }
      catch (error) { toast("Unable to delete barcode: " + error.message,true); }
    }
  });
  const genericCodeSearchButton = $("searchGenericCode");
  if (genericCodeSearchButton) genericCodeSearchButton.addEventListener("click", () => {
    const genericCodeSelect = $("genericCode");
    if (!genericCodeSelect || genericCodeSelect.disabled) return;
    genericCodeSelect.focus();
    if (typeof genericCodeSelect.showPicker === "function") {
      try { genericCodeSelect.showPicker(); } catch (_) { genericCodeSelect.click(); }
    } else {
      genericCodeSelect.click();
    }
  });
  $("genericCode").addEventListener("change", () => {
    selectedPage = 1;
    populateFromGenericCode($("genericCode").value);
  });
  $("previousGenericCodePage").addEventListener("click", () => { selectedPage = Math.max(1, selectedPage - 1); renderSelectedCodeRows(); });
  $("nextGenericCodePage").addEventListener("click", () => { selectedPage += 1; renderSelectedCodeRows(); });
  $("barcodeTransactionRows").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]"); if (!button) return;
    const record = state.records.find((item) => item.id === button.dataset.id); if (!record) return;
    const action = button.dataset.action;
    if (action === "view") showDetails(record);
    if (action === "edit") { setForm(record); changeScreen("generation"); window.scrollTo({ top: 0, behavior: "smooth" }); }
    if (action === "print") printRecord(record);
    if (action === "deactivate") {
      const next = record.status === "active" ? "inactive" : "active";
      if (!window.confirm((next === "inactive" ? "Deactivate" : "Activate") + " barcode " + record.reference + "?")) return;
      (async () => {
        try {
          const tx = db.transaction("barcode_records", "readwrite");
          const store = tx.objectStore("barcode_records");
          const current = await requestResult(store.get(record.id));
          if (!current) throw new Error("Barcode record was not found.");
          current.status = next;
          current.updatedAt = new Date().toISOString();
          store.put(current);
          await transactionDone(tx);
          record.status = next;
          renderRows(); renderSelectedCodeRows(); showDetails(record); toast("Barcode status updated.");
        } catch (error) { toast("Unable to update barcode status: " + error.message, true); }
      })();
    }
  });
  runtimeDiagnostic.update("Barcode UI event initialization", "PASS", "Form controls and delegated handlers have been initialized.");
  renderPreview(""); renderRows(); renderSelectedCodeRows(); changeScreen("generation");
  runtimeDiagnostic.update("Barcode data initialization start", "RUNNING", "Starting IndexedDB and Generic Code data loading.");
  loadBarcodeData().catch(error => {
    runtimeDiagnostic.update("Barcode data initialization", "FAILED", error && error.message ? error.message : String(error));
    console.error("FAB-12 Barcode Management runtime diagnostic:", error);
    toast("Barcode database unavailable: " + error.message, true);
  });
})();