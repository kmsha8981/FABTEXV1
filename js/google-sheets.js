(() => {
  "use strict";

  const ALLOWED_ORIGIN = "https://script.google.com";
  const ALLOWED_PATH = /^\/macros\/s\/[^/]+\/exec$/;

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
    return url.toString();
  }

  async function readProducts(endpoint) {
    const url = validateEndpoint(endpoint);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(url, {
        method: "GET",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
        redirect: "follow",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("Google Apps Script returned HTTP " + response.status + ".");
      }

      const payload = await response.json();
      if (!Array.isArray(payload)) {
        throw new Error("Unexpected response. Expected a JSON array from the Products sheet.");
      }

      return payload;
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("Request timed out. Check the connection and try again.");
      }
      if (error instanceof TypeError) {
        throw new Error("Browser could not read the API response. This may be a CORS restriction. The Apps Script endpoint may need a JSONP response or a secure proxy.");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  window.FABTEXGoogleSheetsTest = Object.freeze({ readProducts });
})();