# Supplier Payment — Release Notes

## Current documented functionality
- Payment Entry and Payment Transactions screens are present in the repository.
- Payment numbers use the SP prefix and sequential numbering.
- Payment fields: Payment No, Payment Date, Supplier, Payment Amount, Entry Type (edit mode only), Payment Mode, Reference No and Remarks.
- Payment modes: Cash, UPI, Card and Bank Transfer.
- Payment Transactions supports search/filter by payment number, supplier, payment mode and date range.
- Existing transactions provide View, Edit and Cancel actions.
- Editing an existing transaction updates that record rather than creating a second payment.
- Entry Type is exposed only while editing an existing transaction. New Payment Entry hides this control; Clear and successful Save return the form to the normal entry state.
- Supplier Ledger calculation treats Purchase as Debit, existing Purchase Paid as Credit, Supplier Payment as Credit, and an Opening Balance entry as Debit.
- Supplier balance summary displays Opening Balance, Total Purchase, Total Payment and Closing Balance.
- Payment records use the supplier_payments IndexedDB store. Offline behavior remains subject to runtime verification.

## Excluded functionality
- Bill-wise settlement or allocation.
- Multiple-bill settlement.
- Advance adjustment.
- Purchase Return posting into the Supplier Payment ledger flow.
- Inventory or stock updates.

## Verification status

**Verified from repository/deployment records**
- Entry Type visibility correction is merged into the default branch.
- GitHub Pages deployment workflow for that correction completed successfully.

**Pending runtime verification**
- Browser Add, Edit, Cancel, Save and validation.
- IndexedDB persistence and retrieval on target devices.
- Offline/online behavior.
- Android tablet landscape and portrait layouts.
- End-to-end Supplier Ledger reconciliation against representative records.
- Backup download and schema-upgrade verification where applicable.

A successful GitHub Pages workflow confirms deployment workflow completion only; it does not establish runtime acceptance.

Status snapshot: 2026-12-21.
