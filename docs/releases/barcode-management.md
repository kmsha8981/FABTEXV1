# Barcode Management

## Current verified status

- Barcode Management remains limited to Barcode Generation and Barcode Transaction. Printing is an action within Barcode Transaction, not a separate submodule.
- The previously reported Generic Code dropdown/rendering issue was corrected; the Owner confirmed the screen was working after the fix. No currently confirmed open dropdown bug is recorded.
- Temporary runtime diagnostics and the read-only Generic Code Check are not part of the active UI and must not be reintroduced without a newly reported and authorized issue.

## Fields

### Barcode Generation
- Generic Code.
- Product.
- Category.
- Size.
- Colour.
- Unit.
- Purchase Rate.
- Sales Rate.
- Quantity.
- Amount.
- Generate action.
- Product Details Print action, available only after a successful save.

The following fields are intentionally excluded from the current implementation: Barcode Type, Barcode Number as a user-entry field, Primary Barcode and Remarks.

### Generated Barcode Records
- Record number.
- Barcode Reference.
- Generic Code.
- Product.
- Category.
- Size.
- Colour.
- Unit.
- Purchase Rate.
- Sales Rate.
- Quantity.
- Amount.
- Row actions: View, Edit, Delete and Print.
- Selected Generic Code record count, Total Records, Total Quantity, Total Amount and pagination.

### Barcode Transaction
- Search and filter controls.
- Transaction/record details.
- View, Edit, Print and status actions.

## Verified logic baseline

- Quantity must be a positive whole number.
- Amount = Sales Rate × Quantity.
- Saving a new barcode record deducts its saved Quantity from the Generic Code available balance using the existing IndexedDB transaction path.
- Editing adjusts available stock by the quantity difference. Changing the Generic Code of an existing record is not permitted by the implemented save logic.
- Deleting a barcode record restores its saved Quantity to the Generic Code balance.
- Product Details Print is available only after the record has been saved successfully and prints the saved record.
- Barcode label content is restricted to Sales Price and the Code 128 barcode graphic only. The barcode number is not displayed as readable text.
- Generated Barcode Records provide row-level View/Edit/Delete/Print actions.
- Existing database stores are used; the proposed integration does not add a new object store or schema version.

## Implementation pending runtime verification

- Code has been prepared to include Active Opening Stock Generic Codes alongside Purchase Entry Generic Codes in Barcode source lookup and shared available-balance reconciliation.
- The shared balance calculation is intended to include Purchase Entry quantities and Active Opening Stock quantities, less saved Barcode quantities, grouped by exact Generic Code.
- Opening Stock Generic Codes do not require Supplier ID validation. Existing Purchase Entry Supplier ID validation is retained.
- Opening Stock save/edit/cancel paths have been updated to recalculate the shared Generic Code balance.
- Cross-source Generic Code uniqueness checks have been added to the Purchase Entry and Opening Stock save paths.
- These changes are submitted in a Draft Pull Request and are not yet runtime-verified. Do not treat the Opening Stock integration as production-verified or deployed.

## Scope boundaries

- Barcode Type, Barcode Number as a user-entry field, Primary Barcode and Remarks remain excluded.
- Barcode label content remains limited to Sales Price and the Code 128 barcode graphic; the barcode number is not printed as readable text.
- No Barcode Scanning, separate Barcode Printing submodule, separate Barcode Dashboard or cloud synchronization is included.
- No new IndexedDB object store, index or schema migration is included in the pending integration.

## Pending verification

- Complete browser/IndexedDB runtime testing for Generate, confirmation, save, Print gating, View, Edit, Delete and transaction actions.
- Verify Opening Stock Generic Code lookup and Product/Category/Unit/Purchase Rate population.
- Verify shared balances across Purchase Entry, Active Opening Stock and saved Barcode quantities.
- Verify Opening Stock Edit replaces its previous contribution and Cancel excludes the cancelled record.
- Verify cross-source duplicate Generic Code rejection.
- Verify Purchase Entry Supplier ID validation remains unchanged and Opening Stock does not require Supplier ID.
- Verify atomic stock deduction, quantity-delta adjustment, delete restoration and rollback on failed/cancelled saves.
- Verify insufficient-stock and concurrent-save safeguards.
- Verify duplicate Barcode Reference rejection and multiple records for one Generic Code.
- Verify persistence after reload and offline operation.
- Verify barcode label output and printing on the target browser/printer.
- Verify Android tablet landscape and portrait layouts and touch interactions.
- Final Owner verification and approval remain pending.
