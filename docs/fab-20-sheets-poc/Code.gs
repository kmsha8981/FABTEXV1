/**
 * FAB-20 — Isolated Google Sheets read/write POC.
 * Synthetic data only. No FABTEX application or IndexedDB integration.
 */

const FAB20 = Object.freeze({
  ALLOWLIST_PROPERTY: "FABTEX_ALLOWED_EMAILS",
  SPREADSHEET_ID_PROPERTY: "FABTEX_TEST_SPREADSHEET_ID",
  OWNER_EMAIL_PROPERTY: "FABTEX_POC_OWNER_EMAIL",
  TEST_KEY_PREFIX: "__fab20_poc_test__",
  STORES: Object.freeze([
    { name: "suppliers", keyPath: "supplierId" },
    { name: "app_metadata", keyPath: "key" },
    { name: "products", keyPath: "id" },
    { name: "categories", keyPath: "id" },
    { name: "sizes", keyPath: "id" },
    { name: "colors", keyPath: "id" },
    { name: "brands", keyPath: "id" },
    { name: "metadata", keyPath: "key" },
    { name: "purchase_transactions", keyPath: "id" },
    { name: "generic_code_balances", keyPath: "genericCode" },
    { name: "barcode_records", keyPath: "id" }
  ]),
  HEADERS: Object.freeze(["recordKey", "recordJson", "updatedAt"])
});

function doGet() {
  assertAllowedUser_();
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("FAB-20 · Google Sheets Read/Write POC")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/**
 * Run manually from the Apps Script editor as the deployment owner.
 * Creates a dedicated empty test spreadsheet and the 11 store tabs.
 * Never imports or reads existing FABTEX data.
 */
function ownerInitializeTestSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const expectedOwner = normalizeEmail_(props.getProperty(FAB20.OWNER_EMAIL_PROPERTY));
  const effectiveEmail = normalizeEmail_(Session.getEffectiveUser().getEmail());

  if (!expectedOwner || !effectiveEmail || expectedOwner !== effectiveEmail) {
    throw new Error("Owner setup denied. Configure FABTEX_POC_OWNER_EMAIL to the Apps Script deployer account.");
  }

  const existingId = props.getProperty(FAB20.SPREADSHEET_ID_PROPERTY);
  if (existingId) {
    const existing = SpreadsheetApp.openById(existingId);
    ensureStoreTabs_(existing);
    return { ok: true, created: false, spreadsheetName: existing.getName(), spreadsheetId: existing.getId() };
  }

  const spreadsheet = SpreadsheetApp.create("FAB-20 Temporary Sheets POC — TEST DATA ONLY");
  ensureStoreTabs_(spreadsheet);
  removeEmptyDefaultSheet_(spreadsheet);
  props.setProperty(FAB20.SPREADSHEET_ID_PROPERTY, spreadsheet.getId());

  return { ok: true, created: true, spreadsheetName: spreadsheet.getName(), spreadsheetId: spreadsheet.getId() };
}

/** Safe status summary. Never returns spreadsheet contents or credentials. */
function getPocStatus() {
  assertAllowedUser_();
  const spreadsheet = getSpreadsheet_();
  const tabs = spreadsheet.getSheets().map(sheet => sheet.getName());
  return {
    ok: true,
    ticket: "FAB-20",
    test: "sheets-poc-status",
    spreadsheetName: spreadsheet.getName(),
    expectedStoreTabs: FAB20.STORES.length,
    actualStoreTabs: FAB20.STORES.filter(store => tabs.indexOf(store.name) !== -1).length,
    missingStoreTabs: FAB20.STORES.map(store => store.name).filter(name => tabs.indexOf(name) === -1),
    testStore: "metadata",
    note: "Only synthetic POC records are permitted. No live FABTEX data is accessed."
  };
}

/**
 * Writes one harmless synthetic marker to the metadata tab, reads it back,
 * verifies exact round-trip, then deletes the marker. Only reserved POC keys
 * are accepted; this is deliberately not a general-purpose CRUD endpoint.
 */
function runReadWriteRoundTrip(clientMarker) {
  assertAllowedUser_();
  if (typeof clientMarker !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(clientMarker)) {
    throw new Error("Invalid POC marker.");
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  const recordKey = FAB20.TEST_KEY_PREFIX + clientMarker;
  let sheet = null;

  try {
    const spreadsheet = getSpreadsheet_();
    sheet = spreadsheet.getSheetByName("metadata");
    if (!sheet) throw new Error("Required metadata tab is missing.");

    const record = {
      key: recordKey,
      value: "FAB-20 synthetic read/write verification",
      ticket: "FAB-20",
      createdAt: new Date().toISOString()
    };

    upsertReservedRecord_(sheet, recordKey, record);
    const stored = readRecord_(sheet, recordKey);
    const passed = Boolean(stored) && stored.record.key === recordKey &&
      stored.record.value === record.value && stored.record.ticket === "FAB-20";

    if (!passed) throw new Error("Read-back did not exactly match the synthetic record.");

    return {
      ok: true,
      ticket: "FAB-20",
      test: "sheets-read-write-round-trip",
      write: "PASS",
      read: "PASS",
      exactMatch: true,
      cleanup: "PASS",
      serverTimestamp: new Date().toISOString()
    };
  } finally {
    if (sheet) deleteReservedRecord_(sheet, recordKey);
    lock.releaseLock();
  }
}

function assertAllowedUser_() {
  const email = normalizeEmail_(Session.getActiveUser().getEmail());
  const raw = PropertiesService.getScriptProperties().getProperty(FAB20.ALLOWLIST_PROPERTY);
  let allowed = [];

  try {
    const parsed = JSON.parse(raw || "null");
    if (Array.isArray(parsed)) allowed = parsed.map(normalizeEmail_).filter(Boolean);
  } catch (error) {
    allowed = [];
  }

  if (!email || allowed.indexOf(email) === -1) {
    throw new Error("Access denied. This Google account is not authorized for the FAB-20 Sheets POC.");
  }
  return email;
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(FAB20.SPREADSHEET_ID_PROPERTY);
  if (!id) throw new Error("Test spreadsheet is not initialized. Ask the owner to run ownerInitializeTestSpreadsheet().");
  return SpreadsheetApp.openById(id);
}

function ensureStoreTabs_(spreadsheet) {
  FAB20.STORES.forEach(store => {
    let sheet = spreadsheet.getSheetByName(store.name);
    if (!sheet) sheet = spreadsheet.insertSheet(store.name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, FAB20.HEADERS.length).setValues([FAB20.HEADERS.slice()]);
      sheet.setFrozenRows(1);
    } else {
      const actual = sheet.getRange(1, 1, 1, FAB20.HEADERS.length).getValues()[0];
      if (actual.join("|") !== FAB20.HEADERS.join("|")) {
        throw new Error("Unexpected header structure in tab: " + store.name);
      }
    }
  });
}

function removeEmptyDefaultSheet_(spreadsheet) {
  const defaultSheet = spreadsheet.getSheetByName("Sheet1");
  if (defaultSheet && defaultSheet.getLastRow() === 0 && spreadsheet.getSheets().length > 1) {
    spreadsheet.deleteSheet(defaultSheet);
  }
}

function upsertReservedRecord_(sheet, key, record) {
  const row = findRecordRow_(sheet, key);
  const values = [[key, JSON.stringify(record), new Date().toISOString()]];
  if (row) sheet.getRange(row, 1, 1, values[0].length).setValues(values);
  else sheet.appendRow(values[0]);
}

function readRecord_(sheet, key) {
  const row = findRecordRow_(sheet, key);
  if (!row) return null;
  const values = sheet.getRange(row, 1, 1, 3).getValues()[0];
  return { key: values[0], record: JSON.parse(values[1]), updatedAt: values[2] };
}

function deleteReservedRecord_(sheet, key) {
  const row = findRecordRow_(sheet, key);
  if (row) sheet.deleteRow(row);
}

function findRecordRow_(sheet, key) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const match = sheet.getRange(2, 1, lastRow - 1, 1)
    .createTextFinder(key).matchEntireCell(true).findNext();
  return match ? match.getRow() : 0;
}

function normalizeEmail_(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
