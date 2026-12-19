/**
 * FAB-20 — Apps Script Authentication & CORS POC
 * Read-only transport diagnostic. No spreadsheet or business data access.
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    ticket: "FAB-20",
    test: "GET",
    timestamp: new Date().toISOString(),
    activeUserEmail: Session.getActiveUser().getEmail() || null,
    effectiveUserEmail: Session.getEffectiveUser().getEmail() || null,
    note: "Email visibility depends on Google account and deployment context."
  });
}

function doPost(e) {
  var payload = {};
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (error) {
    return jsonResponse_({ ok: false, error: "Invalid JSON payload." });
  }

  // Echo only the fixed, non-sensitive POC marker; never persist request data.
  if (payload.ticket !== "FAB-20" || payload.test !== "cors-post") {
    return jsonResponse_({ ok: false, error: "Unexpected POC payload." });
  }

  return jsonResponse_({
    ok: true,
    ticket: "FAB-20",
    test: "POST",
    received: true,
    timestamp: new Date().toISOString(),
    activeUserEmail: Session.getActiveUser().getEmail() || null,
    effectiveUserEmail: Session.getEffectiveUser().getEmail() || null
  });
}

function jsonResponse_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
