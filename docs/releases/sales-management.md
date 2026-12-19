# Sales Management

## Fields

### Sales Entry
- Sales Number.
- Sales Date.
- Customer (Walk-in default in the approved initial design).
- Product Search.
- Barcode input / manual product lookup fallback.
- Sales item list with Product, Sales Rate, Quantity, Amount and Remove action.
- Payment Mode.
- Paid Amount.
- Subtotal.
- Net Amount.
- Outstanding Amount.
- Save Sale action.

### Sales Transactions
- Transaction search.
- Sales Number, Date, Customer, item count, Net Amount, Paid Amount and Outstanding Amount.
- Edit and Print actions.

## Logic

- Product search matches Barcode Reference, Generic Code, Product Name, Category, Size, Colour, Brand and Unit.
- Product candidates are read from active Barcode records and eligible Purchase/Generic Code records in the shared FABTEX database.
- Products with no available Generic Code quantity are excluded from the Generic Code-based results; active barcode records are also searchable.
- Selecting a product adds it to the sale. Selecting the same product again increases its quantity.
- Quantity is maintained as a positive whole number; the line amount is Sales Rate × Quantity.
- Subtotal and Net Amount are calculated from the sum of sales line amounts.
- Outstanding Amount = Net Amount − Paid Amount, with a lower bound of zero.
- Paid Amount cannot exceed Net Amount.
- Sales requires at least one item and a customer before saving.
- Sales transactions are stored in a local IndexedDB database named FABTEX_SALES_DB, in the sales_transactions store; the metadata store holds the next sales number.
- Saved transactions can be loaded for editing, searched in transaction history and printed.
- Sales currently reads product/stock information from Barcode and Purchase data; inventory deduction and Generic Code/barcode stock posting are not implemented in the current stage.

## Pending

- Complete browser functional testing of product search, manual barcode fallback, adding/removing items, quantity/rate edits, totals and payment validation.
- Confirm actual barcode scanner/device behaviour; manual search fallback must remain usable when camera scanning is unavailable.
- Test Save, reload, retrieval, transaction search, Edit and Print, including duplicate-save prevention and data integrity.
- Confirm customer master integration and the intended Walk-in/customer selection behavior.
- Owner decision is required for inventory deduction, Generic Code/barcode stock updates, and rollback rules before stock posting is implemented.
- Confirm whether Sales remains in a separate IndexedDB database or is integrated into the shared FABTEX database; do not migrate data without approval and backup.
- Verify offline save/reload and error handling.
- Verify invoice print layout and output.
- Verify Android tablet landscape and portrait layouts and touch interactions.
- End-to-end browser, IndexedDB and device testing, and final Owner review remain pending.
