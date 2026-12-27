# Supplier Management

## Current active functionality
- Supplier Management is available under Business Setup.
- Supplier ID is generated sequentially by the system, beginning at S5001.
- Supplier Name and Address are required. Mobile Number and GST Number are optional.
- Duplicate Supplier Names are not accepted.
- Supplier records support Add, Edit, View, Delete and Active/Inactive status management.
- A supplier referenced by Purchase Entry cannot be deleted. The supplier can be marked Inactive, preserving existing purchase references.
- Supplier List search supports Supplier ID and Supplier Name.
- Supplier List can be filtered by Active and Inactive status.
- Purchase Entry supplier selection is a searchable dropdown populated from Supplier Master; free-text supplier entry is not allowed.
- Supplier List displays 5 records per page with Previous and Next controls only.
- Supplier List sorts newest records first using `createdAt` descending.
- Search and status-filter changes return the list to page 1.
- Previous and Next are disabled at their respective pagination boundaries.

## Data and integration boundaries
- Supplier Master uses the existing offline-first IndexedDB implementation.
- No database schema/store/index changes were included in the pagination update.
- Supplier Payment and Supplier Ledger accounting behavior remain separate modules and are not described as Supplier Management functionality.
- Purchase Entry fields and business rules remain governed by their own approved requirements.

## Verification status
- JavaScript syntax and static source checks passed before PR creation.
- Owner reports Android Tablet runtime testing and regression testing completed after merge and deployment.
- GitHub Pages deployment workflow completed successfully.
- Detailed per-test results were not supplied in this release-note update; this note records completion as Owner-reported and does not invent individual test outcomes.

