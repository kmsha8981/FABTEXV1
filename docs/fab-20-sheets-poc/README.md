# FAB-20 Google Sheets Read/Write POC

**Linear:** FAB-20 — [FAB-DB-001] Temporary Central Database using Google Sheets and Apps Script  
**Scope:** isolated, non-production proof of concept only.

## What this POC does

- Creates a dedicated test spreadsheet when the owner manually runs `ownerInitializeTestSpreadsheet()` from the Apps Script editor.
- Creates exactly 11 store tabs matching the current IndexedDB object-store names:
  `suppliers`, `app_metadata`, `products`, `categories`, `sizes`, `colors`, `brands`, `metadata`, `purchase_transactions`, `generic_code_balances`, and `barcode_records`.
- Uses a simple POC row envelope: `recordKey`, `recordJson`, `updatedAt`.
- Provides an allow-list-protected status check and one narrowly scoped read/write round-trip test in the `metadata` tab.
- The round-trip writes a synthetic reserved POC record, reads it back, verifies it, and deletes it under a script lock.

## Explicit limitations

- This is **not** an IndexedDB-compatible adapter and does not implement IndexedDB indexes, unique constraints, transactions, rollback, or multi-store atomicity.
- It does not connect to the FABTEX GitHub Pages application.
- It does not read, import, modify, or migrate any existing FABTEX or browser data.
- Do not enter real supplier, product, purchase, barcode, or other business records.
- The 11 tab names are confirmed from `js/fabtex-db.js`; the simple row envelope is only a storage experiment, not a finalized production schema.
- Google Sheets remains a limited development POC. Script locks serialize this test operation but do not provide database-grade transactions.

## Owner setup

1. Create or open a **separate Apps Script project** for this POC. Do not overwrite the earlier allow-list POC deployment.
2. Copy `Code.gs` and `Index.html` from this folder into that Apps Script project.
3. In **Project Settings → Script Properties**, configure:
   - `FABTEX_ALLOWED_EMAILS` = `["wrongrider150@gmail.com","kmsha8981@gmail.com"]`
   - `FABTEX_POC_OWNER_EMAIL` = the exact Google account email that owns/deploys this Apps Script project.
4. Save the project. From the Apps Script editor, select and manually run `ownerInitializeTestSpreadsheet` while signed in as the configured owner. Review and approve the Google authorization prompt. This creates a new empty spreadsheet and stores its ID in Script Properties as `FABTEX_TEST_SPREADSHEET_ID`.
5. Verify the spreadsheet is a new test-only file with the 11 expected tabs. Do not place any business data in it.
6. Deploy as a Web App using the previously tested restricted signed-in access setting. Keep anonymous access disabled. Use **Execute as: Me** only with the server-side allow-list guard intact.
7. Open the new Web App URL using each approved account. Test **Check Sheet Structure**, then **Run Read/Write Test**.

## Required test matrix

| Test | Expected result |
|---|---|
| Owner initializes spreadsheet | New dedicated empty test spreadsheet; 11 named tabs |
| Approved account checks structure | 11/11 tabs present; no missing tabs |
| Approved account runs round-trip | write PASS, read PASS, exactMatch true, cleanup PASS |
| Unapproved account calls server functions | Access denied |
| Blank/unavailable active-user identity | Access denied |
| Missing/malformed allow-list | Access denied |
| Spreadsheet ID property missing | Controlled setup-required error; no arbitrary spreadsheet access |
| Spreadsheet permission/availability failure | Error shown; no client-side bypass |

Repeat the round-trip more than once to confirm test markers are cleaned up and not duplicated. Do not test concurrent multi-user writes as a claim of database integrity.

## Security notes

- Authorization is checked server-side using only `Session.getActiveUser().getEmail()`; no client-supplied identity is accepted.
- Spreadsheet ID is read only from server-side Script Properties. No client can choose an arbitrary spreadsheet ID or tab.
- The owner initialization function requires the effective Apps Script user to match `FABTEX_POC_OWNER_EMAIL`.
- Never return owner OAuth tokens, script secrets, or spreadsheet contents to the browser beyond the harmless POC test result.
- Script Properties is configuration storage, not a dedicated secret vault. Restrict Apps Script editor access.

## Approval boundary

This POC approval does not authorize live FABTEX integration, IndexedDB changes, data migration, Purchase/Barcode code or UI changes, production data, production use, or production deployment. Any next stage requires separate technical review and explicit MSHA approval. Owner performs Apps Script deployment and GitHub merge/deployment.
