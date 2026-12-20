# Supplier Payment — Release Notes

## Current verified functionality

- Payment Entry and Payment Transactions screens are available.
- Payment numbers use the `SP` prefix and sequential numbering.
- Payment fields: Payment No, Payment Date, Supplier, Payment Amount, Entry Type (edit mode only), Payment Mode, Reference No and Remarks.
- Payment modes: Cash, UPI, Card and Bank Transfer.
- Payment Transactions supports searching/filtering by payment number, supplier, payment mode and date range.
- Existing transactions provide View, Edit and Cancel actions.
- Editing an existing transaction updates that record; it does not create a second payment.
- Entry Type is exposed only while editing an existing transaction. New Payment Entry hides this control; Clear and successful Save return the form to the normal entry state.
- Supplier Ledger calculation treats Purchase as Debit, existing Purchase Paid as Credit, Supplier Payment as Credit, and an Opening Balance entry as Debit.
- Supplier balance summary displays Opening Balance, Total Purchase, Total Payment and Closing Balance.
- Payment records are stored locally in the existing `supplier_payments` IndexedDB store. The module is designed for offline use.

## Excluded functionality

- Bill-wise settlement or allocation.
- Multiple-bill settlement.
- Advance adjustment.
- Purchase Return posting into the Supplier Payment ledger flow.
- Inventory or stock updates.

## Verification status

**Verified from source and deployment records**
- Entry Type visibility correction merged into the default branch.
- GitHub Pages deployment workflow for the merged correction completed successfully.

**Pending runtime verification**
- Browser-level Add, Edit, Cancel, Save and validation checks.
- IndexedDB data persistence and retrieval checks on target devices.
- Offline/online behavior checks.
- Android tablet landscape and portrait layout checks.
- End-to-end Supplier Ledger reconciliation against representative records.

A successful GitHub Pages workflow confirms deployment workflow completion; it does not by itself establish runtime acceptance.
