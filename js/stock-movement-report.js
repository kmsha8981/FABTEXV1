(() => {
  "use strict";

  const root = document.querySelector(".stock-report-content");
  if (!root || root.dataset.stockReportReady === "true") return;
  root.dataset.stockReportReady = "true";

  // FAB-28: invalidate pending report work when the shared module container navigates away.
  let disposed = false;
  const cleanup = () => {
    disposed = true;
    if (window.__FABTEX_STOCK_REPORT_CLEANUP === cleanup) {
      delete window.__FABTEX_STOCK_REPORT_CLEANUP;
    }
  };
  window.__FABTEX_STOCK_REPORT_CLEANUP = cleanup;
  const isActive = () => !disposed && root.isConnected && root.classList.contains("stock-report-content");

  const $ = selector => root.querySelector(selector);
  const state = {
    sources: null,
    rows: [],
    filteredRows: [],
    sortKey: "genericCode",
    sortDirection: "asc",
    selectedCode: null
  };

  const requiredStores = [
    "purchase_transactions",
    "opening_stock_transactions",
    "barcode_records",
    "sales_transactions",
    "generic_code_balances"
  ];

  const quantity = value => {
    if (value === null || value === undefined || value === "") return NaN;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const displayQty = value => Number.isFinite(Number(value))
    ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 }).format(Number(value))
    : "—";

  const dateText = value => {
    const raw = String(value ?? "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "—";
  };

  function notify(message, isError = false) {
    let node = $(".stock-report-notice");
    if (!node) {
      node = document.createElement("p");
      node.className = "stock-report-notice";
      node.setAttribute("role", "status");
      $(".stock-report-heading").insertAdjacentElement("afterend", node);
    }
    node.textContent = message;
    node.dataset.type = isError ? "error" : "info";
  }

  function openExistingDatabaseReadOnly() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window) || typeof indexedDB.databases !== "function") {
        reject(new Error("Safe IndexedDB database listing is unavailable in this browser. The report stopped without opening or creating a database."));
        return;
      }
      indexedDB.databases().then(databases => {
        const existing = databases.find(item => item.name === "FABTEX_DB");
        if (!existing) throw new Error("The existing FABTEX_DB database was not found. No database was created.");
        if (Number(existing.version) !== 9) {
          throw new Error("FABTEX_DB version " + existing.version + " is not the verified version 9. The report stopped without upgrading it.");
        }
        return new Promise((resolveOpen, rejectOpen) => {
          const request = indexedDB.open("FABTEX_DB");
          request.onupgradeneeded = () => {
            try { request.transaction.abort(); } catch (_) {}
            rejectOpen(new Error("The database attempted an upgrade during report access. The report aborted to protect existing data."));
          };
          request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => db.close();
            if (db.version !== 9) {
              db.close();
              rejectOpen(new Error("FABTEX_DB changed during report access. Expected version 9; found version " + db.version + ". The report stopped without modifying the database."));
              return;
            }
            const missing = requiredStores.filter(name => !db.objectStoreNames.contains(name));
            if (missing.length) {
              db.close();
              rejectOpen(new Error("Required report stores are missing: " + missing.join(", ") + ". No report data was read."));
              return;
            }
            resolveOpen(db);
          };
          request.onerror = () => rejectOpen(request.error || new Error("Unable to open the existing database in read-only mode."));
          request.onblocked = () => rejectOpen(new Error("Another FABTEX tab is blocking read-only access. Close other tabs and retry."));
        });
      }).then(resolve, reject);
    });
  }

  function readAllStores(db) {
    const missing = requiredStores.filter(name => !db.objectStoreNames.contains(name));
    if (missing.length) {
      db.close();
      throw new Error("Required report stores are missing: " + missing.join(", ") + ". No partial report was displayed.");
    }
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction(requiredStores, "readonly"); }
      catch (error) { db.close(); reject(error); return; }
      const requests = {};
      requiredStores.forEach(name => { requests[name] = tx.objectStore(name).getAll(); });
      tx.oncomplete = () => {
        const result = {};
        requiredStores.forEach(name => { result[name] = requests[name].result || []; });
        db.close();
        resolve(result);
      };
      tx.onabort = tx.onerror = () => {
        const error = tx.error || new Error("IndexedDB read failed. No partial reconciliation was displayed.");
        db.close();
        reject(error);
      };
      requiredStores.forEach(name => {
        requests[name].onerror = () => {
          try { tx.abort(); } catch (_) {}
        };
      });
    });
  }

  function buildReport(data) {
    const groups = new Map();
    const barcodeByReference = new Map();
    const salesByReference = new Map();
    const globalExceptions = [];

    const groupFor = code => {
      const key = String(code || "").trim();
      if (!key) return null;
      if (!groups.has(key)) groups.set(key, {
        genericCode: key, purchaseQty: 0, openingQty: 0, saleQty: 0,
        activeRemainingQty: 0, inactiveRemainingQty: 0, unallocatedQty: 0,
        oversoldQty: 0, difference: 0, exceptions: [], movements: []
      });
      return groups.get(key);
    };

    const addException = (group, reason, movement) => {
      const entry = { reason, ...(movement || {}) };
      if (group) group.exceptions.push(entry);
      else globalExceptions.push(entry);
    };

    data.purchase_transactions.forEach(record => {
      (record.items || []).forEach((item, index) => {
        const code = String(item.genericCode || "").trim();
        const group = groupFor(code);
        const qty = quantity(item.quantity);
        const movement = {
          type: "Purchase", documentNo: record.poNumber || record.id || "—",
          date: dateText(record.purchaseDate), barcode: "", barcodeStatus: "", quantity: qty,
          genericCode: code
        };
        if (!group) { addException(null, "Purchase item has no Generic Code.", movement); return; }
        if (!Number.isFinite(qty) || qty <= 0) addException(group, "Invalid or non-positive Purchase quantity.", movement);
        else group.purchaseQty += qty;
        if (movement.date === "—") addException(group, "Missing required Purchase Date.", movement);
        group.movements.push(movement);
      });
    });

    data.opening_stock_transactions
      .filter(record => (record.status || "Active") === "Active")
      .forEach(record => {
        (record.items || []).forEach(item => {
          const code = String(item.genericCode || "").trim();
          const group = groupFor(code);
          const qty = quantity(item.quantity);
          const movement = {
            type: "Opening Stock", documentNo: record.openingStockNo || record.id || "—",
            date: dateText(record.openingStockDate), barcode: "", barcodeStatus: "", quantity: qty,
            genericCode: code
          };
          if (!group) { addException(null, "Active Opening Stock item has no Generic Code.", movement); return; }
          if (!Number.isFinite(qty) || qty <= 0) addException(group, "Invalid or non-positive Opening Stock quantity.", movement);
          else group.openingQty += qty;
          if (movement.date === "—") addException(group, "Missing required Opening Stock Date.", movement);
          group.movements.push(movement);
        });
      });

    data.barcode_records.forEach(record => {
      const reference = String(record.reference || "").trim();
      const code = String(record.genericCode || "").trim();
      const group = groupFor(code);
      const qty = quantity(record.quantity === undefined || record.quantity === null || record.quantity === "" ? 1 : record.quantity);
      const status = String(record.status || "");
      const movement = {
        type: "Barcode Record", documentNo: reference || record.id || "—",
        date: "—", barcode: reference, barcodeStatus: status || "Unknown", quantity: qty,
        genericCode: code
      };
      if (!reference) addException(group, "Barcode Record has no Barcode reference.", movement);
      else if (barcodeByReference.has(reference)) {
        addException(group, "Duplicate/ambiguous Barcode reference: " + reference + ".", movement);
        addException(barcodeByReference.get(reference).group, "Duplicate/ambiguous Barcode reference: " + reference + ".");
      } else barcodeByReference.set(reference, { record, group, qty, status, movement });
      if (!group) { addException(null, "Barcode Record has no Generic Code.", movement); return; }
      if (!Number.isFinite(qty) || qty <= 0) addException(group, "Invalid or non-positive Barcode quantity.", movement);
      else if (status === "active") group.activeRemainingQty += qty;
      else {
        group.inactiveRemainingQty += qty;
        addException(group, "Inactive or unrecognized Barcode status: " + (status || "missing") + ".", movement);
      }
      group.movements.push(movement);
    });

    data.sales_transactions.forEach(record => {
      (record.items || []).forEach(item => {
        const reference = String(item.barcode || "").trim();
        const code = String(item.genericCode || "").trim();
        const qty = quantity(item.quantity);
        const movement = {
          type: "Barcode-linked Sale", documentNo: record.salesNo || record.id || "—",
          date: dateText(record.date), barcode: reference, barcodeStatus: "",
          quantity: qty, genericCode: code
        };
        if (!reference) return;
        const barcode = barcodeByReference.get(reference);
        if (!barcode) {
          addException(groupFor(code), "Sales item Barcode reference has no matching Barcode Record: " + reference + ".", movement);
          return;
        }
        if (!Number.isFinite(qty) || qty <= 0) {
          addException(barcode.group || groupFor(code), "Invalid or non-positive Barcode-linked Sales quantity.", movement);
          return;
        }
        movement.barcodeStatus = barcode.status || "Unknown";
        if (!salesByReference.has(reference)) salesByReference.set(reference, []);
        salesByReference.get(reference).push({ qty, movement, genericCode: code });
      });
    });

    salesByReference.forEach((sales, reference) => {
      const barcode = barcodeByReference.get(reference);
      if (!barcode || !barcode.group) return;
      const totalSales = sales.reduce((sum, item) => sum + item.qty, 0);
      barcode.group.saleQty += totalSales;
      sales.forEach(item => {
        barcode.group.movements.push(item.movement);
        if (item.movement.date === "—") addException(barcode.group, "Missing required Sales Date.", item.movement);
        if (item.genericCode && item.genericCode !== barcode.group.genericCode) {
          addException(barcode.group, "Sales Generic Code differs from the matched Barcode Record Generic Code.", item.movement);
        }
      });
      if (Number.isFinite(barcode.qty) && barcode.qty > 0) {
        const remaining = barcode.qty - totalSales;
        if (remaining < 0) {
          barcode.group.oversoldQty += Math.abs(remaining);
          addException(barcode.group, "Negative remaining quantity for Barcode " + reference + ".", barcode.movement);
        }
        if (barcode.status === "active") barcode.group.activeRemainingQty -= totalSales;
        else barcode.group.inactiveRemainingQty -= totalSales;
      }
    });

    const balanceCodes = new Set();
    data.generic_code_balances.forEach(record => {
      const code = String(record.genericCode || "").trim();
      if (code) balanceCodes.add(code);
      const group = groupFor(code);
      const qty = quantity(record.availableQuantity);
      if (!group) { addException(null, "Generic Code balance has no Generic Code."); return; }
      if (!Number.isFinite(qty) || qty < 0) addException(group, "Invalid or negative Unallocated Generic Code quantity.");
      else group.unallocatedQty = qty;
    });

    groups.forEach(group => {
      if (!balanceCodes.has(group.genericCode)) {
        addException(group, "No persisted Generic Code balance record was found.");
      }
      group.difference = group.purchaseQty + group.openingQty - group.saleQty
        - group.activeRemainingQty - group.inactiveRemainingQty - group.unallocatedQty
        - group.oversoldQty;
      if (Math.abs(group.difference) < 0.0000001) group.difference = 0;
      group.status = group.exceptions.length ? "Exception" : group.difference === 0 ? "Balanced" : "Mismatch";
    });

    return { rows: [...groups.values()].sort((a, b) => a.genericCode.localeCompare(b.genericCode)), globalExceptions };
  }

  function movementMatchesFilters(movement) {
    const from = $("#filter-from-date").value;
    const to = $("#filter-to-date").value;
    const status = $("#filter-barcode-status").value;
    if (from && (movement.date === "—" || movement.date < from)) return false;
    if (to && (movement.date === "—" || movement.date > to)) return false;
    if (status !== "All" && (movement.type === "Barcode Record" || movement.type === "Barcode-linked Sale")
      && movement.barcodeStatus.toLowerCase() !== status.toLowerCase()) return false;
    return true;
  }

  function applyFilters() {
    const generic = $("#filter-generic-code").value.trim().toLowerCase();
    state.filteredRows = state.rows.filter(row => !generic || row.genericCode.toLowerCase().includes(generic));
    render();
  }

  function visibleMovements(row) {
    return row.movements.filter(movementMatchesFilters);
  }

  function renderSummary(rows) {
    const totals = rows.reduce((sum, row) => {
      sum.purchase += row.purchaseQty; sum.opening += row.openingQty; sum.sales += row.saleQty;
      sum.active += row.activeRemainingQty; sum.inactive += row.inactiveRemainingQty;
      sum.unallocated += row.unallocatedQty; sum.difference += row.difference;
      return sum;
    }, { purchase: 0, opening: 0, sales: 0, active: 0, inactive: 0, unallocated: 0, difference: 0 });
    const values = [
      totals.purchase, totals.opening, totals.sales, totals.active, totals.inactive,
      totals.unallocated, totals.difference
    ];
    $(".reconciliation-grid").querySelectorAll(".metric-card strong").forEach((node, index) => {
      node.textContent = displayQty(values[index]);
    });
    const exceptionCount = rows.filter(row => row.status === "Exception").length;
    const mismatchCount = rows.filter(row => row.status === "Mismatch").length;
    const status = exceptionCount ? "Exception (" + exceptionCount + ")"
      : mismatchCount ? "Mismatch (" + mismatchCount + ")" : "Balanced";
    $(".metric-status").textContent = rows.length ? status : "No records";
    const pill = $(".status-pill");
    pill.textContent = rows.length ? status : "No records";
    pill.className = "status-pill " + (exceptionCount ? "status-exception" : mismatchCount ? "status-mismatch" : "status-balanced");
    const activeFilters = [];
    const genericFilter = $("#filter-generic-code").value.trim();
    if (genericFilter) activeFilters.push("Generic Code: " + genericFilter);
    if ($("#filter-from-date").value || $("#filter-to-date").value) activeFilters.push("Date range");
    if ($("#filter-barcode-status").value !== "All") activeFilters.push("Barcode: " + $("#filter-barcode-status").value);
    $(".result-count").textContent = rows.length + (rows.length === 1 ? " record" : " records")
      + (activeFilters.length ? " · Filters: " + activeFilters.join(", ") : " · All Generic Codes");
  }

  function renderTable(rows) {
    const sorted = [...rows].sort((a, b) => {
      const left = a[state.sortKey], right = b[state.sortKey];
      const result = typeof left === "number" && typeof right === "number"
        ? left - right : String(left ?? "").localeCompare(String(right ?? ""));
      return state.sortDirection === "asc" ? result : -result;
    });
    const body = $(".table-scroll tbody");
    body.replaceChildren();
    if (!sorted.length) {
      const row = document.createElement("tr"); row.className = "empty-state-row";
      const cell = document.createElement("td"); cell.colSpan = 11;
      cell.innerHTML = '<div class="empty-state"><strong>No stock movement records found for the selected filters.</strong></div>';
      row.appendChild(cell); body.appendChild(row); return;
    }
    sorted.forEach((item, index) => {
      const row = document.createElement("tr");
      const values = [index + 1, item.genericCode, displayQty(item.purchaseQty), displayQty(item.openingQty),
        displayQty(item.saleQty), displayQty(item.activeRemainingQty), displayQty(item.inactiveRemainingQty),
        displayQty(item.unallocatedQty), displayQty(item.difference), item.status];
      values.forEach((value, cellIndex) => {
        const cell = document.createElement("td");
        cell.textContent = String(value);
        if (cellIndex === 9) cell.className = "status-cell status-" + item.status.toLowerCase();
        row.appendChild(cell);
      });
      const actionCell = document.createElement("td");
      const button = document.createElement("button");
      button.type = "button"; button.className = "report-button report-button-secondary detail-action";
      button.textContent = "View Details";
      button.addEventListener("click", () => renderDetails(item));
      actionCell.appendChild(button); row.appendChild(actionCell); body.appendChild(row);
    });
  }

  function renderDetails(item) {
    state.selectedCode = item.genericCode;
    const panel = $(".detail-card");
    panel.querySelectorAll("h3,.detail-empty,.detail-table-scroll,.exception-list,.selected-code-heading").forEach(node => node.remove());
    const filtered = visibleMovements(item);
    const intro = panel.querySelector(".section-heading");
    const heading = document.createElement("p");
    heading.className = "selected-code-heading";
    heading.textContent = "Generic Code: " + item.genericCode + " · " + item.status;
    intro.insertAdjacentElement("afterend", heading);

    ["Purchase", "Opening Stock", "Barcode Record", "Barcode-linked Sale"].forEach(type => {
      const matches = filtered.filter(movement => movement.type === type);
      const title = document.createElement("h3");
      title.textContent = type + " (" + matches.length + ")";
      panel.appendChild(title);
      if (!matches.length) {
        const empty = document.createElement("p");
        empty.className = "detail-empty";
        empty.textContent = "No records in this section for the selected filters.";
        panel.appendChild(empty);
        return;
      }
      const wrap = document.createElement("div");
      wrap.className = "detail-table-scroll";
      const table = document.createElement("table");
      table.innerHTML = "<thead><tr><th>Source Type</th><th>Transaction / Document No.</th><th>Date</th><th>Barcode</th><th>Barcode Status</th><th>Quantity</th></tr></thead>";
      const tbody = document.createElement("tbody");
      matches.forEach(movement => {
        const tr = document.createElement("tr");
        [movement.type, movement.documentNo, movement.date, movement.barcode || "—", movement.barcodeStatus || "—", displayQty(movement.quantity)]
          .forEach(value => { const td = document.createElement("td"); td.textContent = String(value); tr.appendChild(td); });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      panel.appendChild(wrap);
    });

    if (item.exceptions.length) {
      const exceptionTitle = document.createElement("h3");
      exceptionTitle.textContent = "Exceptions (" + item.exceptions.length + ")";
      panel.appendChild(exceptionTitle);
      const list = document.createElement("ul");
      list.className = "exception-list";
      item.exceptions.forEach(exception => {
        const li = document.createElement("li");
        li.textContent = exception.reason;
        list.appendChild(li);
      });
      panel.appendChild(list);
    }
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function render() {
    renderSummary(state.filteredRows);
    renderTable(state.filteredRows);
    if (state.selectedCode) {
      const selected = state.filteredRows.find(row => row.genericCode === state.selectedCode);
      if (selected) renderDetails(selected);
    }
  }

  async function load() {
    if (!isActive()) return;
    const apply = $(".filter-actions .report-button-primary");
    if (!apply) return;
    apply.disabled = true;
    try {
      notify("Reading existing stock records in read-only mode…");
      const db = await openExistingDatabaseReadOnly();
      if (!isActive()) {
        db.close();
        return;
      }
      const data = await readAllStores(db);
      if (!isActive()) return;
      const report = buildReport(data);
      state.sources = data;
      state.rows = report.rows;
      state.filteredRows = report.rows;
      state.globalExceptions = report.globalExceptions;
      enableExport(true);
      applyFilters();
      const global = report.globalExceptions.length;
      const globalReasons = report.globalExceptions.map(item => item.reason).filter(Boolean);
      notify("Read-only report loaded. " + state.rows.length + " Generic Code records reviewed." +
        (global ? " Source-level exceptions: " + globalReasons.join(" ") : ""));
    } catch (error) {
      if (!isActive()) return;
      console.error("FAB-28 Stock Movement Report read failed:", error);
      state.sources = null; state.rows = []; state.filteredRows = [];
      enableExport(false);
      render();
      notify(error.message || "Unable to read stock movement records. Retry the report.", true);
    } finally {
      if (isActive()) apply.disabled = false;
    }
  }

  $(".filter-actions .report-button-primary").addEventListener("click", () => {
    const from = $("#filter-from-date").value, to = $("#filter-to-date").value;
    if (from && to && from > to) {
      notify("From Date cannot be later than To Date.", true);
      $("#filter-from-date").focus(); return;
    }
    state.selectedCode = null;
    load().then(() => {
      if (isActive() && (from || to)) notify("Date filter applies to movement details. Reconciliation values show current persisted balances; historical closing balance is not available from current records.");
    });
  });

  $(".filter-actions .report-button-secondary").addEventListener("click", () => {
    $("#filter-generic-code").value = "";
    $("#filter-from-date").value = "";
    $("#filter-to-date").value = "";
    $("#filter-barcode-status").value = "All";
    state.selectedCode = null;
    if (state.sources) applyFilters(); else load();
  });

  $(".table-scroll thead").addEventListener("click", event => {
    const cell = event.target.closest("th");
    if (!cell) return;
    const keys = ["", "genericCode", "purchaseQty", "openingQty", "saleQty", "activeRemainingQty",
      "inactiveRemainingQty", "unallocatedQty", "difference", "status", ""];
    const key = keys[cell.cellIndex];
    if (!key) return;
    if (state.sortKey === key) state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    else { state.sortKey = key; state.sortDirection = "asc"; }
    renderTable(state.filteredRows);
  });

  $("#filter-generic-code").addEventListener("keydown", event => {
    if (event.key === "Enter") $(".filter-actions .report-button-primary").click();
  });


  function exportRows() {
    return [...state.filteredRows].sort((a,b) => {
      const left=a[state.sortKey], right=b[state.sortKey];
      const result=typeof left==="number"&&typeof right==="number"?left-right:String(left??"").localeCompare(String(right??""));
      return state.sortDirection==="asc"?result:-result;
    });
  }
  function exportDataSets() {
    const rows=exportRows();
    const summary=[["No.","Generic Code","Purchase Qty","Opening Qty","Barcode-linked Sale Qty","Active Remaining Barcode Qty","Inactive Remaining Barcode Qty","Unallocated Generic Code Qty","Reconciliation Difference","Status","Action"]];
    const details=[["Generic Code","Source Type","Transaction / Document No.","Date","Barcode","Barcode Status","Quantity"]];
    const exceptions=[["Generic Code","Exception"]];
    rows.forEach((row,index)=>{
      summary.push([index+1,row.genericCode,row.purchaseQty,row.openingQty,row.saleQty,row.activeRemainingQty,row.inactiveRemainingQty,row.unallocatedQty,row.difference,row.status,"View Details"]);
      visibleMovements(row).forEach(m=>details.push([row.genericCode,m.type,m.documentNo,m.date,m.barcode||"",m.barcodeStatus||"",m.quantity]));
      row.exceptions.forEach(e=>exceptions.push([row.genericCode,e.reason]));
    });
    state.globalExceptions.forEach(e=>exceptions.push(["",e.reason]));
    return {summary,details,exceptions};
  }
  function csvText(rows) {
    return "\uFEFF"+rows.map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
  }
  function downloadFile(name,content,type) {
    const url=URL.createObjectURL(new Blob([content],{type}));
    const a=document.createElement("a");a.href=url;a.download=name;a.style.display="none";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function xmlEscape(value) { return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;"); }
  function colName(n) { let s="";while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s; }
  function worksheetXml(rows) {
    const body=rows.map((row,r)=>'<row r="'+(r+1)+'">'+row.map((v,c)=>{
      const ref=colName(c+1)+(r+1);
      return typeof v==="number"&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEscape(v)+'</t></is></c>';
    }).join("")+'</row>').join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+body+'</sheetData></worksheet>';
  }
  function crc32(bytes) {
    let crc=-1;for(let i=0;i<bytes.length;i++){crc^=bytes[i];for(let j=0;j<8;j++)crc=(crc>>>1)^(crc&1?0xEDB88320:0);}
    return (crc^-1)>>>0;
  }
  function makeZip(files) {
    const enc=new TextEncoder(),locals=[],centrals=[];let offset=0;
    const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
    files.forEach(file=>{
      const name=enc.encode(file.name),data=enc.encode(file.data),crc=crc32(data);
      const local=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...name,...data]);
      locals.push(local);
      const central=new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...name]);
      centrals.push(central);offset+=local.length;
    });
    const centralSize=centrals.reduce((n,p)=>n+p.length,0);
    const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(centralSize),...u32(offset),...u16(0)]);
    return new Blob([...locals,...centrals,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  function excelWorkbook(data) {
    const sheets=[{name:"Summary",rows:data.summary},{name:"Details",rows:data.details},{name:"Exceptions",rows:data.exceptions}];
    const files=[
      {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>'},
      {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
      {name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+s.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>'},
      {name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'</Relationships>'}
    ];
    sheets.forEach((s,i)=>files.push({name:"xl/worksheets/sheet"+(i+1)+".xml",data:worksheetXml(s.rows)}));
    return makeZip(files);
  }
  function enableExport(enabled) { ["#export-csv","#export-excel"].forEach(id=>{const b=$(id);if(b)b.disabled=!enabled;}); }
  $("#export-csv").addEventListener("click",()=>{
    if(!state.sources)return;const data=exportDataSets();
    downloadFile("FABTEX-Stock-Movement-Summary.csv",csvText(data.summary),"text/csv;charset=utf-8");
    setTimeout(()=>downloadFile("FABTEX-Stock-Movement-Details.csv",csvText(data.details),"text/csv;charset=utf-8"),250);
    setTimeout(()=>downloadFile("FABTEX-Stock-Movement-Exceptions.csv",csvText(data.exceptions),"text/csv;charset=utf-8"),500);
    notify("CSV export prepared: Summary, Details and Exceptions.");
  });
  $("#export-excel").addEventListener("click",()=>{
    if(!state.sources)return;const blob=excelWorkbook(exportDataSets()),url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="FABTEX-Stock-Movement-Report.xlsx";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);notify("Excel workbook exported with Summary, Details and Exceptions sheets.");
  });

  load();
})();