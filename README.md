# FABTEXV1

FABTEX Retail ERP — approved frontend and module development repository.

**Repository:** [kmsha8981/FABTEXV1](https://github.com/kmsha8981/FABTEXV1)  
**Live site:** [https://kmsha8981.github.io/FABTEXV1/](https://kmsha8981.github.io/FABTEXV1/)  
**Hosting:** GitHub Pages only. Cloudflare is not used.

Linear tickets and Owner-approved requirements are authoritative. This README is a high-level snapshot, not a replacement for ticket specifications or approvals.

## Project scope
- Purchase Management
- Supplier Management
- Barcode Management
- Separately tracked Sales Entry work where authorized by its existing ticket
- Shared application shell and navigation

The application UI is English. Android tablets are the primary target, with landscape and portrait support. Offline-first behavior and IndexedDB are used only within approved module scope.

## Current status

| Area | Reference | Current verified status |
| --- | --- | --- |
| Main frontend shell and navigation | FAB-13 | UI verification completed. Purchase and Barcode navigation collapse/expand behavior was Owner-confirmed. |
| GitHub Pages | FAB-14 | GitHub Pages is the approved host. Owner controls merge and deployment. |
| Purchase Management | FAB-8, FAB-9, FAB-15, FAB-16 | Approved requirements/UI remain the baseline. Refer to module notes and tickets for implementation and test status; runtime acceptance is not asserted here. |
| Supplier Management | FAB-18, FAB-33, FAB-34, FAB-35 | Supplier Master and latest Business Setup UI updates are deployed to GitHub Pages per Owner report. Supplier List pagination shows 5 records per page, latest-first. Supplier List starts collapsed with a Show/Hide control. Android Tablet runtime verification of the latest UI changes remains pending. |
| Supplier Payment | FAB-25 | Payment Entry, Payment Transactions and Supplier Ledger logic are present in source. Runtime acceptance remains pending. |
| Barcode Management | FAB-11, FAB-12 | Existing Barcode baseline is documented. Opening Stock Generic Code integration runtime verification remains pending; it is not a verified runtime-accepted feature. |
| Opening Stock | FAB-27 | Transaction lifecycle and approved shared-stock dependency are tracked. Integration runtime verification remains pending. |
| Sales Entry | FAB-19 | Separately tracked initial implementation exists. Functional browser/device acceptance remains pending; do not treat as production-ready. |
| Shared module loading and reopening | FAB-32 | Shared navigation guards and lifecycle cleanup are merged; Owner reports deployment complete. Browser/runtime, IndexedDB, offline/online and tablet regression verification remain pending. |

## Module status

### Supplier Management
- Supplier Management is located under Business Setup.
- Supplier records use system-generated sequential Supplier IDs beginning at S5001.
- Supplier Name and Address are required; Mobile Number and GST Number are optional.
- Duplicate Supplier Names are rejected.
- Supplier records support Add, Edit, View, Delete and Active/Inactive management.
- Suppliers referenced by Purchase Entry cannot be deleted; they may be marked Inactive while purchase references are retained.
- Supplier List search supports Supplier ID and Supplier Name; Active/Inactive filtering is available.
- Purchase Entry supplier selection uses a searchable Supplier Master dropdown; free-text supplier entry is not allowed.
- Supplier List pagination displays 5 records per page, with Previous/Next controls only, and sorts newest records first by `createdAt`.
- Supplier List content is collapsed by default whenever Business Setup opens. The Supplier List heading and supplier count remain visible; the user can expand or collapse the search, status filter, table, row actions and pagination using the Show Supplier List / Hide Supplier List control. Expanded state is not persisted.
- Owner reports GitHub Pages deployment completed for the latest Business Setup visual and Supplier List UI updates on 2026-12-27. Android Tablet runtime and functional verification of these latest changes remains pending; no detailed test results have been supplied.
- Supplier Payment/Ledger behavior is a separate scope and is not part of Supplier Management.

### Purchase Management
- Purchase Entry remains governed by its approved requirements and UI.
- Supplier Payment is a separate submodule; do not merge its ledger rules into Purchase Entry.
- Purchase Returns, Supplier Payments and Reports remain distinct submodules.
- Refer to docs/releases/purchase-management.md and docs/releases/supplier-payment.md for documented baselines and pending verification.

### Barcode Management
- Barcode Management contains Barcode Generation and Barcode Transaction. Printing is an action within Barcode Transaction.
- The previously reported Generic Code dropdown/rendering issue was corrected, and the Owner confirmed the screen was working.
- Temporary diagnostic UI was removed; do not reintroduce it without authorization.
- Opening Stock integration runtime testing remains pending. It must not be described as runtime-verified.

### Shared Module Loading and Reopening
- Shared navigation guards prevent an earlier asynchronous module request from replacing the currently selected screen.
- Module script loading is coordinated with navigation changes; repeated Supplier Ledger stylesheet injection is prevented.
- Purchase Entry and Backup & Recovery have lifecycle cleanup for their registered global listeners and scheduled resources.
- Owner reports this update is deployed to GitHub Pages. Browser/runtime reopening, IndexedDB regression, offline/online and Android tablet portrait/landscape verification remain pending.

### Sales Entry
- Sales Entry is separately tracked under its own existing ticket.
- Syntax/source checks alone do not establish functional readiness.
- Inventory deduction and Generic Code/Barcode stock posting must not be assumed active without explicit approval and verified implementation.

## Development and approval rules
1. Every development task must use its relevant existing Linear ticket.
2. Review requirements, approved UI and acceptance criteria before coding.
3. Obtain Owner approval before changing approved requirements, UI, fields, labels or business logic.
4. Use kmsha8981/FABTEXV1.
5. Include the Linear ticket number in branch names, commit messages and PR titles.
6. Keep HTML, CSS and JavaScript separate; reuse approved shared logic.
7. Use IndexedDB only where authorized; do not change schema or production data without approval and backup.
8. Test applicable CRUD, validation, confirmations, persistence, error handling, offline behavior and tablet layouts.
9. Submit work through Pull Requests. ChatGPT must not merge or deploy.
10. Owner reviews/merges and controls GitHub Pages deployment. Never use Cloudflare.
11. Record progress, pending work, bugs, tests, PRs, commits and deployment details in the relevant Linear ticket.
12. Do not delete repositories or branches without explicit authorization.

## Workflow
Linear ticket → requirements/UI review → Owner approval → ticketed GitHub branch → implementation → testing → Pull Request → Owner review/approval → Owner merge → GitHub Pages deployment → verification → Linear update.

## Important links
- [GitHub repository](https://github.com/kmsha8981/FABTEXV1)
- [Live FABTEX application](https://kmsha8981.github.io/FABTEXV1/)
- [Supplier Management requirements — FAB-18](https://linear.app/fabtex/issue/FAB-18/fab-sup-req-001-supplier-management-master-requirements)
- [Purchase Management requirements — FAB-8](https://linear.app/fabtex/issue/FAB-8/fab-pur-req-001-purchase-management-submodule-structure-and-complete)
- [Barcode Management — FAB-12](https://linear.app/fabtex/issue/FAB-12/fab-bar-sketch-002-barcode-management-ui-sketch-and-approval)
- [Opening Stock — FAB-27](https://linear.app/fabtex/issue/FAB-27/fab-inv-req-001-inventory-management-opening-stock-requirements-and)
- [Sales Entry — FAB-19](https://linear.app/fabtex/issue/FAB-19/fab-sal-impl-001-sales-entry-development-implementation)

---
Project status snapshot: 2026-12-27. Supplier Management merge and its earlier pagination deployment/runtime testing are recorded from GitHub metadata and Owner report. Latest Business Setup visual/content/collapse updates are deployed per Owner report; runtime verification of those latest changes remains pending. Other pending module/device checks remain explicitly identified above.
