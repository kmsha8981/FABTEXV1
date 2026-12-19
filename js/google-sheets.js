(() => {
  "use strict";

  const ALLOWED_ORIGIN = "https://script.google.com";
  const ALLOWED_PATH = /^\/macros\/s\/[^/]+\/exec$/;
  let requestCounter = 0;

  function validateEndpoint(value) {
    let url;
    try {
      url = new URL(String(value || "").trim());
    } catch {
      throw new Error("Enter a valid Google Apps Script Web App URL.");
    }

    if (
      url.protocol !== "https:" ||
      url.origin !== ALLOWED_ORIGIN ||
      !ALLOWED_PATH.test(url.pathname) ||
      url.search ||
      url.hash
    ) {
      throw new Error("Only a standard https://script.google.com/macros/s/.../exec URL is allowed.");
    }
    return url;
  }

  function readProducts(endpoint) {
    const url = validateEndpoint(endpoint);
    const callbackName = "__fabtexSheetsCallback" + (++requestCounter);
    const script = document.createElement("script");
    let timeoutId;

    return new Promise((resolve, reject) => {
      let settled = false;

      function cleanup() {
        if (timeoutId) clearTimeout(timeoutId);
        script.remove();
        try { delete window[callbackName]; } catch { window[callbackName] = undefined; }
      }

      function fail(error) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      }

      window[callbackName] = payload => {
        if (settled) return;
        settled = true;
        cleanup();

        if (!Array.isArray(payload)) {
          reject(new Error("Unexpected response. Expected a JSON array from the Products sheet."));
          return;
        }
        resolve(payload);
      };

      url.searchParams.set("callback", callbackName);
      script.async = true;
      script.src = url.toString();
      script.onerror = () => fail(new Error("Could not load the Google Apps Script response. Check deployment access and the Web App URL."));
      timeoutId = setTimeout(
        () => fail(new Error("Request timed out. Check your connection and Apps Script deployment.")),
        15000
      );
      document.head.appendChild(script);
    });
  }

  window.FABTEXGoogleSheetsTest = Object.freeze({ readProducts });
})();