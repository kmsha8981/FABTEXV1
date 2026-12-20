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
  const referenceField = byId("opening-stock-reference");
  const addButton = root.querySelector(".opening-stock-small-primary");
  const clearButton = root.querySelector(".opening-stock-clear-button");
  const cancelButton = root.querySelector(".opening-stock-cancel-button");
  const saveButton = root.querySelector(".opening-stock-save-button");
  const itemBody = root.querySelector(".opening-stock-table-scroll tbody");
  const summaryValues = root.querySelectorAll(".opening-stock-metric strong");

  const state = { items: [], editingIndex: null, nextLineSequence: 1 };
  const number = value => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const money = value => new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(number(value));
  const valueOf = field => String(field?.value ?? "").trim();
  const notify = (message, type = "info") => {
    let node = root.querySelector(".opening-stock-notice");
    if (!node) {
      node = document.createElement("p");
      node.className = "opening-stock-notice";
      node.setAttribute("role", "status");
      root.prepend(node);
    }
    node.textContent = message;
    node.dataset.type = type;
  };
  const initials = value => String(value || "").normalize("NFKD")
    .replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 2);
  const buildGenericCode = (product, category, reference, lineNumber) => {
    const productCode = initials(product);
    const categoryCode = initials(category);
    const referenceDigits = String(reference || "").replace(/\D/g, "");
    if (productCode.length !== 2) throw new Error("Product name must contain at least two English letters to create Generic Code.");
    if (categoryCode.length !== 2) throw new Error("Category name must contain at least two English letters to create Generic Code.");
    if (referenceDigits.length < 3) throw new Error("Reference No. must contain at least three digits to create Generic Code.");
    return "O" + productCode + categoryCode + referenceDigits.slice(-3) + "-" + String(lineNumber).padStart(3, "0");
  };
  const lineNumberFor = () => {
    if (state.editingIndex !== null) {
      const match = String(state.items[state.editingIndex]?.genericCode || "").match(/-(\d+)$/);
      if (match) return Number(match[1]);
    }
    return state.nextLineSequence;
  };
  const updateCodePreview = () => {
    try {
      const product = valueOf(productField);
      const category = valueOf(categoryField);
      const reference = valueOf(referenceField);
      codeField.value = product && category && reference
        ? buildGenericCode(product, category, reference, lineNumberFor())
        : "";
    } catch (_) {
      codeField.value = "";
    }
  };
  const updateAmount = () => {
    amountField.value = money(number(quantityField.value) * number(rateField.value));
  };
  const clearLine = () => {
    [productField, categoryField, codeField, quantityField, unitField, rateField, amountField]
      .forEach(field => { if (field) field.value = ""; });
    state.editingIndex = null;
    addButton.textContent = "＋ Add Item";
    updateCodePreview();
  };
  const totals = () => ({
    quantity: state.items.reduce((sum, item) => sum + item.quantity, 0),
    amount: state.items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
  });
  const render = () => {
    itemBody.replaceChildren();
    if (!state.items.length) {
      const row = document.createElement("tr");
      row.className = "opening-stock-empty-row";
      const cell = document.createElement("td");
      cell.colSpan = 9;
      cell.textContent = "No items added. Enter an opening stock line and use Add Item.";
      row.appendChild(cell);
      itemBody.appendChild(row);
    } else {
      state.items.forEach((item, index) => {
        const row = document.createElement("tr");
        [index + 1, item.product, item.category, item.genericCode, item.quantity,
          item.unit, money(item.rate), money(item.quantity * item.rate)].forEach(value => {
          const cell = document.createElement("td");
          cell.textContent = String(value);
          row.appendChild(cell);
        });
        const actions = document.createElement("td");
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "row-action-button";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          state.editingIndex = index;
          productField.value = item.product;
          categoryField.value = item.category;
          codeField.value = item.genericCode;
          quantityField.value = String(item.quantity);
          unitField.value = item.unit;
          rateField.value = String(item.rate);
          updateAmount();
          addButton.textContent = "Update Item";
          productField.focus();
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "row-action-button delete-row-action";
        remove.textContent = "Delete";
        remove.addEventListener("click", () => {
          if (!window.confirm("Delete this opening stock item?")) return;
          state.items.splice(index, 1);
          render();
          updateCodePreview();
        });
        actions.append(edit, document.createTextNode(" "), remove);
        row.appendChild(actions);
        itemBody.appendChild(row);
      });
    }
    const summary = totals();
    if (summaryValues[0]) summaryValues[0].textContent = String(state.items.length);
    if (summaryValues[1]) summaryValues[1].textContent = summary.quantity.toFixed(3);
    if (summaryValues[2]) summaryValues[2].textContent = "₹ " + money(summary.amount);
  };
  const loadMasterOptions = async (storeName, select, placeholder) => {
    const tx = masterDb.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).getAll();
    const records = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("Unable to read " + storeName + "."));
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Unable to read " + storeName + "."));
    });
    select.replaceChildren(new Option(placeholder, ""));
    records.filter(record => record.status === "Active" && String(record.name || "").trim())
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
      .forEach(record => select.add(new Option(record.name, record.name)));
    select.disabled = false;
  };
  let masterDb = null;
  const loadProductMaster = async () => {
    productField.disabled = true;
    categoryField.disabled = true;
    try {
      if (!window.FABTEXDB) throw new Error("Shared FABTEX database service is unavailable.");
      masterDb = await window.FABTEXDB.open();
      await Promise.all([
        loadMasterOptions("products", productField, "Select product"),
        loadMasterOptions("categories", categoryField, "Select category")
      ]);
      if (productField.options.length === 1 || categoryField.options.length === 1) {
        notify("Product Master loaded. No active products or categories are available.", "error");
      }
    } catch (error) {
      productField.replaceChildren(new Option("Product list unavailable", ""));
      categoryField.replaceChildren(new Option("Category list unavailable", ""));
      productField.disabled = true;
      categoryField.disabled = true;
      notify("Unable to load Product Master lists: " + error.message, "error");
    }
  };

  unitField.replaceChildren(new Option("Select unit", ""), new Option("Pcs", "Pcs"), new Option("Mtr", "Mtr"));
  saveButton.disabled = true;
  saveButton.title = "Save and IndexedDB functionality are not included in this approved UI functionality stage.";
  saveButton.setAttribute("aria-disabled", "true");

  [productField, categoryField].forEach(field => field.addEventListener("change", updateCodePreview));
  referenceField.addEventListener("input", updateCodePreview);
  [quantityField, rateField].forEach(field => field.addEventListener("input", updateAmount));

  addButton.addEventListener("click", () => {
    const product = valueOf(productField);
    const category = valueOf(categoryField);
    const quantity = Number(quantityField.value);
    const unit = valueOf(unitField);
    const rate = Number(rateField.value);
    if (!product) { productField.focus(); notify("Select a Product.", "error"); return; }
    if (!category) { categoryField.focus(); notify("Select a Category.", "error"); return; }
    if (!Number.isFinite(quantity) || quantity <= 0) { quantityField.focus(); notify("Quantity must be greater than zero.", "error"); return; }
    if (!unit) { unitField.focus(); notify("Select a Unit.", "error"); return; }
    if (!valueOf(rateField) || !Number.isFinite(rate) || rate < 0) { rateField.focus(); notify("Purchase Rate is required and must be zero or greater.", "error"); return; }
    let genericCode;
    try {
      genericCode = buildGenericCode(product, category, valueOf(referenceField), lineNumberFor());
    } catch (error) {
      referenceField.focus();
      notify(error.message, "error");
      return;
    }
    const item = { product, category, genericCode, quantity, unit, rate };
    if (state.editingIndex === null) {
      state.items.push(item);
      state.nextLineSequence += 1;
    } else {
      state.items[state.editingIndex] = item;
    }
    clearLine();
    render();
  });

  clearButton.addEventListener("click", () => {
    if (!window.confirm("Clear all Opening Stock entry fields and items?")) return;
    state.items = [];
    state.nextLineSequence = 1;
    state.editingIndex = null;
    ["opening-stock-date", "opening-stock-reference", "opening-stock-remarks"]
      .forEach(id => { const field = byId(id); if (field) field.value = ""; });
    clearLine();
    render();
    notify("Opening Stock entry fields cleared.");
  });
  cancelButton.addEventListener("click", () => {
    if (!window.confirm("Cancel this unsaved Opening Stock entry?")) return;
    state.items = [];
    state.nextLineSequence = 1;
    state.editingIndex = null;
    ["opening-stock-date", "opening-stock-reference", "opening-stock-remarks"]
      .forEach(id => { const field = byId(id); if (field) field.value = ""; });
    clearLine();
    render();
    notify("Unsaved Opening Stock entry cancelled.");
  });

  loadProductMaster();
  render();
})();