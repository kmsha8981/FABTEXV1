(() => {
  "use strict";

  const icon = (name) => {
    const paths = {
      home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
      purchase: '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
      barcode: '<path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/>',
      sales: '<path d="M4 7h16l-1 13H5L4 7Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
      inventory: '<path d="m3 7 9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
      finance: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
      setup: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="4"/>',
      insights: '<path d="M4 19V5m0 14h17"/><path d="m7 15 4-4 3 2 6-7"/>',
      more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      report: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h8"/>',
      building: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3"/>',
      chart: '<path d="M4 19V5m0 14h17"/><rect x="7" y="11" width="3" height="5"/><rect x="13" y="7" width="3" height="9"/><rect x="19" y="4" width="2" height="12"/>',
      backup: '<path d="M4 7V3m0 0h4M4 3l4 4"/><path d="M5 12a7 7 0 1 0 2-5"/><path d="M12 8v4l3 2"/>',
      sync: '<path d="M20 7h-5V2M4 17h5v5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 1M4 17l2 1a7 7 0 0 0 12.4-3"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1.2 1.1-1.9 1.4-1.9 3M12 17h.01"/>'
    };
    return '<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + (paths[name] || paths.report) + '</svg></span>';
  };

  const navigation = [
    { type: "link", label: "Home", icon: "home" },
    { type: "group", label: "Operations", icon: "purchase", items: [
      { label: "Purchase Management", icon: "purchase", children: ["Purchase Entry", "Purchase Returns", "Supplier Payments", "Reports"] },
      { label: "Barcode Management", icon: "barcode" },
      { label: "Sales Management", icon: "sales" },
      { label: "Inventory Management", icon: "inventory", children: ["Opening Stock", "Stock Movement Report"] },
      { label: "Finance Management", icon: "finance" }
    ]},
    { type: "group", label: "Business Setup", icon: "building", items: [
      { label: "Business Setup", icon: "building" }
    ] },
    { type: "group", label: "Insights", icon: "insights", items: [
      { label: "Reports & Analytics", icon: "chart", children: ["Database Schema", "Supplier Ledger"] }
    ]},
    { type: "group", label: "More Menu", icon: "more", items: [
      { label: "Backup & Recovery", icon: "backup" },
      { label: "Synchronization Management", icon: "sync" },
      { label: "Settings", icon: "settings" },
      { label: "Help / About", icon: "help" }
    ]}
  ];

  const navRoot = document.getElementById("navigation");
  const section = document.getElementById("currentSection");
  const sidebar = document.getElementById("sidebar");
  const appShell = document.querySelector(".app-shell");
  const backdrop = document.getElementById("sidebarBackdrop");
  const menuToggle = document.getElementById("menuToggle");
  const content = document.querySelector(".content");
  const homeContent = content.innerHTML;
  const screenClasses = ["purchase-content", "barcode-content", "supplier-content", "business-setup-content", "sales-content", "database-schema-content", "supplier-payment-content", "supplier-ledger-report", "opening-stock-content", "stock-report-content"];

  function setScreenClass(screenClass = null) {
    content.classList.remove(...screenClasses);
    if (screenClass) content.classList.add(screenClass);
  }


  // FAB-37: one lifecycle-safe notification host shared by every module.
  const topbarNotice = (() => {
    let timer = null;
    let host = null;
    function clear() {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      if (host?.isConnected) host.remove();
      host = null;
    }
    function show(message, type = "info") {
      const bar = document.querySelector(".topbar");
      const breadcrumb = bar?.querySelector(".breadcrumb");
      if (!bar || !breadcrumb) return;
      if (!host?.isConnected) {
        host = document.createElement("div");
        host.className = "fabtex-topbar-notification";
        host.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
        host.setAttribute("aria-atomic", "true");
        breadcrumb.insertAdjacentElement("afterend", host);
      }
      if (timer !== null) window.clearTimeout(timer);
      host.className = "fabtex-topbar-notification is-" + (type === "success" || type === "error" ? type : "info");
      host.textContent = String(message ?? "");
      host.hidden = false;
      timer = window.setTimeout(clear, 5000);
    }
    return { show, clear };
  })();
  window.FABTEXTopbarNotification = topbarNotice;

  // FAB-32: only the latest navigation may replace the shared module container.
  let navigationSequence = 0;
  let pendingModuleScript = null;
  function beginNavigation() {
    navigationSequence += 1;
    if (pendingModuleScript && pendingModuleScript.__fabtexCancel) pendingModuleScript.__fabtexCancel();
    pendingModuleScript = null;
    ["__FABTEX_SALES_CLEANUP", "__FABTEX_PURCHASE_CLEANUP", "__FABTEX_BACKUP_CLEANUP", "__FABTEX_STOCK_REPORT_CLEANUP", "__FABTEX_SUPPLIER_PAYMENT_CLEANUP", "__FABTEX_OPENING_STOCK_CLEANUP", "__FABTEX_BUSINESS_SETUP_CLEANUP", "__FABTEX_BARCODE_CLEANUP", "__FABTEX_SUPPLIER_LEDGER_CLEANUP", "__FABTEX_DATABASE_SCHEMA_CLEANUP"].forEach(name => {
      if (typeof window[name] === "function") { try { window[name](); } catch (error) { console.error("FABTEX cleanup failed:", name, error); } }
    });
    topbarNotice.clear();
    return navigationSequence;
  }
  function isCurrentNavigation(id) { return id === navigationSequence; }
  function appendModuleScript(script, id) {
    return new Promise(resolve => {
      let settled = false;
      const finish = value => { if (settled) return; settled = true; if (pendingModuleScript === script) pendingModuleScript = null; script.remove(); resolve(value); };
      const originalError = script.onerror;
      script.onload = () => finish(isCurrentNavigation(id));
      script.onerror = event => { if (isCurrentNavigation(id) && typeof originalError === "function") originalError.call(script, event); finish(false); };
      script.__fabtexCancel = () => finish(false);
      pendingModuleScript = script;
      document.body.appendChild(script);
    });
  }

  function makeNavItem(item, nested = false, selectable = true) {
    const isPurchaseEntry = item.label === "Purchase Entry";
    const isOpeningStock = item.label === "Opening Stock";
    const isStockMovementReport = item.label === "Stock Movement Report";
    const isSupplierPayments = item.label === "Supplier Payments";
    const isBarcodeManagement = item.label === "Barcode Management";
    const isBackupRecovery = item.label === "Backup & Recovery";
    const isSalesManagement = item.label === "Sales Management";
    const isBusinessSetup = item.label === "Business Setup";
    const isDatabaseSchema = item.label === "Database Schema";
    const isSupplierLedger = item.label === "Supplier Ledger";
    const isInventoryManagement = item.label === "Inventory Management";
    const button = document.createElement(isPurchaseEntry ? "a" : "button");
    if (isPurchaseEntry) {
      button.href = "modules/purchase/purchase-entry.html";
    } else {
      button.type = "button";
    }
    button.className = "nav-item" + (nested ? " nested-item" : "");
    button.dataset.label = item.label;
    button.setAttribute("aria-label", item.label);
    button.title = item.label;
    button.innerHTML = icon(item.icon) + '<span>' + item.label + '</span>';
    if (isPurchaseEntry) {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        loadPurchaseEntry();
      });
    } else if (isOpeningStock) {
      button.addEventListener("click", () => loadOpeningStock());
    } else if (isStockMovementReport) {
      button.addEventListener("click", () => loadStockMovementReport());
    } else if (isSupplierPayments) {
      button.addEventListener("click", () => loadSupplierPayments());
    } else if (isBarcodeManagement) {
      button.addEventListener("click", () => loadBarcodeScreen("Barcode Management"));
    } else if (isBackupRecovery) {
      button.addEventListener("click", () => loadBackupRecovery());
    } else if (isSalesManagement) {
      button.addEventListener("click", () => loadSalesManagement());
    } else if (isBusinessSetup) {
      button.addEventListener("click", () => loadBusinessSetup());
    } else if (isDatabaseSchema) {
      button.addEventListener("click", () => loadDatabaseSchema());
    } else if (isSupplierLedger) {
      button.addEventListener("click", () => loadSupplierLedgerReport());
    } else if (selectable) {
      button.addEventListener("click", () => selectItem(item.label));
    }
    return button;
  }

  function addGroup(group) {
    const wrapper = document.createElement("section");
    wrapper.className = "nav-group";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "group-trigger";
    trigger.setAttribute("aria-label", group.label);
    trigger.title = group.label;
    trigger.setAttribute("aria-expanded", "true");
    trigger.innerHTML = '<span class="group-label">' + icon(group.icon) + '<span>' + group.label + '</span></span><span class="group-chevron" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></span>';
    const items = document.createElement("div");
    items.className = "group-items";
    group.items.forEach((item) => {
      if (item.children) {
        const parent = makeNavItem(item, false, false);
        parent.classList.add("nav-parent");
        parent.setAttribute("aria-expanded", "false");
        const children = document.createElement("div");
        children.className = "subnav";
        children.id = "subnav-" + item.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        children.hidden = true;
        parent.setAttribute("aria-controls", children.id);
        parent.insertAdjacentHTML("beforeend", '<span class="nav-parent-chevron" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></span>');
        parent.addEventListener("click", () => {
          const expanded = parent.getAttribute("aria-expanded") === "true";
          parent.setAttribute("aria-expanded", String(!expanded));
          children.hidden = expanded;
        });
        item.children.forEach((child) => children.appendChild(makeNavItem({ label: child, icon: "report" }, true)));
        items.append(parent, children);
      } else {
        items.appendChild(makeNavItem(item));
      }
    });
    trigger.addEventListener("click", () => {
      const expanded = trigger.getAttribute("aria-expanded") === "true";
      trigger.setAttribute("aria-expanded", String(!expanded));
      items.hidden = expanded;
    });
    wrapper.append(trigger, items);
    navRoot.appendChild(wrapper);
  }

  async function loadPurchaseEntry() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/purchase/purchase-entry.html");
      if (!isCurrentNavigation(navigationId)) return;
      if (!response.ok) throw new Error("Unable to load Purchase Entry.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const purchaseContent = page.querySelector(".purchase-content");
      if (!purchaseContent) throw new Error("Purchase Entry content was not found.");
      content.innerHTML = purchaseContent.innerHTML;
      setScreenClass("purchase-content");
      delete content.dataset.purchaseJsReady;
      const purchaseScript = document.createElement("script");
      purchaseScript.src = "js/purchase-entry.js?load=" + Date.now();
      purchaseScript.onerror = () => {
        const notice = document.createElement("p");
        notice.className = "purchase-js-notice";
        notice.textContent = "Purchase Entry functionality could not be loaded. Refresh and try again.";
        topbarNotice.show(notice.textContent, "error"); content.prepend(notice);
      };
      appendModuleScript(purchaseScript, navigationId);
      section.textContent = "Purchase Entry";
      navRoot.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.label === "Purchase Entry";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Purchase Entry unavailable</h2><p>Unable to load the Purchase Entry screen. Please try again.</p></div>';
    }
  }


  async function loadStockMovementReport() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/inventory/stock-movement-report.html", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load Stock Movement Report.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return; const page = new DOMParser().parseFromString(markup, "text/html");
      const report = page.querySelector(".stock-report-content"); if (!report) throw new Error("Stock Movement Report content was not found.");
      content.innerHTML = report.innerHTML; setScreenClass("stock-report-content");
      // FAB-28: the shared content node survives navigation; reset the report guard for fresh markup.
      delete content.dataset.stockReportReady;
      if (!document.querySelector('link[data-module-style="stock-movement-report"]')) { const stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet"; stylesheet.href = "css/stock-movement-report.css"; stylesheet.dataset.moduleStyle = "stock-movement-report"; document.head.appendChild(stylesheet); }
      section.textContent = "Stock Movement Report";
      navRoot.querySelectorAll(".nav-item").forEach(item => { const active = item.dataset.label === "Stock Movement Report"; item.classList.toggle("active", active); if (active) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current"); });
      const script = document.createElement("script"); script.src = "js/stock-movement-report.js?load=" + Date.now();
      script.onerror = () => { const notice = document.createElement("p"); notice.className = "report-notice is-error"; notice.textContent = "Stock Movement Report functionality could not be loaded. Please try again."; topbarNotice.show(notice.textContent, "error"); content.prepend(notice); }; appendModuleScript(script, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return; console.error("FAB-28 Stock Movement Report load failed:", error); setScreenClass(); content.innerHTML = '<div class="placeholder-panel"><h2>Stock Movement Report unavailable</h2><p>' + error.message + '</p></div>'; }
  }

  async function loadOpeningStock() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/inventory/opening-stock.html", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load Opening Stock.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const openingStockContent = page.querySelector(".opening-stock-content");
      if (!openingStockContent) throw new Error("Opening Stock content was not found.");

      content.innerHTML = openingStockContent.innerHTML;
      setScreenClass("opening-stock-content");
      // FAB-32: the shared content node survives navigation; reset the Opening Stock guard for fresh markup.
      delete content.dataset.openingStockJsReady;
      let stylesheet = document.querySelector('link[data-module-style="opening-stock"]');
      if (!stylesheet) {
        stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = "css/opening-stock.css";
        stylesheet.dataset.moduleStyle = "opening-stock";
        stylesheet.dataset.loadState = "loading";
        const styleReady = new Promise((resolve, reject) => {
          stylesheet.addEventListener("load", () => {
            stylesheet.dataset.loadState = "loaded";
            resolve();
          }, { once: true });
          stylesheet.addEventListener("error", () => {
            stylesheet.dataset.loadState = "error";
            reject(new Error("Opening Stock styles could not be loaded."));
          }, { once: true });
        });
        document.head.appendChild(stylesheet);
        await styleReady;
      } else if (stylesheet.dataset.loadState === "error") {
        throw new Error("Opening Stock styles could not be loaded.");
      } else if (stylesheet.dataset.loadState !== "loaded" && !stylesheet.sheet) {
        await new Promise((resolve, reject) => {
          stylesheet.addEventListener("load", () => {
            stylesheet.dataset.loadState = "loaded";
            resolve();
          }, { once: true });
          stylesheet.addEventListener("error", () => {
            stylesheet.dataset.loadState = "error";
            reject(new Error("Opening Stock styles could not be loaded."));
          }, { once: true });
        });
      } else {
        stylesheet.dataset.loadState = "loaded";
      }
      if (!isCurrentNavigation(navigationId)) return;

      section.textContent = "Opening Stock";
      navRoot.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.label === "Opening Stock";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      const openingStockScript = document.createElement("script");
      openingStockScript.src = "js/opening-stock.js?load=" + Date.now();
      openingStockScript.onerror = () => {
        const notice = document.createElement("p");
        notice.className = "opening-stock-notice is-error";
        notice.textContent = "Opening Stock functionality could not be loaded. Refresh and try again.";
        topbarNotice.show(notice.textContent, "error"); content.prepend(notice);
      };
      appendModuleScript(openingStockScript, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      console.error("FABTEX Opening Stock load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Opening Stock unavailable</h2><p>Unable to load the Opening Stock screen. Please try again.</p></div>';
    }
  }

  async function loadSupplierPayments() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/purchase/supplier-payment.html");
      if (!response.ok) throw new Error("Unable to load Supplier Payments.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const paymentContent = page.querySelector(".supplier-payment-content");
      if (!paymentContent) throw new Error("Supplier Payment content was not found.");

      let stylesheet = document.querySelector('link[data-module-style="supplier-payment"]');
      if (!stylesheet) {
        stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = "css/supplier-payment.css";
        stylesheet.dataset.moduleStyle = "supplier-payment";
        const styleReady = new Promise((resolve, reject) => {
          stylesheet.onload = resolve;
          stylesheet.onerror = () => reject(new Error("Supplier Payment styles could not be loaded."));
        });
        document.head.appendChild(stylesheet);
        await styleReady;
      } else if (!stylesheet.sheet) {
        await new Promise((resolve, reject) => {
          stylesheet.addEventListener("load", resolve, { once: true });
          stylesheet.addEventListener("error", () => reject(new Error("Supplier Payment styles could not be loaded.")), { once: true });
        });
      }
      if (!isCurrentNavigation(navigationId)) return;

      content.innerHTML = paymentContent.outerHTML;
      setScreenClass("supplier-payment-content");
      section.textContent = "Supplier Payments";
      navRoot.querySelectorAll(".nav-item").forEach(item => {
        const active = item.dataset.label === "Supplier Payments";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });

      const paymentScript = document.createElement("script");
      paymentScript.src = "js/supplier-payment.js";
      paymentScript.onerror = () => {
        const notice = document.createElement("p");
        notice.className = "sp-feedback is-error";
        notice.textContent = "Supplier Payment functionality could not be loaded. Refresh and try again.";
        if (isCurrentNavigation(navigationId)) topbarNotice.show(notice.textContent, "error"); content.prepend(notice);
      };
      const loaded = await appendModuleScript(paymentScript, navigationId);
      if (!loaded || !isCurrentNavigation(navigationId)) return;
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      console.error("FABTEX Supplier Payments load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Supplier Payments unavailable</h2><p>Unable to load Supplier Payments. Please try again.</p></div>';
    }
  }

  async function loadSalesManagement() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/sales/sales-management.html", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load Sales Management.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const salesContent = page.querySelector(".sales-content");
      if (!salesContent) throw new Error("Sales Management content was not found.");
      content.innerHTML = salesContent.outerHTML;
      setScreenClass("sales-content");
      section.textContent = "Sales Management";
      navRoot.querySelectorAll(".nav-item").forEach(item => {
        const active = item.dataset.label === "Sales Management";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      const script = document.createElement("script");
      script.src = "js/sales-entry.js?load=" + Date.now();
      script.onerror = () => {
        content.insertAdjacentHTML("afterbegin", '<p class="sales-status is-error">Sales Entry functionality could not be loaded. Refresh and try again.</p>');
      };
      appendModuleScript(script, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      console.error("FABTEX Sales Management load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Sales Management unavailable</h2><p>Unable to load Sales Management. Please try again.</p></div>';
    }
  }

  let businessSetupLoadSequence = 0;
  // FAB-6: retain the last Business Setup section while navigating between modules.
  let lastBusinessSetupView = "supplier";

  // FAB-6: delegate Business Setup tabs from the persistent content node.
  // This handler survives innerHTML replacement during module navigation.
  content.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-setup-view]");
    if (!tab || !content.contains(tab)) return;
    const selected = tab.dataset.setupView;
    const tabs = [...content.querySelectorAll("[data-setup-view]")];
    const panels = [...content.querySelectorAll("[data-business-section]")];
    if (!panels.some(panel => panel.dataset.businessSection === selected)) return;
    lastBusinessSetupView = selected;
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
    });
    panels.forEach(panel => { panel.hidden = panel.dataset.businessSection !== selected; });
  });

  function loadBusinessSetupScript(navigationId) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.async = false;
      script.src = new URL("./js/business-setup.js?load=" + Date.now(), document.baseURI).href;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Business Setup JavaScript could not be loaded."));
      appendModuleScript(script, navigationId).then(resolve);
    });
  }

  async function loadBusinessSetup() {
    const navigationId = beginNavigation();
    const requestId = ++businessSetupLoadSequence;
    closeMenu();
    try {
      const pageUrl = new URL("./modules/business-setup/business-setup.html", document.baseURI);
      const response = await fetch(pageUrl.href, { cache: "no-store" });
      if (!response.ok) throw new Error("Business Setup HTTP " + response.status);
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      if (requestId !== businessSetupLoadSequence) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const businessContent = page.querySelector(".business-setup-content");
      if (!businessContent) throw new Error("Business Setup content container is missing.");

      content.innerHTML = businessContent.innerHTML;
      setScreenClass("business-setup-content");
      section.textContent = "Business Setup";
      navRoot.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.label === "Business Setup";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });

      // The .content element is reused across module navigation. Clear initialization
      // guards before loading fresh Business Setup markup so its listeners and DB
      // connection are initialized for the newly-created DOM on every visit.
      delete content.dataset.productListsReady;
      delete content.dataset.productMasterJsReady;
      delete content.dataset.productMasterSingleReady;

      await loadBusinessSetupScript(navigationId);
      if (!isCurrentNavigation(navigationId)) return;
      if (requestId !== businessSetupLoadSequence) return;

      // Restore the previously selected section after fresh markup initialization.
      const rememberedTab = [...content.querySelectorAll("[data-setup-view]")]
        .find(tab => tab.dataset.setupView === lastBusinessSetupView);
      if (rememberedTab) rememberedTab.click();
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      if (requestId !== businessSetupLoadSequence) return;
      console.error("FABTEX Business Setup load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Business Setup unavailable</h2><p>' + String(error && error.message ? error.message : "Unable to load Business Setup.") + '</p><button type="button" class="retry-business-setup">Retry</button></div>';
      content.querySelector(".retry-business-setup")?.addEventListener("click", loadBusinessSetup);
    }
  }

  async function loadBarcodeScreen(screen) {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/barcode/barcode-management.html");
      if (!response.ok) throw new Error("Unable to load Barcode Management.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const barcodeContent = page.querySelector(".barcode-content");
      if (!barcodeContent) throw new Error("Barcode Management content was not found.");
      content.innerHTML = barcodeContent.innerHTML;
      setScreenClass("barcode-content");
      section.textContent = "Barcode Management";
      navRoot.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.label === "Barcode Management";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      const script = document.createElement("script");
      script.src = "js/barcode.js?load=" + Date.now();
      script.onerror = () => {
        content.insertAdjacentHTML("afterbegin", '<p class="barcode-session-note">Barcode interactions could not be loaded. Refresh the page and try again.</p>');
      };
      appendModuleScript(script, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Barcode Management unavailable</h2><p>Unable to load the Barcode Management screen. Please try again.</p></div>';
    }
  }


  async function loadSupplierLedgerReport(){const navigationId=beginNavigation();closeMenu();try{const response=await fetch("modules/reports/supplier-ledger.html");if(!response.ok)throw new Error("Unable to load Supplier Ledger.");const markup=await response.text();if(!isCurrentNavigation(navigationId))return;const page=new DOMParser().parseFromString(markup,"text/html");const report=page.querySelector(".supplier-ledger-report");if(!report)throw new Error("Supplier Ledger report content missing.");content.innerHTML=report.outerHTML;setScreenClass("supplier-ledger-report");if(!document.querySelector('link[data-module-style="supplier-ledger"]')){const link=document.createElement("link");link.rel="stylesheet";link.href="css/supplier-ledger.css";link.dataset.moduleStyle="supplier-ledger";document.head.appendChild(link);}section.textContent="Supplier Ledger";const script=document.createElement("script");script.src="js/supplier-ledger-report.js?load="+Date.now();appendModuleScript(script, navigationId);}catch(error){if(!isCurrentNavigation(navigationId))return;setScreenClass();content.innerHTML="<div class=\"placeholder-panel\"><h2>Supplier Ledger unavailable</h2><p>"+error.message+"</p></div>";}}

  async function loadDatabaseSchema() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/reports/database-schema.html", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load Database Schema.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const report = page.querySelector(".database-schema-content");
      if (!report) throw new Error("Database Schema report content was not found.");
      content.innerHTML = report.innerHTML;
      setScreenClass("database-schema-content");
      // The shared .content node survives navigation. Clear the previous report
      // initialization guard after replacing its markup so the report can bind
      // fresh controls and re-inspect IndexedDB on every visit.
      delete content.dataset.initialized;
      section.textContent = "Database Schema";
      navRoot.querySelectorAll(".nav-item").forEach(item => {
        const active = item.dataset.label === "Database Schema";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      const script = document.createElement("script");
      script.src = "js/database-schema.js?load=" + Date.now();
      script.onerror = () => {
        const notice = document.createElement("p");
        notice.className = "schema-status is-error";
        notice.textContent = "Database Schema report could not be loaded. Refresh and try again.";
        topbarNotice.show(notice.textContent, "error"); content.prepend(notice);
      };
      appendModuleScript(script, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      console.error("FABTEX Database Schema load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Database Schema unavailable</h2><p>Unable to load the Database Schema report. Please try again.</p></div>';
    }
  }

  async function loadBackupRecovery() {
    const navigationId = beginNavigation();
    closeMenu();
    try {
      const response = await fetch("modules/settings/backup-recovery.html", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load Backup & Recovery.");
      const markup = await response.text();
      if (!isCurrentNavigation(navigationId)) return;
      const page = new DOMParser().parseFromString(markup, "text/html");
      const backupContent = page.querySelector(".backup-recovery-content");
      if (!backupContent) throw new Error("Backup & Recovery content was not found.");

      content.innerHTML = backupContent.outerHTML;
      setScreenClass();

      if (!document.querySelector('link[data-module-style="backup-recovery"]')) {
        const stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = "css/backup-recovery.css";
        stylesheet.dataset.moduleStyle = "backup-recovery";
        document.head.appendChild(stylesheet);
      }

      section.textContent = "Backup & Recovery";
      navRoot.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.label === "Backup & Recovery";
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });

      const backupScript = document.createElement("script");
      backupScript.src = "js/backup-recovery.js?load=" + Date.now();
      backupScript.onerror = () => {
        const notice = document.createElement("p");
        notice.className = "backup-runtime-message is-error";
        notice.setAttribute("role", "alert");
        notice.textContent = "Backup & Recovery functionality could not be loaded. Refresh and try again.";
        topbarNotice.show(notice.textContent, "error"); content.prepend(notice);
      };
      appendModuleScript(backupScript, navigationId);
    } catch (error) {
      if (!isCurrentNavigation(navigationId)) return;
      console.error("FAB-29 Backup & Recovery load failed:", error);
      setScreenClass();
      content.innerHTML = '<div class="placeholder-panel"><h2>Backup &amp; Recovery unavailable</h2><p>Unable to load the Backup &amp; Recovery screen. Please try again.</p></div>';
    }
  }

  function renderNavigationPlaceholder(label) {
    setScreenClass();
    content.innerHTML = "";

    const heading = document.createElement("div");
    heading.className = "page-heading";
    const headingCopy = document.createElement("div");
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "FABTEX ERP";
    const title = document.createElement("h1");
    title.id = "pageTitle";
    title.textContent = label;
    const description = document.createElement("p");
    description.className = "page-description";
    description.id = "pageDescription";
    description.textContent = "This submodule is not available yet.";
    headingCopy.append(eyebrow, title, description);
    heading.appendChild(headingCopy);

    const panel = document.createElement("div");
    panel.className = "placeholder-panel";
    const panelTitle = document.createElement("h2");
    panelTitle.textContent = label;
    const panelText = document.createElement("p");
    panelText.textContent = "The selected submodule has its own navigation destination. Its screen will be added in the corresponding approved development ticket.";
    panel.append(panelTitle, panelText);

    const footer = document.createElement("footer");
    footer.className = "content-footer";
    footer.textContent = "FABTEX ERP • " + label;
    content.append(heading, panel, footer);
  }

  let initialNavigationSelection = true;
  function selectItem(label) {
    beginNavigation();
    if (label === "Home") {
      content.innerHTML = homeContent;
      setScreenClass();
    } else {
      renderNavigationPlaceholder(label);
    }
    navRoot.querySelectorAll(".nav-item").forEach((item) => {
      const active = item.dataset.label === label;
      item.classList.toggle("active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    const currentTitle = document.getElementById("pageTitle");
    const currentDescription = document.getElementById("pageDescription");
    if (currentTitle) currentTitle.textContent = label;
    section.textContent = label;
    if (currentDescription && label === "Home") {
      currentDescription.textContent = "Your workspace navigation is ready.";
    }
    closeMenu();
  }

  function openMenu() {
    appShell.classList.remove("sidebar-collapsed");
    appShell.classList.remove("sidebar-icon-only");
    sidebar.classList.add("is-open");
    backdrop.hidden = false;
    backdrop.classList.add("is-visible");
    menuToggle.setAttribute("aria-expanded", "true");
  }
  function closeMenu() {
    if (!initialNavigationSelection && window.matchMedia("(min-width: 601px)").matches) {
      appShell.classList.add("sidebar-icon-only");
    }
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-visible");
    backdrop.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
  }

  navigation.forEach((item, index) => {
    if (item.type === "link") navRoot.appendChild(makeNavItem(item));
    else addGroup(item);
    if (index === 1 || index === 2 || index === 3) {
      const divider = document.createElement("div");
      divider.className = "nav-divider";
      divider.setAttribute("aria-hidden", "true");
      navRoot.appendChild(divider);
    }
  });

  navRoot.addEventListener("click", (event) => {
    if (!appShell.classList.contains("sidebar-icon-only") || !window.matchMedia("(min-width: 601px)").matches) return;
    const navControl = event.target.closest(".nav-item, .group-trigger");
    if (!navControl) return;
    event.preventDefault();
    event.stopPropagation();
    openMenu();
  }, true);
  menuToggle.addEventListener("click", openMenu);
  document.getElementById("closeMenu").addEventListener("click", closeMenu);
  backdrop.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
  selectItem("Home");
  initialNavigationSelection = false;
})();