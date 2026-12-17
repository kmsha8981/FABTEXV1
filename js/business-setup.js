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
  const note = root.querySelector(".supplier-ui-note");

  const DB_NAME = "FABTEX_DB";
  const DB_VERSION = 1;
  const SUPPLIERS_STORE = "suppliers";
  const METADATA_STORE = "app_metadata";
  const state = { suppliers: [], editingId: null, db: null, busy: false };

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const normalizeName = value => String(value ?? "").trim().normalize("NFKC").toLocaleLowerCase();
  const notify = (message, type = "info") => {
    let node = root.querySelector(".supplier-js-notice");
    if (!node) {
      node = document.createElement("p");
      node.className = "supplier-js-notice";
      node.setAttribute("role", "status");
      root.querySelector(".supplier-form-card")?.prepend(node);
    }
    node.textContent = message;
    node.dataset.type = type;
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
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = event => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SUPPLIERS_STORE)) {
          const store = db.createObjectStore(SUPPLIERS_STORE, { keyPath: "supplierId" });
          store.createIndex("supplierName", "supplierName", { unique: false });
          store.createIndex("normalizedName", "normalizedName", { unique: true });
          store.createIndex("status", "status", { unique: false });
        }
        if (!db.objectStoreNames.contains(METADATA_STORE)) {
          db.createObjectStore(METADATA_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("Unable to open FABTEX database."));
      request.onblocked = () => reject(new Error("Database upgrade is blocked by another open FABTEX tab. Close other FABTEX tabs and retry."));
    });
  }

  async function loadSuppliers() {
    const transaction = state.db.transaction(SUPPLIERS_STORE, "readonly");
    const result = await requestResult(transaction.objectStore(SUPPLIERS_STORE).getAll());
    await transactionDone(transaction);
    state.suppliers = result.sort((a, b) => a.supplierId.localeCompare(b.supplierId, undefined, { numeric: true }));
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
    });

    tbody.replaceChildren();
    if (!visible.length) {
      const row = document.createElement("tr");
      row.className = "supplier-empty-row";
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.innerHTML = '<span class="supplier-empty-title">No suppliers found</span><span class="supplier-empty-copy">Add a supplier or change your search and filter.</span>';
      row.append(cell);
      tbody.append(row);
    } else {
      visible.forEach(supplier => {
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
            notify("Supplier status updated to " + next + ".");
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
            notify("Supplier deleted successfully.");
          } catch (error) {
            notify("Unable to verify or delete supplier: " + error.message, "error");
          }
        });
        tbody.append(row);
      });
    }
    countNode.textContent = state.suppliers.length + (state.suppliers.length === 1 ? " Supplier" : " Suppliers");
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
      notify(isEdit ? "Supplier details updated successfully." : "Supplier saved successfully.");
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
    notify("Supplier form cleared.");
  });
  searchInput.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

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


/* FAB-6 — Product Master list switching within Business Setup. */
(() => {
  "use strict";
  const root = document.querySelector(".business-setup-content");
  if (!root || root.dataset.productListsReady === "true") return;
  root.dataset.productListsReady = "true";
  const listTabs = [...root.querySelectorAll('.product-master-tabs input[type="radio"]')];
  const listPanels = [...root.querySelectorAll(".product-master-panel")];
  function updateList() {
    const selected = listTabs.find(tab => tab.checked);
    listPanels.forEach(panel => {
      panel.style.display = selected && panel.id === "panel-" + selected.id.replace("pm-", "") ? "block" : "none";
    });
  }
  listTabs.forEach(tab => tab.addEventListener("change", updateList));
  updateList();
})();

/* FAB-6 / FAB-18 — Business Setup section switcher. */
(() => {
  "use strict";
  const root = document.querySelector(".business-setup-content");
  if (!root || root.dataset.setupSwitchReady === "true") return;
  root.dataset.setupSwitchReady = "true";
  const tabs = [...root.querySelectorAll("[data-setup-view]")];
  const panels = [...root.querySelectorAll("[data-business-section]")];
  tabs.forEach(tab => tab.addEventListener("click", () => {
    const selected = tab.dataset.setupView;
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
    });
    panels.forEach(panel => { panel.hidden = panel.dataset.businessSection !== selected; });
  }));
})();


/* FAB-6 — Product Master IndexedDB CRUD for the five approved independent lists. */
(() => {
  "use strict";
  const root = document.querySelector(".business-setup-content");
  if (!root || root.dataset.productMasterJsReady === "true") return;
  root.dataset.productMasterJsReady = "true";

  const DB_NAME = "FABTEX_PRODUCT_MASTER_DB";
  const DB_VERSION = 1;
  const definitions = [
    { key: "product", store: "products", label: "Product", plural: "products", field: "Product Name", panel: "panel-product" },
    { key: "category", store: "categories", label: "Category", plural: "categories", field: "Category Name", panel: "panel-category" },
    { key: "size", store: "sizes", label: "Size", plural: "sizes", field: "Size Name", panel: "panel-size" },
    { key: "color", store: "colors", label: "Color", plural: "colors", field: "Color Name", panel: "panel-color" },
    { key: "brand", store: "brands", label: "Brand", plural: "brands", field: "Brand Name", panel: "panel-brand" }
  ];
  const state = { db: null, records: Object.fromEntries(definitions.map(item => [item.key, []])), editing: null, busy: false };
  const normalize = value => String(value ?? "").trim().normalize("NFKC").toLocaleLowerCase();
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const requestResult = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
  const transactionDone = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
  });
  function notify(key, message, type = "info") {
    const panel = root.querySelector("#panel-" + key);
    let node = panel.querySelector(".pm-js-notice");
    if (!node) {
      node = document.createElement("p");
      node.className = "pm-js-notice";
      node.setAttribute("role", "status");
      panel.querySelector(".product-master-card")?.prepend(node);
    }
    node.textContent = message;
    node.dataset.type = type;
  }
  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB is not available in this browser."));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        definitions.forEach(item => {
          if (!db.objectStoreNames.contains(item.store)) {
            const store = db.createObjectStore(item.store, { keyPath: "id" });
            store.createIndex("normalizedName", "normalizedName", { unique: true });
            store.createIndex("status", "status", { unique: false });
          }
        });
        if (!db.objectStoreNames.contains("metadata")) db.createObjectStore("metadata", { keyPath: "key" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("Unable to open Product Master database."));
      request.onblocked = () => reject(new Error("Product Master database upgrade is blocked. Close other FABTEX tabs and retry."));
    });
  }
  async function loadAll() {
    for (const item of definitions) {
      const transaction = state.db.transaction(item.store, "readonly");
      state.records[item.key] = await requestResult(transaction.objectStore(item.store).getAll());
      await transactionDone(transaction);
      render(item);
    }
  }
  function setBusy(busy) {
    state.busy = busy;
    definitions.forEach(item => {
      const panel = root.querySelector("#" + item.panel);
      const save = panel.querySelector(".pm-primary");
      const cancel = panel.querySelector(".pm-secondary");
      if (save) save.disabled = busy;
      if (cancel) cancel.disabled = busy || !state.editing || state.editing.key !== item.key;
    });
  }
  function resetForm(item) {
    const panel = root.querySelector("#" + item.panel);
    panel.querySelector(".product-master-form")?.reset();
    state.editing = null;
    panel.querySelector(".pm-primary").textContent = "Save " + item.label;
    panel.querySelector(".pm-secondary").disabled = true;
  }
  function render(item) {
    const panel = root.querySelector("#" + item.panel);
    if (!panel) return;
    const query = (panel.querySelector('input[type="search"]')?.value || "").trim().toLocaleLowerCase();
    const filter = panel.querySelector("select")?.value || "All Statuses";
    const visible = state.records[item.key].filter(record =>
      (!query || record.name.toLocaleLowerCase().includes(query)) &&
      (filter === "All Statuses" || record.status === filter)
    );
    const tbody = panel.querySelector(".pm-table tbody");
    tbody.replaceChildren();
    if (!visible.length) {
      const row = document.createElement("tr");
      row.className = "pm-empty";
      const cell = document.createElement("td");
      cell.colSpan = 3;
      cell.innerHTML = "<strong>No " + item.plural + " found</strong><span>Add a " + item.label.toLocaleLowerCase() + " or change your search and filter.</span>";
      row.append(cell);
      tbody.append(row);
    } else {
      visible.sort((a, b) => a.name.localeCompare(b.name)).forEach(record => {
        const row = document.createElement("tr");
        row.innerHTML = "<td>" + escapeHtml(record.name) + "</td><td>" + escapeHtml(record.status) + "</td><td class='pm-row-actions'><button type='button' class='pm-button pm-secondary' data-action='edit'>Edit</button> <button type='button' class='pm-button pm-secondary' data-action='status'>" + (record.status === "Active" ? "Set Inactive" : "Set Active") + "</button></td>";
        row.querySelector('[data-action="edit"]').addEventListener("click", () => {
          state.editing = { key: item.key, id: record.id };
          panel.querySelector(".product-master-form input").value = record.name;
          panel.querySelector(".pm-primary").textContent = "Update " + item.label;
          panel.querySelector(".pm-secondary").disabled = false;
          panel.querySelector(".product-master-form input").focus();
          panel.querySelector(".product-master-card").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        row.querySelector('[data-action="status"]').addEventListener("click", async () => {
          const next = record.status === "Active" ? "Inactive" : "Active";
          if (!window.confirm("Change " + item.label.toLocaleLowerCase() + " '" + record.name + "' to " + next + "?")) return;
          try {
            const transaction = state.db.transaction(item.store, "readwrite");
            const store = transaction.objectStore(item.store);
            const current = await requestResult(store.get(record.id));
            if (!current) throw new Error("Record not found.");
            current.status = next;
            current.updatedAt = new Date().toISOString();
            store.put(current);
            await transactionDone(transaction);
            await loadAll();
            notify(item.key, item.label + " status updated to " + next + ".");
          } catch (error) {
            notify(item.key, "Unable to update status: " + error.message, "error");
          }
        });
        tbody.append(row);
      });
    }
    panel.querySelector(".product-master-count").textContent = state.records[item.key].length + " Records";
  }
  async function save(item) {
    if (state.busy) return;
    const panel = root.querySelector("#" + item.panel);
    const form = panel.querySelector(".product-master-form");
    if (!form.reportValidity()) return;
    const input = form.querySelector("input");
    const name = input.value.trim();
    const normalizedName = normalize(name);
    if (!name) {
      notify(item.key, item.field + " is required.", "error");
      input.focus();
      return;
    }
    const editing = state.editing && state.editing.key === item.key ? state.editing : null;
    const duplicate = state.records[item.key].find(record =>
      record.normalizedName === normalizedName && (!editing || record.id !== editing.id)
    );
    if (duplicate) {
      notify(item.key, "A " + item.label.toLocaleLowerCase() + " with this name already exists.", "error");
      input.focus();
      return;
    }
    const current = editing ? state.records[item.key].find(record => record.id === editing.id) : null;
    if (editing && !current) {
      notify(item.key, "The record could not be found. Refresh the list and try again.", "error");
      resetForm(item);
      return;
    }
    if (!window.confirm(editing ? "Save changes to " + item.label.toLocaleLowerCase() + " '" + current.name + "'?" : "Save this new " + item.label.toLocaleLowerCase() + "?")) return;
    setBusy(true);
    try {
      const transaction = state.db.transaction(item.store, "readwrite");
      const store = transaction.objectStore(item.store);
      if (editing) {
        const stored = await requestResult(store.get(editing.id));
        if (!stored) throw new Error("Record no longer exists.");
        const duplicateStored = await requestResult(store.index("normalizedName").get(normalizedName));
        if (duplicateStored && duplicateStored.id !== editing.id) throw new Error("A record with this name already exists.");
        store.put({ ...stored, name, normalizedName, updatedAt: new Date().toISOString() });
      } else {
        const duplicateStored = await requestResult(store.index("normalizedName").get(normalizedName));
        if (duplicateStored) throw new Error("A record with this name already exists.");
        const id = window.crypto?.randomUUID ? window.crypto.randomUUID() : "pm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
        store.add({ id, name, normalizedName, status: "Active", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      }
      await transactionDone(transaction);
      resetForm(item);
      await loadAll();
      notify(item.key, item.label + (editing ? " updated" : " saved") + " successfully.");
    } catch (error) {
      notify(item.key, "Unable to save " + item.label.toLocaleLowerCase() + ": " + error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function exportBackup() {
    const stores = {};
    for (const item of definitions) {
      const transaction = state.db.transaction(item.store, "readonly");
      stores[item.store] = await requestResult(transaction.objectStore(item.store).getAll());
      await transactionDone(transaction);
    }
    const metadataTx = state.db.transaction("metadata", "readonly");
    stores.metadata = await requestResult(metadataTx.objectStore("metadata").getAll());
    await transactionDone(metadataTx);
    return { application: "FABTEX", database: DB_NAME, schemaVersion: DB_VERSION, exportedAt: new Date().toISOString(), stores };
  }
  async function restoreBackup(backup) {
    if (!backup || backup.application !== "FABTEX" || backup.database !== DB_NAME || backup.schemaVersion !== DB_VERSION || !backup.stores) {
      throw new Error("Product Master backup format or schema version is not supported.");
    }
    for (const item of definitions) {
      if (!Array.isArray(backup.stores[item.store])) throw new Error("Backup is missing " + item.store + ".");
      const ids = new Set();
      const names = new Set();
      backup.stores[item.store].forEach(record => {
        const normalized = normalize(record?.name);
        if (!record || typeof record.id !== "string" || !normalized || !["Active", "Inactive"].includes(record.status) || ids.has(record.id) || names.has(normalized)) {
          throw new Error("Backup contains invalid or duplicate records in " + item.store + ".");
        }
        ids.add(record.id);
        names.add(normalized);
      });
    }
    if (!window.confirm("Restore Product Master backup? Existing Product Master records will be replaced.")) return false;
    const storeNames = [...definitions.map(item => item.store), "metadata"];
    const transaction = state.db.transaction(storeNames, "readwrite");
    storeNames.forEach(name => transaction.objectStore(name).clear());
    definitions.forEach(item => backup.stores[item.store].forEach(record => {
      transaction.objectStore(item.store).add({ ...record, normalizedName: normalize(record.name) });
    }));
    (Array.isArray(backup.stores.metadata) ? backup.stores.metadata : []).forEach(record => {
      if (record && typeof record.key === "string") transaction.objectStore("metadata").put(record);
    });
    await transactionDone(transaction);
    await loadAll();
    return true;
  }

  definitions.forEach(item => {
    const panel = root.querySelector("#" + item.panel);
    const form = panel.querySelector(".product-master-form");
    const saveButton = panel.querySelector(".pm-primary");
    const cancelButton = panel.querySelector(".pm-secondary");
    const search = panel.querySelector('input[type="search"]');
    const filter = panel.querySelector("select");
    saveButton.disabled = true;
    cancelButton.disabled = true;
    form.addEventListener("submit", event => { event.preventDefault(); save(item); });
    saveButton.disabled = false;
    saveButton.addEventListener("click", () => save(item));
    cancelButton.addEventListener("click", () => {
      if (state.editing?.key === item.key && !window.confirm("Cancel editing? Unsaved changes will be discarded.")) return;
      resetForm(item);
    });
    search.addEventListener("input", () => render(item));
    filter.addEventListener("change", () => render(item));
  });

  window.FABTEXProductMasterDB = Object.freeze({
    exportBackup,
    restoreBackup,
    getSchemaVersion: () => DB_VERSION,
    getActive: async key => {
      const item = definitions.find(entry => entry.key === key);
      if (!item) throw new Error("Unknown Product Master list.");
      const transaction = state.db.transaction(item.store, "readonly");
      const records = await requestResult(transaction.objectStore(item.store).getAll());
      await transactionDone(transaction);
      return records.filter(record => record.status === "Active");
    }
  });

  (async () => {
    try {
      state.db = await openDatabase();
      await loadAll();
      definitions.forEach(item => notify(item.key, "Product Master data is stored locally on this device using IndexedDB. Available offline."));
    } catch (error) {
      definitions.forEach(item => {
        const panel = root.querySelector("#" + item.panel);
        panel.querySelector(".pm-primary").disabled = true;
        notify(item.key, "Product Master storage could not be initialized: " + error.message, "error");
      });
    }
  })();
})();
