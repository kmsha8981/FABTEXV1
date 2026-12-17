(() => {
  "use strict";

  const root = document.querySelector(".supplier-content");
  if (!root || root.dataset.supplierJsReady === "true") return;
  root.dataset.supplierJsReady = "true";

  const form = root.querySelector(".supplier-form");
  const idInput = form?.querySelector(".supplier-id-field input");
  const nameInput = form?.querySelector(".supplier-name-field input");
  const mobileInput = form?.querySelector('input[type="tel"]');
  const gstInput = form?.querySelectorAll('input[type="text"]')[1];
  const addressInput = form?.querySelector("textarea");
  const saveButton = root.querySelector(".supplier-button-primary");
  const cancelButton = root.querySelector(".supplier-button-secondary");
  const searchInput = root.querySelector('.supplier-search-field input');
  const statusFilter = root.querySelector(".supplier-status-field select");
  const tbody = root.querySelector(".supplier-table tbody");
  const countNode = root.querySelector(".supplier-record-count");
  const note = root.querySelector(".supplier-ui-note");

  const state = { suppliers: [], nextId: 5001, editingId: null };
  const byId = id => state.suppliers.find(supplier => supplier.id === id);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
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
  const readForm = () => ({
    name: nameInput.value.trim(),
    mobile: mobileInput.value.trim(),
    gst: gstInput.value.trim(),
    address: addressInput.value.trim()
  });
  const resetForm = () => {
    form.reset();
    idInput.value = "Auto-generated";
    state.editingId = null;
    saveButton.textContent = "Save Supplier";
    cancelButton.disabled = true;
    nameInput.focus();
  };
  const render = () => {
    const query = (searchInput.value || "").trim().toLowerCase();
    const filter = statusFilter.value;
    const visible = state.suppliers.filter(supplier => {
      const matchesQuery = !query || supplier.id.toLowerCase().includes(query) || supplier.name.toLowerCase().includes(query);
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
          <td>${escapeHtml(supplier.id)}</td>
          <td>${escapeHtml(supplier.name)}</td>
          <td>${escapeHtml(supplier.mobile || "—")}</td>
          <td>${escapeHtml(supplier.gst || "—")}</td>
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
            "Supplier Details\n\nSupplier ID: " + supplier.id +
            "\nSupplier Name: " + supplier.name +
            "\nMobile Number: " + (supplier.mobile || "—") +
            "\nGST Number: " + (supplier.gst || "—") +
            "\nAddress: " + supplier.address +
            "\nStatus: " + supplier.status
          );
        });
        row.querySelector('[data-action="edit"]').addEventListener("click", () => {
          state.editingId = supplier.id;
          idInput.value = supplier.id;
          nameInput.value = supplier.name;
          mobileInput.value = supplier.mobile;
          gstInput.value = supplier.gst;
          addressInput.value = supplier.address;
          saveButton.textContent = "Update Supplier";
          cancelButton.disabled = false;
          nameInput.focus();
          root.querySelector(".supplier-form-card").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        row.querySelector('[data-action="status"]').addEventListener("click", () => {
          const next = supplier.status === "Active" ? "Inactive" : "Active";
          if (!window.confirm("Change " + supplier.name + " status to " + next + "?")) return;
          supplier.status = next;
          render();
          notify("Supplier status updated to " + next + ".");
        });
        row.querySelector('[data-action="delete"]').addEventListener("click", () => {
          if (supplier.purchaseReferences > 0) {
            notify("This supplier is used in Purchase Entry and cannot be deleted. Set the supplier to Inactive instead.", "error");
            return;
          }
          if (!window.confirm("Delete supplier " + supplier.name + "? This action cannot be undone in this session.")) return;
          state.suppliers = state.suppliers.filter(item => item.id !== supplier.id);
          render();
          notify("Supplier deleted from this browser session.");
        });
        tbody.append(row);
      });
    }
    countNode.textContent = state.suppliers.length + (state.suppliers.length === 1 ? " Supplier" : " Suppliers");
  };

  form.addEventListener("submit", event => event.preventDefault());
  saveButton.disabled = false;
  cancelButton.disabled = true;

  saveButton.addEventListener("click", () => {
    if (!form.reportValidity()) return;
    const values = readForm();
    if (!values.name) {
      nameInput.focus();
      notify("Supplier Name is required.", "error");
      return;
    }
    if (!values.address) {
      addressInput.focus();
      notify("Address is required.", "error");
      return;
    }
    const duplicate = state.suppliers.find(supplier =>
      supplier.name.toLocaleLowerCase() === values.name.toLocaleLowerCase() &&
      supplier.id !== state.editingId
    );
    if (duplicate) {
      nameInput.focus();
      notify("A supplier with this name already exists. Duplicate Supplier Names are not allowed.", "error");
      return;
    }

    if (state.editingId) {
      const supplier = byId(state.editingId);
      if (!supplier) {
        notify("The supplier record could not be found. Refresh the list and try again.", "error");
        resetForm();
        return;
      }
      if (!window.confirm("Save changes to supplier " + supplier.id + " — " + values.name + "?")) return;
      Object.assign(supplier, values);
      notify("Supplier details updated successfully.");
    } else {
      if (!window.confirm("Save this new supplier?")) return;
      const supplier = {
        id: "S" + state.nextId++,
        ...values,
        status: "Active",
        purchaseReferences: 0
      };
      state.suppliers.push(supplier);
      notify("Supplier " + supplier.id + " saved successfully.");
    }
    resetForm();
    render();
  });

  cancelButton.addEventListener("click", () => {
    if (state.editingId && !window.confirm("Cancel editing this supplier? Unsaved changes will be discarded.")) return;
    resetForm();
    notify("Supplier form cleared.");
  });
  searchInput.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

  // Temporary in-memory registry only. IndexedDB schema/persistence is intentionally excluded
  // until its design, backup and migration plan receive separate Owner approval.
  note.textContent = "JavaScript enabled. Records are temporary in this browser session and will be cleared when the page is reloaded. IndexedDB storage is pending separate approval.";
  render();
})();