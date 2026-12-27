(() => {
  "use strict";

  const root = document.querySelector(".supplier-content");
  if (!root || root.dataset.supplierJsReady === "true") return;
  root.dataset.supplierJsReady = "true";

  const form = root.querySelector(".supplier-form");
  const idInput = form?.querySelector(".supplier-id-field input");
  const nameInput = form?.querySelector(".supplier-name-field input");
  const mobileInput = form?.querySelector('input[type="tel"]');
  const gstInput = form?.querySelectorAll('input[type="text"]')[2];
  const addressInput = form?.querySelector("textarea");
  const saveButton = root.querySelector(".supplier-button-primary");
  const cancelButton = root.querySelector(".supplier-button-secondary");
  const searchInput = root.querySelector(".supplier-search-field input");
  const statusFilter = root.querySelector(".supplier-status-field select");
  const tbody = root.querySelector(".supplier-table tbody");
  const countNode = root.querySelector(".supplier-record-count");
  const supplierListContent = root.querySelector("#supplier-list-content");
  const supplierListToggle = root.querySelector(".supplier-list-toggle");
  if (supplierListContent && supplierListToggle) {
    supplierListContent.hidden = true;
    supplierListToggle.setAttribute("aria-expanded", "false");
    supplierListToggle.textContent = "Show Supplier List";
    supplierListToggle.addEventListener("click", () => {
      const willExpand = supplierListContent.hidden;
      supplierListContent.hidden = !willExpand;
      supplierListToggle.setAttribute("aria-expanded", String(willExpand));
      supplierListToggle.textContent = willExpand ? "Hide Supplier List" : "Show Supplier List";
    });
  }
  const note = root.querySelector(".supplier-ui-note");
  const pagination = root.querySelector(".supplier-pagination");
  const paginationSummary = pagination?.querySelector(".supplier-pagination-summary");
  const paginationPage = pagination?.querySelector(".supplier-pagination-page");
  const previousButton = pagination?.querySelector("button:first-of-type");
  const nextButton = pagination?.querySelector("button:last-of-type");

  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 3;
  const SUPPLIERS_STORE = "suppliers";
  const METADATA_STORE = "app_metadata";
  const state = { suppliers: [], editingId: null, db: null, busy: false, currentPage: 1, pageSize: 5 };

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const normalizeName = value => String(value ?? "").trim().normalize("NFKC").toLocaleLowerCase();
  let noticeTimer = null;
  const notify = (message, type = "info") => {
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
    let node = root.querySelector(".supplier-js-notice");
    if (!node) {
      node = document.createElement("p");
      node.className = "supplier-js-notice";
      node.setAttribute("role", "status");
      root.querySelector(".supplier-form-card")?.prepend(node);
    }
    node.textContent = message;
    node.dataset.type = type;
    const duration = type === "error" || type === "warning" ? 10000 : 5000;
    noticeTimer = window.setTimeout(() => {
      if (node.isConnected) node.remove();
      noticeTimer = null;
    }, duration);
  };
  const setBusy = busy => {
    state.busy = busy;
    saveButton.disabled = busy;
    cancelButton.disabled = busy || !state.editingId;
  };
  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
  const transactionDone = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
  });

  function openDatabase() {
    if (!window.FABTEXDB) return Promise.reject(new Error("Shared FABTEX database service is unavailable."));
    return window.FABTEXDB.open();
  }

  async function loadSuppliers() {
    const transaction = state.db.transaction(SUPPLIERS_STORE, "readonly");
    const result = await requestResult(transaction.objectStore(SUPPLIERS_STORE).getAll());
    await transactionDone(transaction);
    state.suppliers = result;
    state.currentPage = 1;
    render();
  }

  function readForm() {
    return {
      supplierName: nameInput.value.trim(),
      mobileNumber: mobileInput.value.trim(),
      gstNumber: gstInput.value.trim(),
      address: addressInput.value.trim()
    };
  }

  function resetForm() {
    form.reset();
    idInput.value = "Auto-generated";
    state.editingId = null;
    saveButton.textContent = "Save Supplier";
    cancelButton.disabled = true;
    nameInput.focus();
  }

  function render() {
    const query = (searchInput.value || "").trim().toLocaleLowerCase();
    const filter = statusFilter.value;
    const visible = state.suppliers.filter(supplier => {
      const matchesQuery = !query ||
        supplier.supplierId.toLocaleLowerCase().includes(query) ||
        supplier.supplierName.toLocaleLowerCase().includes(query);
      const matchesStatus = filter === "All Suppliers" || supplier.status === filter;
      return matchesQuery && matchesStatus;
    }).sort((a, b) => {
      const aTime = Date.parse(a.createdAt);
      const bTime = Date.parse(b.createdAt);
      const aValid = Number.isFinite(aTime);
      const bValid = Number.isFinite(bTime);
      if (aValid && bValid && aTime !== bTime) return bTime - aTime;
      if (aValid !== bValid) return aValid ? -1 : 1;
      return String(b.supplierId).localeCompare(String(a.supplierId), undefined, { numeric: true });
    });

    const totalPages = Math.max(1, Math.ceil(visible.length / state.pageSize));
    state.currentPage = Math.min(Math.max(1, state.currentPage), totalPages);
    const pageStart = (state.currentPage - 1) * state.pageSize;
    const pageSuppliers = visible.slice(pageStart, pageStart + state.pageSize);

    tbody.replaceChildren();
    if (!pageSuppliers.length) {
      const row = document.createElement("tr");
      row.className = "supplier-empty-row";
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.innerHTML = '<span class="supplier-empty-title">No suppliers found</span><span class="supplier-empty-copy">Add a supplier or change your search and filter.</span>';
      row.append(cell);
      tbody.append(row);
    } else {
      pageSuppliers.forEach(supplier => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${escapeHtml(supplier.supplierId)}</td>
          <td>${escapeHtml(supplier.supplierName)}</td>
          <td>${escapeHtml(supplier.mobileNumber || "—")}</td>
          <td>${escapeHtml(supplier.gstNumber || "—")}</td>
          <td>${escapeHtml(supplier.address)}</td>
          <td>${escapeHtml(supplier.status)}</td>
          <td class="supplier-row-actions">
            <button type="button" class="row-action-button" data-action="view">View</button>
            <button type="button" class="row-action-button" data-action="edit">Edit</button>
            <button type="button" class="row-action-button" data-action="status">${supplier.status === "Active" ? "Set Inactive" : "Set Active"}</button>
            <button type="button" class="row-action-button delete-row-action" data-action="delete">Delete</button>
          </td>`;
        row.querySelector('[data-action="view"]').addEventListener("click", () => {
          window.alert(
            "Supplier Details\n\nSupplier ID: " + supplier.supplierId +
            "\nSupplier Name: " + supplier.supplierName +
            "\nMobile Number: " + (supplier.mobileNumber || "—") +
            "\nGST Number: " + (supplier.gstNumber || "—") +
            "\nAddress: " + supplier.address +
            "\nStatus: " + supplier.status
          );
        });
        row.querySelector('[data-action="edit"]').addEventListener("click", () => {
          state.editingId = supplier.supplierId;
          idInput.value = supplier.supplierId;
          nameInput.value = supplier.supplierName;
          mobileInput.value = supplier.mobileNumber || "";
          gstInput.value = supplier.gstNumber || "";
          addressInput.value = supplier.address;
          saveButton.textContent = "Update Supplier";
          cancelButton.disabled = false;
          nameInput.focus();
          root.querySelector(".supplier-form-card").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        row.querySelector('[data-action="status"]').addEventListener("click", async () => {
          const next = supplier.status === "Active" ? "Inactive" : "Active";
          if (!window.confirm("Change " + supplier.supplierName + " status to " + next + "?")) return;
          try {
            const transaction = state.db.transaction(SUPPLIERS_STORE, "readwrite");
            const store = transaction.objectStore(SUPPLIERS_STORE);
            const current = await requestResult(store.get(supplier.supplierId));
            if (!current) throw new Error("Supplier record not found.");
            current.status = next;
            current.updatedAt = new Date().toISOString();
            store.put(current);
            await transactionDone(transaction);
            await loadSuppliers();
            notify("Supplier status updated to " + next + ".", "success");
          } catch (error) {
            notify("Unable to update supplier status: " + error.message, "error");
          }
        });
        row.querySelector('[data-action="delete"]').addEventListener("click", async () => {
          // Purchase Entry reference checking is not integrated yet. Fail safely rather than
          // treating an unverified reference count as zero and deleting a possibly-used supplier.
          const referenceChecker = window.FABTEXPurchaseReferences;
          if (!referenceChecker || typeof referenceChecker.isSupplierInUse !== "function") {
            notify("Purchase Entry reference verification is not available yet. To protect historical transactions, this supplier cannot be deleted now. Set it to Inactive instead.", "error");
            return;
          }
          try {
            if (await referenceChecker.isSupplierInUse(supplier.supplierId)) {
              notify("This supplier is used in Purchase Entry and cannot be deleted. Set it to Inactive instead.", "error");
              return;
            }
            if (!window.confirm("Delete supplier " + supplier.supplierName + "? This action cannot be undone.")) return;
            const transaction = state.db.transaction(SUPPLIERS_STORE, "readwrite");
            transaction.objectStore(SUPPLIERS_STORE).delete(supplier.supplierId);
            await transactionDone(transaction);
            await loadSuppliers();
            notify("Supplier deleted successfully.", "success");
          } catch (error) {
            notify("Unable to verify or delete supplier: " + error.message, "error");
          }
        });
        tbody.append(row);
      });
    }
    countNode.textContent = state.suppliers.length + (state.suppliers.length === 1 ? " Supplier" : " Suppliers");
    if (paginationSummary) {
      paginationSummary.textContent = visible.length
        ? "Showing " + (pageStart + 1) + "–" + Math.min(pageStart + state.pageSize, visible.length) + " of " + visible.length + " records"
        : "Showing 0 records";
    }
    if (paginationPage) paginationPage.textContent = "Page " + state.currentPage + " of " + totalPages;
    if (previousButton) previousButton.disabled = state.currentPage <= 1;
    if (nextButton) nextButton.disabled = state.currentPage >= totalPages;
  }

  async function saveSupplier() {
    if (state.busy || !form.reportValidity()) return;
    const values = readForm();
    if (!values.supplierName || !values.address) {
      notify("Supplier Name and Address are required.", "error");
      return;
    }
    const normalizedName = normalizeName(values.supplierName);
    const duplicate = state.suppliers.find(item =>
      item.normalizedName === normalizedName && item.supplierId !== state.editingId
    );
    if (duplicate) {
      nameInput.focus();
      notify("A supplier with this name already exists. Duplicate Supplier Names are not allowed.", "error");
      return;
    }

    const isEdit = Boolean(state.editingId);
    const current = isEdit ? state.suppliers.find(item => item.supplierId === state.editingId) : null;
    if (isEdit && !current) {
      notify("The supplier record could not be found. Refresh the list and try again.", "error");
      resetForm();
      return;
    }
    const prompt = isEdit
      ? "Save changes to supplier " + current.supplierId + " — " + values.supplierName + "?"
      : "Save this new supplier?";
    if (!window.confirm(prompt)) return;

    setBusy(true);
    try {
      const transaction = state.db.transaction([SUPPLIERS_STORE, METADATA_STORE], "readwrite");
      const suppliers = transaction.objectStore(SUPPLIERS_STORE);
      const metadata = transaction.objectStore(METADATA_STORE);

      if (isEdit) {
        const stored = await requestResult(suppliers.get(state.editingId));
        if (!stored) throw new Error("Supplier record no longer exists.");
        const duplicateStored = await requestResult(suppliers.index("normalizedName").get(normalizedName));
        if (duplicateStored && duplicateStored.supplierId !== state.editingId) {
          throw new Error("A supplier with this name already exists.");
        }
        suppliers.put({
          ...stored,
          ...values,
          normalizedName,
          updatedAt: new Date().toISOString(),
          recordVersion: (stored.recordVersion || 1) + 1
        });
      } else {
        const duplicateStored = await requestResult(suppliers.index("normalizedName").get(normalizedName));
        if (duplicateStored) throw new Error("A supplier with this name already exists.");
        const counter = await requestResult(metadata.get("nextSupplierNumber"));
        const nextNumber = Math.max(5001, Number(counter?.value) || 5001);
        const supplierId = "S" + nextNumber;
        suppliers.add({
          supplierId,
          ...values,
          normalizedName,
          status: "Active",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          recordVersion: 1
        });
        metadata.put({ key: "nextSupplierNumber", value: nextNumber + 1 });
      }
      await transactionDone(transaction);
      resetForm();
      await loadSuppliers();
      notify(isEdit ? "Supplier details updated successfully." : "Supplier saved successfully.", "success");
    } catch (error) {
      notify("Unable to save supplier: " + error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function exportBackup() {
    const transaction = state.db.transaction([SUPPLIERS_STORE, METADATA_STORE], "readonly");
    const [suppliers, metadata] = await Promise.all([
      requestResult(transaction.objectStore(SUPPLIERS_STORE).getAll()),
      requestResult(transaction.objectStore(METADATA_STORE).getAll())
    ]);
    await transactionDone(transaction);
    return {
      application: "FABTEX",
      database: DB_NAME,
      schemaVersion: DB_VERSION,
      exportedAt: new Date().toISOString(),
      stores: { suppliers, app_metadata: metadata }
    };
  }

  async function restoreBackup(backup) {
    if (!backup || backup.application !== "FABTEX" || backup.database !== DB_NAME ||
        backup.schemaVersion !== DB_VERSION || !backup.stores ||
        !Array.isArray(backup.stores.suppliers) || !Array.isArray(backup.stores.app_metadata)) {
      throw new Error("Backup format or schema version is not supported.");
    }
    const seenIds = new Set();
    const seenNames = new Set();
    let highestId = 5000;
    const suppliers = backup.stores.suppliers.map(item => {
      if (!item || typeof item.supplierId !== "string" ||
          typeof item.supplierName !== "string" || !item.supplierName.trim() ||
          typeof item.address !== "string" || !item.address.trim() ||
          !["Active", "Inactive"].includes(item.status)) {
        throw new Error("Backup contains an invalid supplier record.");
      }
      const normalized = normalizeName(item.supplierName);
      if (seenIds.has(item.supplierId) || seenNames.has(normalized)) {
        throw new Error("Backup contains duplicate Supplier IDs or Names.");
      }
      seenIds.add(item.supplierId);
      seenNames.add(normalized);
      const match = /^S(\d+)$/.exec(item.supplierId);
      if (!match) throw new Error("Backup contains an invalid Supplier ID.");
      highestId = Math.max(highestId, Number(match[1]));
      return { ...item, supplierName: item.supplierName.trim(), normalizedName: normalized };
    });
    if (!window.confirm("Restore this backup? Existing Supplier Master data will be replaced.")) return false;

    const transaction = state.db.transaction([SUPPLIERS_STORE, METADATA_STORE], "readwrite");
    const supplierStore = transaction.objectStore(SUPPLIERS_STORE);
    const metadataStore = transaction.objectStore(METADATA_STORE);
    supplierStore.clear();
    metadataStore.clear();
    suppliers.forEach(item => supplierStore.add(item));
    backup.stores.app_metadata.forEach(item => {
      if (item && typeof item.key === "string" && item.key !== "nextSupplierNumber") metadataStore.put(item);
    });
    metadataStore.put({ key: "nextSupplierNumber", value: highestId + 1 });
    await transactionDone(transaction);
    await loadSuppliers();
    return true;
  }

  // Exposed for a future approved Backup & Recovery UI; no additional UI is introduced here.
  window.FABTEXSupplierDB = Object.freeze({
    exportBackup,
    restoreBackup,
    getSchemaVersion: () => DB_VERSION
  });

  form.addEventListener("submit", event => event.preventDefault());
  saveButton.disabled = false;
  cancelButton.disabled = true;
  saveButton.addEventListener("click", saveSupplier);
  cancelButton.addEventListener("click", () => {
    if (state.editingId && !window.confirm("Cancel editing this supplier? Unsaved changes will be discarded.")) return;
    resetForm();
    notify("Supplier form cleared.", "success");
  });
  searchInput.addEventListener("input", () => { state.currentPage = 1; render(); });
  statusFilter.addEventListener("change", () => { state.currentPage = 1; render(); });
  previousButton?.addEventListener("click", () => {
    if (state.currentPage > 1) { state.currentPage -= 1; render(); }
  });
  nextButton?.addEventListener("click", () => {
    state.currentPage += 1;
    render();
  });

  (async () => {
    setBusy(true);
    try {
      state.db = await openDatabase();
      await loadSuppliers();
      note.textContent = "Supplier records are stored locally on this device using IndexedDB. Supplier Management is available offline. Cloud synchronization is not enabled.";
    } catch (error) {
      saveButton.disabled = true;
      note.textContent = "Supplier data storage could not be initialized. No records can be saved until the database is available.";
      notify("Database error: " + error.message, "error");
    } finally {
      setBusy(false);
    }
  })();
})();


/* FAB-6 — Single-dropdown Product Master functionality. */
(() => {
  "use strict";
  const root = document.querySelector(".business-setup-content");
  if (!root || root.dataset.productMasterSingleReady === "true") return;
  root.dataset.productMasterSingleReady = "true";

  const typeSelect = root.querySelector("#pm-master-type");
  const nameInput = root.querySelector("#pm-master-name");
  const form = root.querySelector(".pm-single-form");
  const entryCard = root.querySelector(".pm-single-entry-card");
  const saveButton = entryCard?.querySelector(".pm-primary");
  const cancelButton = entryCard?.querySelector(".pm-secondary");
  const typeFilter = root.querySelector("#pm-master-type-filter");
  const searchInput = root.querySelector("#pm-master-search");
  const statusSelect = root.querySelector("#pm-master-status");
  const tableBody = root.querySelector(".pm-single-list-card .pm-table tbody");
  const countLabel = root.querySelector(".pm-single-list-card .product-master-count");
  const masterListContent = root.querySelector("#pm-single-list-content");
  const masterListToggle = root.querySelector(".pm-single-list-toggle");
  const stageNote = root.querySelector(".pm-single-ui .product-master-stage-note");

  const MASTER_STORE = "product_master";
  const masterTypes = ["Product", "Category", "Size", "Color", "Brand"];
  const state = {
    db: null,
    records: [],
    editingId: null,
    editingType: null,
    busy: false,
    currentType: typeSelect?.value || "Product",
    currentPage: 1,
    pageSize: 5
  };
  const normalize = value => String(value ?? "").trim().normalize("NFKC").toLocaleLowerCase();
  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
  const transactionDone = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
  });

  if (!typeSelect || !nameInput || !form || !saveButton || !cancelButton ||
      !typeFilter || !searchInput || !statusSelect || !tableBody || !countLabel) return;
  if (masterListContent && masterListToggle) {
    masterListContent.hidden = true;
    masterListToggle.setAttribute("aria-expanded", "false");
    masterListToggle.textContent = "Show Master List";
    masterListToggle.addEventListener("click", () => {
      const willExpand = masterListContent.hidden;
      masterListContent.hidden = !willExpand;
      masterListToggle.setAttribute("aria-expanded", String(willExpand));
      masterListToggle.textContent = willExpand ? "Hide Master List" : "Show Master List";
    });
  }

  let noticeNode = null;
  function showNotice(message, type = "info") {
    if (!noticeNode) {
      noticeNode = document.createElement("p");
      noticeNode.className = "pm-js-notice";
      noticeNode.setAttribute("role", type === "error" ? "alert" : "status");
      entryCard.querySelector(".product-master-card-heading")?.after(noticeNode);
    }
    noticeNode.textContent = message;
    noticeNode.dataset.type = type;
    noticeNode.setAttribute("role", type === "error" ? "alert" : "status");
  }

  function selectedStore(type = typeSelect.value) {
    return masterTypes.includes(type) ? MASTER_STORE : null;
  }

  function setBusy(busy) {
    state.busy = busy;
    saveButton.disabled = busy || !state.db;
    typeSelect.disabled = busy || state.editingId !== null;
    typeFilter.disabled = busy;
    searchInput.disabled = busy;
    statusSelect.disabled = busy;
    cancelButton.disabled = busy || (state.editingId === null && !nameInput.value.trim());
  }

  function resetForm() {
    form.reset();
    state.editingId = null;
    state.editingType = null;
    typeSelect.disabled = false;
    saveButton.textContent = "Save";
    cancelButton.disabled = true;
    if (!state.busy) saveButton.disabled = !state.db;
  }

  function appendCell(row, value, className) {
    const cell = document.createElement("td");
    if (className) cell.className = className;
    cell.textContent = value;
    row.append(cell);
    return cell;
  }

  function displayName(value) {
    const characters = Array.from(String(value ?? ""));
    if (!characters.length) return "";
    return characters[0].toLocaleUpperCase() + characters.slice(1).join("");
  }

  function ensurePaginationControls() {
    let controls = root.querySelector(".pm-single-pagination");
    if (controls) return controls;
    controls = document.createElement("div");
    controls.className = "pm-single-pagination";
    controls.setAttribute("aria-label", "Product Master list pagination");
    controls.style.cssText = "display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:14px;flex-wrap:wrap;";
    const tableWrap = root.querySelector(".pm-single-list-card .pm-table-wrap");
    tableWrap?.after(controls);
    return controls;
  }

  function render() {
    const query = normalize(searchInput.value);
    const status = statusSelect.value;
    const selectedType = typeFilter.value;
    const visible = state.records
      .filter(record => (selectedType === "All Types" || record.type === selectedType) &&
        (!query || normalize(record.name).includes(query)) &&
        (status === "All Statuses" || record.status === status))
      .sort((a, b) => {
        const aTime = Date.parse(a.createdAt);
        const bTime = Date.parse(b.createdAt);
        const aValid = Number.isFinite(aTime);
        const bValid = Number.isFinite(bTime);
        if (aValid && bValid && aTime !== bTime) return bTime - aTime;
        if (aValid !== bValid) return aValid ? -1 : 1;
        return String(a.name).localeCompare(String(b.name)) ||
          String(a.type).localeCompare(String(b.type));
      });

    const totalPages = Math.max(1, Math.ceil(visible.length / state.pageSize));
    state.currentPage = Math.min(Math.max(1, state.currentPage), totalPages);
    const pageStart = (state.currentPage - 1) * state.pageSize;
    const pageRecords = visible.slice(pageStart, pageStart + state.pageSize);

    tableBody.replaceChildren();
    if (!pageRecords.length) {
      const row = document.createElement("tr");
      row.className = "pm-empty";
      const cell = document.createElement("td");
      cell.colSpan = 4;
      const strong = document.createElement("strong");
      strong.textContent = "No records found";
      const detail = document.createElement("span");
      detail.textContent = "Records will appear here after they are added or the filters are changed.";
      cell.append(strong, detail);
      row.append(cell);
      tableBody.append(row);
    } else {
      pageRecords.forEach(record => {
        const row = document.createElement("tr");
        appendCell(row, record.type);
        appendCell(row, displayName(record.name));
        appendCell(row, record.status);
        const actions = document.createElement("td");
        actions.className = "pm-row-actions";

        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "pm-button pm-secondary";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          if (state.busy) return;
          state.editingId = record.id;
          state.editingType = record.type;
          typeSelect.value = record.type;
          typeSelect.disabled = true;
          nameInput.value = record.name;
          saveButton.textContent = "Update";
          cancelButton.disabled = false;
          nameInput.focus();
          showNotice("Editing " + record.type.toLowerCase() + " record.");
        });

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "pm-button pm-secondary";
        const nextStatus = record.status === "Active" ? "Inactive" : "Active";
        toggle.textContent = nextStatus === "Inactive" ? "Set Inactive" : "Set Active";
        toggle.addEventListener("click", () => changeStatus(record, nextStatus));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "pm-button pm-secondary";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => deleteRecord(record));

        actions.append(edit, toggle, deleteButton);
        row.append(actions);
        tableBody.append(row);
      });
    }

    countLabel.textContent = visible.length + (visible.length === 1 ? " Record" : " Records");
    const controls = ensurePaginationControls();
    controls.replaceChildren();
    const summary = document.createElement("span");
    summary.textContent = visible.length
      ? "Showing " + (pageStart + 1) + "–" + Math.min(pageStart + state.pageSize, visible.length) +
        " of " + visible.length + " records"
      : "Showing 0 records";
    summary.style.cssText = "color:#68758b;font-size:12px;";
    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "pm-button pm-secondary";
    previous.textContent = "Previous";
    previous.disabled = state.currentPage <= 1;
    previous.addEventListener("click", () => {
      if (state.currentPage > 1) { state.currentPage -= 1; render(); }
    });
    const page = document.createElement("span");
    page.textContent = "Page " + state.currentPage + " of " + totalPages;
    page.style.cssText = "color:#46536a;font-size:12px;min-width:92px;text-align:center;";
    const next = document.createElement("button");
    next.type = "button";
    next.className = "pm-button pm-secondary";
    next.textContent = "Next";
    next.disabled = state.currentPage >= totalPages;
    next.addEventListener("click", () => {
      if (state.currentPage < totalPages) { state.currentPage += 1; render(); }
    });
    controls.append(summary, previous, page, next);
  }

  async function loadRecords() {
    if (!state.db) return;
    if (!state.db.objectStoreNames.contains(MASTER_STORE)) {
      throw new Error("The product_master store is missing from FABTEX_DB. No database changes were made.");
    }
    const transaction = state.db.transaction(MASTER_STORE, "readonly");
    const completed = transactionDone(transaction);
    const records = await requestResult(transaction.objectStore(MASTER_STORE).getAll());
    await completed;
    state.records = records.filter(record => masterTypes.includes(record.type));
    state.currentPage = 1;
    render();
  }

  async function changeStatus(record, nextStatus) {
    if (state.busy) return;
    const storeName = selectedStore(record.type);
    if (!storeName) {
      showNotice("Unknown Product Type. Status was not changed.", "error");
      return;
    }
    if (!window.confirm("Change " + record.type.toLowerCase() + " '" + record.name + "' to " + nextStatus + "?")) return;
    setBusy(true);
    try {
      const transaction = state.db.transaction(MASTER_STORE, "readwrite");
      const completed = transactionDone(transaction);
      const store = transaction.objectStore(MASTER_STORE);
      const getRequest = store.get(record.id);
      getRequest.onsuccess = () => {
        const current = getRequest.result;
        if (!current) {
          transaction.abort();
          return;
        }
        store.put({ ...current, status: nextStatus, updatedAt: new Date().toISOString() });
      };
      getRequest.onerror = () => transaction.abort();
      await completed;
      await loadRecords();
      showNotice(record.type + " status updated to " + nextStatus + ".");
    } catch (error) {
      showNotice("Unable to update status: " + error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(record) {
    if (state.busy || !state.db) return;

    const storeName = selectedStore(record?.type);
    if (!storeName || record?.id === undefined || record?.id === null) {
      showNotice("Invalid Product Master record. Nothing was deleted.", "error");
      return;
    }

    const confirmation =
      "Permanently delete " + record.type.toLowerCase() + " '" + record.name +
      "'? This cannot be undone. Existing historical transaction records will be retained.";
    if (!window.confirm(confirmation)) return;

    setBusy(true);
    try {
      const transaction = state.db.transaction(storeName, "readwrite");
      const completed = transactionDone(transaction);
      const store = transaction.objectStore(storeName);
      let validationError = "";
      const getRequest = store.get(record.id);

      getRequest.onsuccess = () => {
        const current = getRequest.result;
        if (!current) {
          validationError = "The selected record no longer exists. Refresh the list and try again.";
          transaction.abort();
          return;
        }
        if (current.type !== record.type) {
          validationError = "The selected record type has changed. Nothing was deleted.";
          transaction.abort();
          return;
        }
        store.delete(record.id);
      };
      getRequest.onerror = () => {
        validationError = "Unable to read the selected Product Master record.";
        transaction.abort();
      };

      try {
        await completed;
      } catch (error) {
        throw new Error(validationError || error?.message || "The delete transaction failed.");
      }

      await loadRecords();
      showNotice(record.type + " '" + record.name + "' deleted successfully. Historical transaction data was not changed.");
    } catch (error) {
      showNotice("Unable to delete " + String(record?.type || "Product Master").toLowerCase() + ": " + error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveRecord() {
    if (state.busy || !state.db) return;
    if (!form.reportValidity()) return;

    const type = state.editingType || typeSelect.value;
    const storeName = selectedStore(type);
    const name = nameInput.value.trim();
    const normalizedName = normalize(name);
    if (!storeName || !normalizedName) {
      showNotice("Enter a valid " + type.toLowerCase() + " name.", "error");
      nameInput.focus();
      return;
    }

    const duplicate = state.records.find(record =>
      record.type === type &&
      record.normalizedName === normalizedName &&
      !(state.editingId !== null && record.id === state.editingId && record.type === type)
    );
    if (duplicate) {
      showNotice("A " + type.toLowerCase() + " with this name already exists.", "error");
      nameInput.focus();
      return;
    }

    const editingRecord = state.editingId === null
      ? null
      : state.records.find(record => record.id === state.editingId && record.type === type);
    if (state.editingId !== null && !editingRecord) {
      showNotice("The record could not be found. Reload the list and try again.", "error");
      resetForm();
      return;
    }

    const confirmation = editingRecord
      ? "Save changes to " + type.toLowerCase() + " '" + editingRecord.name + "'?"
      : "Save this new " + type.toLowerCase() + "?";
    if (!window.confirm(confirmation)) return;

    setBusy(true);
    try {
      const now = new Date().toISOString();
      const transaction = state.db.transaction(MASTER_STORE, "readwrite");
      const completed = transactionDone(transaction);
      const store = transaction.objectStore(MASTER_STORE);
      if (editingRecord) {
        const stored = await requestResult(store.get(editingRecord.id));
        if (!stored) throw new Error("The record no longer exists.");
        store.put({
          ...stored,
          type,
          name,
          normalizedName,
          updatedAt: now
        });
      } else {
        const id = window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : "pm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
        const storedName = displayName(name);
        store.add({
          id,
          type,
          name: storedName,
          normalizedName: normalize(storedName),
          status: "Active",
          createdAt: now,
          updatedAt: now
        });
      }
      await completed;
      resetForm();
      await loadRecords();
      showNotice(type + (editingRecord ? " updated" : " saved") + " successfully.");
    } catch (error) {
      const message = error?.name === "ConstraintError"
        ? "A " + type.toLowerCase() + " with this name already exists."
        : error.message;
      showNotice("Unable to save " + type.toLowerCase() + ": " + message, "error");
    } finally {
      setBusy(false);
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    saveRecord();
  });
  saveButton.addEventListener("click", saveRecord);
  cancelButton.addEventListener("click", () => {
    if (state.busy) return;
    if ((state.editingId !== null || nameInput.value.trim()) &&
        !window.confirm("Clear the current Product Master form? Unsaved changes will be discarded.")) return;
    resetForm();
    showNotice("Form cleared.");
  });
  typeSelect.addEventListener("change", () => {
    if (state.editingId !== null) {
      typeSelect.value = state.editingType || state.currentType;
      return;
    }
    state.currentType = typeSelect.value;
  });
  typeFilter.addEventListener("change", () => { state.currentPage = 1; render(); });
  searchInput.addEventListener("input", () => { state.currentPage = 1; render(); });
  statusSelect.addEventListener("change", () => { state.currentPage = 1; render(); });

  (async () => {
    setBusy(true);
    try {
      if (!window.FABTEXDB || typeof window.FABTEXDB.open !== "function") {
        throw new Error("Shared FABTEX database service is unavailable.");
      }
      state.db = await window.FABTEXDB.open();
      await loadRecords();
      if (stageNote) stageNote.textContent = "Product Master data is stored locally on this device and is available offline.";
      showNotice("Product Master records loaded successfully.");
    } catch (error) {
      showNotice("Product Master could not be initialized: " + error.message, "error");
      saveButton.disabled = true;
    } finally {
      setBusy(false);
    }
  })();
})();