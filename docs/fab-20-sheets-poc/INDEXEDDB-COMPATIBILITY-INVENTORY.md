# FAB-20 — IndexedDB Compatibility Inventory

Status: source review notes; based on main-branch files reviewed 2026-12-20. No runtime source changes made.

## Reviewed source revisions

| File | Reviewed blob SHA | Role |
|---|---|---|
| js/fabtex-db.js | 39431134863f1a72e102d1244e2f056299602a0a | FABTEX_DB v3 schema/open |
| js/purchase-entry.js | 780d2183592cec754d986519d308b923fca33620 | Purchase Entry + supplier/master reads |
| js/barcode.js | 435723dcbdde1b682046cf8c2d87eaea22bf94fa | Barcode Generation and Transaction |
| js/business-setup.js | ec6ce7e42be677fc4b63659e894a02556c7c8793 | Supplier and Product Master |

## 1. Shared database wrapper

- FABTEXDB.open() returns a native IDBDatabase handle. It is not an abstract repository interface.
- Callers directly use db.transaction(), objectStore(), get/getAll(), index().get(), add(), put(), delete(), clear(), and transaction completion/abort events.
- A remote adapter cannot be substituted by changing only FABTEXDB.open(): a Google Apps Script RPC API is asynchronous and cannot provide a synchronous IDBDatabase-compatible transaction handle.
- Current open path also performs database upgrade logic and legacy Product Master database deletion. That lifecycle behavior must remain local-only / be isolated; it must never run against a remote data service.
- Existing schema has 11 stores and the keyPaths/indexes listed in API-CONTRACT-DRAFT.md.

## 2. Purchase Entry compatibility findings

Observed from js/purchase-entry.js:
- Reads suppliers and app_metadata for supplier dropdown and PO number allocation.
- Reads products and categories for Product Master dropdowns.
- Loads purchase_transactions for transaction listing/edit.
- savePurchase uses one native readwrite transaction across purchase_transactions, generic_code_balances, barcode_records, and app_metadata.
- It reads the existing purchase, all balances, all barcodes, all purchases, and nextPurchaseOrderNumber before applying duplicate PO / Generic Code checks and balance contribution reconciliation.
- Purchase edit adjusts prior and new Generic Code contributions; purchase delete restores/decrements balances and refuses to reduce below already-consumed stock.
- The server equivalent must be one savePurchase/deletePurchase command, not separate store RPCs. Preserve current validation and balance rules; review the complete file before coding exact payload schema.

## 3. Barcode compatibility findings

Observed from js/barcode.js:
- Uses stores barcode_records, generic_code_balances, purchase_transactions, sizes, colors.
- Startup calls rebuildMissingGenericCodeBalances(), which is a write operation across purchase_transactions, barcode_records, and generic_code_balances. It reconstructs balances from purchase contributions minus barcode quantities and may repair existing balance records. It can skip inconsistent historical codes and logs warnings.
- Barcode save/edit uses a readwrite transaction across barcode_records and generic_code_balances; quantity is deducted/adjusted based on Generic Code stock.
- Barcode delete uses a readwrite transaction across barcode_records and generic_code_balances and restores quantity.
- Barcode status activate/deactivate writes barcode_records only.
- Other reads load barcode_records, balances, purchase transactions, sizes, and colors.
- Important integration risk: moving startup reconstruction to a remote backend means a screen load may mutate server data. It must be explicitly modeled as a guarded reconciliation command with audit/journal, not hidden inside a generic read. Do not silently change when/how this runs; preserve current behavior only after Owner-approved implementation design and tests.

## 4. Business Setup compatibility findings

Observed from js/business-setup.js:
- Supplier save spans suppliers and metadata to allocate nextSupplierNumber and enforce unique normalizedName.
- Supplier backup currently exports suppliers + app_metadata; restore clears and repopulates those two stores.
- Product Master CRUD operates on products/categories/sizes/colors/brands; each list enforces unique normalizedName and updates status.
- Product Master backup/restore spans all five master stores plus metadata.
- Restore operations are destructive multi-store writes in IndexedDB. A Sheets implementation must first create and verify a snapshot and validate all records; do not expose restore to ordinary users without explicit owner confirmation.
- Supplier and master flows should be included in compatibility regression even though initial business workflow emphasis is Purchase and Barcode.

## 5. Compatibility strategy

Do not attempt to preserve the native IDBDatabase API over remote RPC. Introduce a deliberately asynchronous data-service contract and migrate call sites only in separate, reviewable ticket-scoped commits after operation contracts and tests exist.

Recommended command boundaries:
- Supplier: listSuppliers, saveSupplier, deleteSupplier, exportSupplierSnapshot, validate/restoreSupplierSnapshot.
- Masters: listMasterRecords, saveMasterRecord, setMasterStatus, exportMasterSnapshot, validate/restoreMasterSnapshot.
- Purchase: listPurchases, getPurchase, savePurchase, deletePurchase.
- Barcode: loadBarcodeWorkspace (read-only), reconcileGenericCodeBalances (explicit audited command), saveBarcode, deleteBarcode, setBarcodeStatus.
- Snapshot operations: createSnapshot, validateSnapshot, restoreSnapshot (owner-only).

## 6. Unresolved design gates

1. Confirm exact barcode balance adjustment semantics for editing a barcode when Generic Code is changed or quantity is changed; derive from the complete persistBarcodeRecord implementation and add tests.
2. Define reconciliation scheduling/trigger and user-visible result for rebuildMissingGenericCodeBalances; do not let ordinary read APIs mutate state.
3. Decide internal operation journal storage without silently changing the approved 11-store business schema. Prefer a separately documented system tab or a reserved internal namespace in metadata; owner review required before adding a tab.
4. Confirm recordVersion/expectedVersion rules for every existing record shape; current code is not uniformly versioned.
5. Establish Apps Script payload/response size limits and batch strategy against synthetic data before any production-like volume assumptions.

## 7. Non-negotiable safety

- No IndexedDB data deletion, migration, or schema upgrade in this work package.
- No live Purchase/Barcode app switch until isolated API tests, failure-injection tests, and module regression tests pass.
- No change to approved UI or business rules.
- Existing GitHub Pages production remains unchanged; owner controls merge and deployment/cutover.
