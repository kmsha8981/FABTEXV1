/**
 * FAB-20 — Isolated Apps Script HTML Service POC
 * No Sheets, Drive, business data, tokens, or persistent storage.
 */

function doGet() {
  return HtmlService
    .createHtmlOutputFromFile("Index")
    .setTitle("FAB-20 · Apps Script HTML Service POC")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/**
 * Returns non-secret execution context diagnostics only.
 * Active-user email may be blank depending on deployment context.
 */
function getPocSessionInfo() {
  return {
    ok: true,
    ticket: "FAB-20",
    test: "session-check",
    timestamp: new Date().toISOString(),
    activeUserEmail: Session.getActiveUser().getEmail() || null,
    effectiveUserEmail: Session.getEffectiveUser().getEmail() || null,
    note: "Email visibility depends on account and deployment context; blank is inconclusive."
  };
}

/** Harmless round-trip proving google.script.run server communication. */
function runPocServerPing(clientSentAt) {
  if (typeof clientSentAt !== "string" || clientSentAt.length > 80) {
    throw new Error("Invalid POC ping marker.");
  }

  return {
    ok: true,
    ticket: "FAB-20",
    test: "server-ping",
    received: true,
    clientSentAt: clientSentAt,
    serverTimestamp: new Date().toISOString()
  };
}
