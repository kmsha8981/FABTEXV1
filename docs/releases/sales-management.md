# Sales Management

## Current documented fields

### Sales Entry
- Sales Number, Sales Date and Customer (Walk-in default in the approved initial design).
- Product Search.
- Barcode input / manual product lookup fallback.
- Sales item list with Product, Sales Rate, Quantity, Amount and Remove action.
- Payment Mode, Paid Amount, Subtotal, Net Amount and Outstanding Amount.
- Save Sale action.

### Sales Transactions
- Transaction search.
- Sales Number, Date, Customer, item count, Net Amount, Paid Amount and Outstanding Amount.
- Edit and Print actions.

## Documented implementation behavior
- Product search matches Barcode Reference, Generic Code, Product Name, Category, Size, Colour, Brand and Unit.
- Product candidates are read from active Barcode records and eligible Purchase/Generic Code records in the shared FABTEX database.
- Products with no available Generic Code quantity are excluded from Generic Code-based results; active barcode records are also searchable.
- Selecting a product adds it to the sale. Selecting the same product again increases its quantity.
- Quantity is maintained as a positive whole number; line amount is Sales Rate × Quantity.
- Subtotal and Net Amount are calculated from the sum of sales line amounts.
- Outstanding Amount = Net Amount − Paid Amount, with a lower bound of zero. Paid Amount cannot exceed Net Amount.
- Sales requires at least one item and a customer before saving.
- Existing source documentation records local IndexedDB persistence in FABTEX_SALES_DB / sales_transactions, with metadata for next sales number. Verify current source/runtime before relying on this as operationally accepted behavior.
- Saved transactions are intended to support reload, search, edit and print.
- Inventory deduction and Generic Code/Barcode stock posting are not verified as implemented and must not be assumed active.

## Pending verification
- Browser functional tests for product search, manual barcode fallback, adding/removing items, quantity/rate edits, totals and payment validation.
- Actual barcode scanner/device behavior; manual search fallback must remain usable if camera scanning is unavailable.
- Save, reload, retrieval, transaction search, Edit and Print, including duplicate-save prevention and data integrity.
- Customer master integration and Walk-in/customer selection behavior.
- Owner decision on inventory deduction, Generic Code/Barcode stock updates and rollback rules before stock posting.
- Confirm database architecture and do not migrate data without approval and backup.
- Offline save/reload and error handling.
- Invoice print layout and output.
- Android tablet landscape and portrait layouts and touch interactions.
- End-to-end browser, IndexedDB and device testing and final Owner review.

Status snapshot: 2026-12-21. This note records documented/source-level behavior, not a claim of runtime acceptance.
