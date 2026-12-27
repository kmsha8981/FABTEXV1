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
- Supplier List content is hidden by default whenever Business Setup opens. The Supplier List heading and supplier count remain visible while collapsed.
- The user can expand or collapse Supplier List content with the Show Supplier List / Hide Supplier List control. Search, status filter, table, row actions and pagination are shown when expanded. The expanded state is not persisted.
- Search and status-filter changes return the list to page 1.
- Previous and Next are disabled at their respective pagination boundaries.

## Data and integration boundaries
- Supplier Master uses the existing offline-first IndexedDB implementation.
- No database schema/store/index changes were included in the pagination update.
- Supplier Payment and Supplier Ledger accounting behavior remain separate modules and are not described as Supplier Management functionality.
- Purchase Entry fields and business rules remain governed by their own approved requirements.

## Business Setup appearance
- Business Setup uses the approved Champagne Sand palette: warm cream page background, soft ivory cards and table rows, coffee-brown active tabs, champagne table headers, dark-blue input text, and distinct dark-green Active / dark-red Inactive status text.
- The four redundant Supplier Details / Records helper texts were removed. The Supplier Master and Supplier List headings and all supplier fields and list controls remain.

## Verification status
- Static source review completed for the latest Business Setup changes.
- Owner reports GitHub Pages deployment completed on 2026-12-27.
- Android Tablet visual and functional verification of the latest colour, content-removal and Supplier List collapse/expand changes remains pending. Deployment is not treated as proof of runtime acceptance.
- Earlier Supplier Master pagination runtime/regression testing completion remains Owner-reported; detailed individual test results were not supplied.

