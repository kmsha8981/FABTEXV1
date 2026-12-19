# FAB-20 — Google Sheets Server API Contract (Draft)

Status: ticket-scoped implementation contract draft  
Repository: kmsha8981/FABTEXV1  
Target branch: FAB-20-sheets-server-api-integration  
Hosting: Google Apps Script HTML Service; browser calls server via google.script.run  
Data: dedicated FAB-20 test spreadsheet only

## 1. Safety boundary

- Every callable server function independently authenticates the active Google identity against the server-side allow-list. Never accept identity, role, spreadsheet ID, or tab name from the browser.
- Spreadsheet ID is read only from server Script Properties.
- No generic arbitrary-sheet read/write endpoint is exposed.
- All requests are validated server-side against a fixed store allow-list and operation-specific schemas.
- This draft does not authorize production data, local IndexedDB deletion, migration, or production cutover.
- GitHub Pages production remains unchanged until owner review, merge, and separately approved deployment/cutover.
- Google Sheets is not an IndexedDB-equivalent transactional database. Multi-tab commands require a journal and compensating recovery and still cannot promise atomic rollback.

## 2. Existing logical stores

The current IndexedDB schema (FABTEX_DB v3) defines these stores and primary keys:

| Store | Primary key | Existing indexes |
|---|---|---|
| suppliers | supplierId | supplierName, unique normalizedName, status |
| app_metadata | key | none |
| products | id | unique normalizedName, status |
| categories | id | unique normalizedName, status |
| sizes | id | unique normalizedName, status |
| colors | id | unique normalizedName, status |
| brands | id | unique normalizedName, status |
| metadata | key | none |
| purchase_transactions | id | poNumber, purchaseDate |
| generic_code_balances | genericCode | availableQuantity |
| barcode_records | id | genericCode, status |

The Sheets representation remains a row envelope: recordKey, recordJson, updatedAt. Indexes must be implemented as validated server-side queries / duplicate checks; a sheet column is not automatically an IndexedDB index.

## 3. Transport envelope

Every client request supplies only an operation name, a stable operationId, and operation data. It must not supply a spreadsheet ID or tab name.

Request shape:

```json
{
  "operationId": "stable-client-generated-id",
  "operation": "store.getAll",
  "payload": { "store": "products" }
}
```

Success response:

```json
{
  "ok": true,
  "operationId": "same-id",
  "data": {},
  "meta": { "requestVersion": 1 }
}
```

Error response:

```json
{
  "ok": false,
  "operationId": "same-id",
  "error": { "code": "VALIDATION_ERROR", "message": "Safe user-facing message" }
}
```

Do not return stack traces, tokens, Script Properties, spreadsheet IDs, or internal credentials to the browser.

## 4. Proposed explicit server operations

Read-only primitives:
- getStoreRecords(store, query)
- getStoreRecord(store, recordKey)
- getStoreCounts()

Controlled writes:
- putStoreRecord(store, record)
- addStoreRecord(store, record)
- deleteStoreRecord(store, recordKey)

Application commands (preferred for cross-store behavior):
- saveSupplier(payload)
- saveMasterRecord(store, payload) — store restricted to products/categories/sizes/colors/brands
- savePurchase(payload) — one validated command spanning purchase_transactions, generic_code_balances, barcode_records, app_metadata as required by existing purchase logic
- deletePurchase(payload) — guarded balance reconciliation
- saveBarcode(payload) / deleteBarcode(payload) — exact behavior must be mapped from the current barcode module before implementation
- createSnapshot(), validateSnapshot(snapshotId), restoreSnapshot(snapshotId, confirmationToken)

The generic store primitives are not sufficient for business workflows and must not be used by the browser to bypass application-level validation. Cross-store business writes must use the named commands.

## 5. Validation and uniqueness

- Validate store name against the fixed allow-list.
- Validate primary key presence/type and require it to match the record's declared keyPath.
- Enforce unique normalizedName for suppliers/products/categories/sizes/colors/brands while holding the server lock.
- Enforce duplicate PO number and Generic Code rules in savePurchase using the existing Purchase rules.
- Validate status values and required fields according to existing module behavior; do not invent new business rules.
- Reject malformed JSON, oversized payloads, unknown fields where strict schemas are defined, and invalid numeric values.
- All writes carry recordVersion / expectedVersion where the current record supports it; reject stale updates rather than silently overwrite.

## 6. Locking, idempotency, and operation journal

- Acquire ScriptLock for every read-check-write or multi-tab mutation; use bounded wait and return a retryable LOCK_TIMEOUT error.
- Persist operationId and command status in a dedicated journal (implementation must reserve a documented internal tab or metadata namespace without colliding with application records).
- Repeated operationId with completed status returns the stored result; it must not apply the mutation twice.
- Record PREPARED before mutations, then per-step progress, then COMMITTED only after read-back verification.
- On partial failure, record RECOVERY_REQUIRED and execute a command-specific compensating action. If compensation cannot be verified, stop further writes and surface a recovery-required error for owner intervention.
- Do not claim atomicity: Apps Script/Sheets does not provide a transaction spanning tabs.

## 7. Backup and restore

- Snapshot all 11 stores with schema version, creation timestamp, per-store record counts, and content digest.
- Validate snapshot structure, key uniqueness, unique normalized names, and cross-record references before restore.
- Before any restore, create and verify a fresh pre-restore snapshot.
- Restore requires explicit owner confirmation; it must not be exposed as a routine browser action to all allow-listed users.
- A failed restore must stop and retain both snapshots and journal evidence; do not automatically clear data and retry.
- No production/local IndexedDB data is in scope for this POC phase.

## 8. Compatibility gates before module integration

- Inventory every IndexedDB transaction, store, index, and request used by Purchase Entry, Barcode Management, Supplier Management, and Business Setup.
- Preserve existing business rules and user-facing UI.
- Convert each multi-store IndexedDB transaction into one named server command; do not emulate a transaction with a sequence of unrelated browser calls.
- Barcode save/edit/delete behavior must be mapped from the complete current barcode source before implementing server commands.
- Verify Apps Script HTML Service packaging and script loading order without changing current GitHub Pages assets.
- Run synthetic tests only in the dedicated test spreadsheet.

## 9. Current evidence and limitations

- Dedicated test spreadsheet initialized with all 11 tabs.
- Owner-provided live screenshot evidence: write PASS, read PASS, exactMatch true, cleanup PASS; overall ok true.
- This proves only the synthetic metadata round-trip. It does not prove CRUD compatibility, concurrency safety, recovery, backup/restore, Purchase/Barcode behavior, or production suitability.
- Current local application uses native IndexedDB transactions, indexes, and unique indexes. Google Sheets cannot provide equivalent atomic multi-store semantics.

## 10. Approval gates

This document is a draft contract for implementation review. Before enabling business writes, complete source compatibility mapping, server-side tests, failure-injection tests, snapshot/restore tests, and separate Purchase and Barcode regression tests. Owner must review the resulting PR. Owner performs merge and any hosting cutover/deployment.
