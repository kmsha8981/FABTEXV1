# Purchase Management

## Current verified scope
- Purchase Entry uses the approved Product and Category selections; Size, Colour and Brand are not Purchase Entry fields.
- Supplier Payments are documented separately in supplier-payment.md.
- Purchase Returns and additional payment/allocation workflows are not included in this Purchase Entry release note.

## Purchase Entry fields
- PO Number, Purchase Date, Supplier Name, Supplier Invoice No., Supplier Invoice Date.
- Product, Category, Generic Code, Quantity, Unit, Purchase Rate, Item Amount.
- Total Items, Total Quantity, Gross Amount, Bill Discount, Net Bill Amount.
- Payment Mode, Paid Amount, Balance Amount and Payment Status.

## Purchase Transactions
- Search by PO Number, supplier or supplier invoice.
- From Date, To Date and Supplier filters.
- Transaction list includes PO Number, Purchase Date, Supplier Name, Supplier Invoice No., Total Items, Net Bill Amount, Paid Amount and Balance Amount.
- View, Edit and Delete actions.

## Documented business rules
- Item Amount = Quantity × Purchase Rate.
- Gross Amount is the sum of purchase item amounts.
- Net Bill Amount = Gross Amount − Bill Discount; it cannot be below zero.
- Balance Amount = Net Bill Amount − Paid Amount.
- Purchase line requires Product, positive Quantity, Unit and valid non-negative Purchase Rate.
- Purchase save requires Purchase Date, Supplier Name and at least one item.
- Bill Discount cannot exceed Gross Amount. Paid Amount must be between zero and Net Bill Amount.
- Payment Status is calculated as Paid, Partial Payment or Due from Paid Amount and Balance Amount.
- Payment Mode Cash, UPI or Bank Transfer fills current outstanding amount when selected from blank/Credit; switching among non-Credit modes preserves entered Paid Amount. Credit sets Paid Amount to zero and disables the field.
- Generic Code construction: first two English letters of Product + first two English letters of Category + last three digits of PO Number + three-digit purchase-line sequence (example: SHME003-001).
- Product and Category options are read from Product Master; historical values are retained when editing older transactions.
- Source implementation contains shared IndexedDB transaction handling for purchase records and Generic Code balances. These behaviors still require runtime acceptance testing.
- PO allocation, duplicate checks and safeguards are implemented in source; verify them in browser before treating them as runtime accepted.

## Scope boundaries
- Purchase Entry fields and UI remain governed by the approved Purchase Management requirements and UI approval.
- Supplier Payment is a separate submodule with its own release note and ledger boundary.
- Do not infer Purchase Returns, bill settlement/allocation, advance adjustment or other unapproved workflows.

## Pending verification
- Browser runtime Add, Edit, Delete, Cancel, Save, validation and confirmation dialogs.
- IndexedDB persistence/retrieval and transaction rollback.
- Generic Code balance changes and rollback for purchase Add/Edit/Delete, including barcode-consumed stock safeguards.
- PO number behavior after reloads, failed saves, edits and concurrent/stale tabs.
- Duplicate PO Number and Generic Code rejection using real IndexedDB transactions.
- Offline reload and data retrieval.
- Android tablet landscape and portrait layouts and touch interactions.
- Final Owner verification.

Status snapshot: 2026-12-21. Source-level implementation descriptions are not a substitute for runtime verification.
