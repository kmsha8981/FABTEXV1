# Purchase Management

## Current verified scope

- Purchase Entry uses the approved Product and Category selections; Size, Colour and Brand are Product Master attributes for Barcode Management and are not Purchase Entry fields.
- Supplier Payments are documented separately in [Supplier Payment release notes](supplier-payment.md); do not combine Supplier Payment behavior with Purchase Entry.
- The Purchase Entry release note does not authorize Purchase Returns or additional payment/allocation workflows.

## Fields

### Purchase Entry
- PO Number — generated purchase order reference.
- Purchase Date.
- Supplier Name.
- Supplier Invoice No.
- Supplier Invoice Date.
- Product.
- Category.
- Generic Code.
- Quantity.
- Unit.
- Purchase Rate.
- Item Amount.
- Total Items and Total Quantity.
- Gross Amount.
- Bill Discount.
- Net Bill Amount.
- Payment Mode.
- Paid Amount.
- Balance Amount.
- Payment Status.

### Purchase Transactions
- Search by PO Number, supplier or supplier invoice.
- From Date and To Date filters.
- Supplier filter.
- Transaction list with PO Number, Purchase Date, Supplier Name, Supplier Invoice No., Total Items, Net Bill Amount, Paid Amount and Balance Amount.
- View, Edit and Delete actions.

## Logic

- Item Amount = Quantity × Purchase Rate.
- Gross Amount is the sum of purchase item amounts.
- Net Bill Amount = Gross Amount − Bill Discount; the result is not allowed below zero.
- Balance Amount = Net Bill Amount − Paid Amount.
- Purchase line requires Product, positive Quantity, Unit and a valid non-negative Purchase Rate.
- Purchase save requires Purchase Date, Supplier Name and at least one item.
- Bill Discount cannot exceed Gross Amount.
- Paid Amount must be between zero and Net Bill Amount.
- Payment Status is calculated as Paid, Partial Payment or Due based on Balance Amount and Paid Amount.
- Payment Mode Cash, UPI or Bank Transfer fills the current outstanding amount when selected from blank/Credit; switching among non-Credit modes preserves the entered Paid Amount. Credit sets Paid Amount to zero and disables the field.
- Generic Code format: first two English letters of Product + first two English letters of Category + last three digits of PO Number + three-digit purchase-line sequence (for example, SHME003-001).
- Product and Category options are read from Product Master; historical values are retained when editing older transactions.
- Purchase transactions are stored in the shared FABTEX IndexedDB database. Add/Edit/Delete updates the corresponding Generic Code available balances atomically.
- New PO number allocation occurs only in the successful save transaction. Reload, Reset and Edit do not consume a PO number. A stale number from another open tab is rejected.
- Duplicate PO Numbers and duplicate Generic Codes are rejected under the implemented duplicate checks.
- Deleting a purchase transaction is prevented when the resulting balance would make available Generic Code quantity negative because barcode records have consumed stock.
- Transaction history supports search, date and supplier filters, and View/Edit/Delete.

## Current implementation boundaries

- Purchase Entry requirements, fields and UI remain governed by the approved Purchase Management requirements and UI approval. No Size, Colour or Brand controls are included in Purchase Entry.
- Supplier Payment is a separate Purchase Management submodule with its own release note and implementation boundary.

## Pending

- Complete browser runtime verification of Add, Edit, Delete, Cancel, Save, validations, confirmation dialogs and transaction persistence.
- Verify Generic Code balance changes and rollback for purchase Add/Edit/Delete, including barcode-consumed stock safeguards.
- Verify PO number behavior after repeated reloads, failed saves, edits and concurrent/stale tabs.
- Verify duplicate PO Number and Generic Code rejection with real IndexedDB transactions.
- Verify offline reload and data retrieval.
- Verify Android tablet landscape and portrait layouts and touch interactions.
- Full end-to-end testing and final Owner verification remain pending where not yet confirmed.
