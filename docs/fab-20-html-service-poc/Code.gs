/**
 * FAB-20 — Server-side email allow-list POC
 * No Sheets, Drive, business data, tokens, or persistent user data.
 */

const FABTEX_ALLOWLIST_PROPERTY = "FABTEX_ALLOWED_EMAILS";

function doGet() {
  return HtmlService
    .createHtmlOutputFromFile("Index")
    .setTitle("FAB-20 · Server-side Allow-list POC")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/**
 * Diagnostic only. This does not grant access to business data.
 * Active-user email may be blank depending on deployment context.
 */
function getPocSessionInfo() {
  const activeEmail = normalizeEmail_(Session.getActiveUser().getEmail());
  const effectiveEmail = normalizeEmail_(Session.getEffectiveUser().getEmail());
  const allowlist = readAllowlist_();

  return {
    ok: true,
    ticket: "FAB-20",
    test: "session-and-allowlist-diagnostic",
    timestamp: new Date().toISOString(),
    activeUserEmail: activeEmail || null,
    effectiveUserEmail: effectiveEmail || null,
    allowlistConfigured: allowlist.configured,
    accessAllowed: isAllowed_(activeEmail, allowlist.emails),
    note: "Only the active-user email is checked. Blank identity or missing configuration is denied."
  };
}

/** Protected harmless ping: must pass server-side allow-list first. */
function runPocServerPing(clientSentAt) {
  assertAllowedUser_();

  if (typeof clientSentAt !== "string" || clientSentAt.length > 80) {
    throw new Error("Invalid POC ping marker.");
  }

  return {
    ok: true,
    ticket: "FAB-20",
    test: "allowlisted-server-ping",
    authorized: true,
    received: true,
    clientSentAt: clientSentAt,
    serverTimestamp: new Date().toISOString()
  };
}

function assertAllowedUser_() {
  const activeEmail = normalizeEmail_(Session.getActiveUser().getEmail());
  const allowlist = readAllowlist_();

  if (!allowlist.configured || !isAllowed_(activeEmail, allowlist.emails)) {
    throw new Error("Access denied. This Google account is not authorized for the FAB-20 POC, or its identity could not be verified.");
  }

  return activeEmail;
}

function readAllowlist_() {
  const raw = PropertiesService.getScriptProperties().getProperty(FABTEX_ALLOWLIST_PROPERTY);
  if (!raw) return { configured: false, emails: [] };

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { configured: false, emails: [] };

    const emails = parsed
      .filter(value => typeof value === "string")
      .map(normalizeEmail_)
      .filter(Boolean);

    return { configured: emails.length > 0, emails: emails };
  } catch (error) {
    return { configured: false, emails: [] };
  }
}

function normalizeEmail_(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isAllowed_(email, allowedEmails) {
  return Boolean(email) && allowedEmails.indexOf(email) !== -1;
}
