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

## Logic

- Generic Code selector is populated from saved Purchase Entries and the shared Generic Code balance store; codes without positive available quantity are excluded.
- Selecting a Generic Code fills Product, Category, Unit and Purchase Rate from the associated Purchase Entry line.
- Active Size and Colour values are loaded from Product Master. Product-specific Size/Colour mapping is not available in the current master data, so no product-to-variant restriction is inferred.
- Quantity must be a positive whole number.
- Amount = Sales Rate × Quantity.
- Generate opens the save confirmation workflow and saves one barcode record containing the entered Quantity.
- Saving a new record deducts the full Quantity from the Generic Code available balance in the same IndexedDB read/write transaction. Available stock is checked again inside the transaction; failed or cancelled saves do not deduct stock.
- Editing adjusts available stock only by the quantity difference. Changing the Generic Code of an existing record is not permitted by the implemented save logic.
- Deleting a barcode record restores its saved Quantity to the Generic Code balance.
- Product Details Print is available only after the record has been saved successfully and prints the saved record.
- Generated Barcode Records are shown for the selected Generic Code, with 10 records per page and row-level View/Edit/Delete/Print actions.
- Barcode label content is restricted to Sales Price and the Code 128 barcode graphic only. The barcode number is not displayed as readable text.
- Purchase Generic Codes missing from legacy purchase lines can be derived in memory using the same Generic Code rule; stored purchase records are not rewritten.
- Generic Code balance reconciliation rebuilds/reconciles balances from purchase quantities and saved barcode quantities using existing database stores.
- Duplicate Barcode Reference/record ID insertion is rejected while multiple barcode records for the same Generic Code remain valid.
- Uses the existing shared FABTEX_DB stores; the current barcode work does not require a new object store or schema version.

## Scope boundaries

- Barcode Type, Barcode Number as a user-entry field, Primary Barcode and Remarks remain excluded.
- Barcode label content remains limited to Sales Price and the Code 128 barcode graphic; the barcode number is not printed as readable text.
- No Barcode Scanning, separate Barcode Printing submodule, separate Barcode Dashboard or cloud synchronization is included.

## Pending

- Complete browser/IndexedDB runtime testing for Generate, confirmation, save, Print gating, View, Edit, Delete and transaction actions.
- Verify atomic stock deduction, quantity-delta adjustment, delete restoration and rollback on failed/cancelled saves.
- Verify insufficient-stock and concurrent-save safeguards.
- Verify duplicate Barcode Reference rejection and multiple records for one Generic Code.
- Verify Generic Code reconciliation and legacy-code derivation against representative existing purchase records.
- Verify persistence after reload and offline operation.
- Verify barcode label output and printing on the target browser/printer.
- Verify Android tablet landscape and portrait layouts and touch interactions.
- Any remaining end-to-end verification and final Owner confirmation remain pending where not yet confirmed.
