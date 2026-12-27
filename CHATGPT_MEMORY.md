# CHATGPT_MEMORY

Last verified repository/documentation snapshot: 2026-12-27 (Owner reports GitHub Pages deployment completed for FAB-33/FAB-34/FAB-35 Business Setup updates; runtime verification for those updates remains pending).

## Project Rules
- Owner: MSHA; final approval authority.
- Repository: kmsha8981/FABTEXV1.
- Live site: https://kmsha8981.github.io/FABTEXV1/
- GitHub only. Never use Cloudflare.
- ChatGPT must not merge PRs or deploy. Owner reviews, approves, merges and deploys GitHub Pages.
- Every task requires an existing Linear ticket. Do not create tickets without explicit permission.
- Include the relevant ticket number in branch names, commit messages and PR titles.
- Do not change approved requirements, UI, fields, labels or business logic without explicit Owner approval.
- Keep Purchase, Barcode, Opening Stock and separately authorized Sales work within their own ticket scopes.
- Do not modify production data or database schema without explicit approval and backup. Do not delete repositories or branches.
- Documentation must describe latest verified active state and distinguish completed, pending and unverified work.

## Mandatory Workflow
Existing Linear ticket → requirements/UI review → scope and acceptance criteria → Owner approval → GitHub branch/coding → testing → Pull Request → Owner review/approval → Owner merge → Owner GitHub Pages deployment → verification → Linear update.

## Relevant Tickets
- FAB-8 / FAB-9 — Purchase Management requirements and Purchase Entry UI approval.
- FAB-11 — Barcode Management requirements.
- FAB-12 — Barcode Management UI and implementation; includes approved shared Opening Stock Generic Code integration dependency.
- FAB-13 — Main frontend shell and side navigation; UI verification completed.
- FAB-32 — Shared module reopening lifecycle; PR #141 merged by Owner; documentation refresh is being completed before FAB-31.
- FAB-14 — GitHub Pages and project documentation.
- FAB-15 / FAB-16 — Purchase Entry UI and JavaScript implementation.
- FAB-19 — separately tracked Sales Entry.
- FAB-20 — Cancelled; no further Google Apps Script / Google Sheets integration authorized.
- FAB-25 — Supplier Payment implementation and release documentation.
- FAB-27 — Opening Stock transaction lifecycle and approved shared-stock dependency with Barcode Management.

## Current Repository / PR State
- PR #146 (FAB-28 Stock Movement Report async lifecycle) was merged by Owner on 2026-12-25; merge commit: `b3eab387891713a86caa104802323084a6e22aaf`. Owner reports GitHub Pages deployment completed. Owner reports fresh-open, repeated module-switch/reopen, data reload, CSV/Excel export, Android tablet portrait/landscape, repeated-navigation Console with no errors, and IndexedDB enumeration checks successful. Exact IndexedDB database name/version output was not supplied. FAB-28 Linear issue is Done.
- PR #141 (FAB-32 module reopening lifecycle) was merged by Owner on 2026-12-25; merge commit: `79cb3491bfe59fe9a6058f7b16d345af4e76c4df`. Owner reports GitHub Pages deployment completed. Browser runtime reproduction, console/network checks, IndexedDB regression, offline/online and Android tablet portrait/landscape verification remain pending; do not claim these passed.
- PR #109 (FAB-12 Opening Stock / Barcode integration) was merged by Owner on 2026-12-20; merge commit: 5610413ae344338fbb0f34838d6788d5ef9c57d7. Runtime and Android tablet landscape/portrait verification remain pending unless separately confirmed.
- PR #119 (FAB-19 Sales metadata consolidation) was merged by Owner on 2026-12-20; merge commit: 4c19d305a337c774ae54c3bf940a7b47da166918. Owner reports GitHub Pages deployment completed. The live site could not be independently fetched in this verification session; do not claim independent live verification.
- Documentation refresh branch: FAB-14-project-documentation-refresh was previously created from main; its current status has not been rechecked.
- Do not treat a merged PR or Owner-reported deployment as proof of browser/IndexedDB or device runtime testing.

## Supplier Management — FAB-18
- Linear issue: [FAB-18 — Supplier Management Master Requirements](https://linear.app/fabtex/issue/FAB-18/fab-sup-req-001-supplier-management-master-requirements).
- PR #154 (https://github.com/kmsha8981/FABTEXV1/pull/154) merged into `main` on 2026-12-27. Merge commit: `a020898b1e3a10bc233ddba2246b2e304488dba5`.
- GitHub Pages workflow run #169 completed successfully for the merge commit: https://github.com/kmsha8981/FABTEXV1/actions/runs/52045437192.
- PR changed only `modules/business-setup/business-setup.html`, `css/business-setup.css`, and the Supplier Management section of `js/business-setup.js`. No database schema/store/index changes; Product Master, Purchase Entry, Supplier Payment/Ledger and Barcode were outside this pagination change.
- Supplier List now displays 5 records per page, Previous/Next only, latest-first by `createdAt` descending; Search and Status Filter reset to page 1; boundary navigation controls are disabled.
- Owner reports Android Tablet runtime and regression testing completed after merge/deployment. Detailed individual test cases/results were not supplied in the conversation; record completion as Owner-reported, not independently witnessed by ChatGPT.
- Existing Supplier Master approved rules remain: system-generated sequential IDs from S5001; Supplier Name and Address required; Mobile Number and GST Number optional; duplicate Supplier Names rejected; used suppliers cannot be deleted and may be marked Inactive; searchable Supplier ID/Name and Active/Inactive filter; Purchase Entry supplier selector is a searchable Supplier Master dropdown with no free text.
- Documentation update is in progress under the existing FAB-18 scope: README Supplier Management status and `docs/releases/supplier-management.md` are being updated. Do not mark FAB-18 Done until the documentation PR is merged and the Linear status is confirmed.
- No Supplier Payment/Ledger accounting behavior or new business rules are included in FAB-18.

## Purchase Management
- Purchase Entry requirements and UI remain governed by FAB-8/FAB-9 and implementation tickets FAB-15/FAB-16.
- Supplier Payment is a separate submodule with its own release note. Purchase Returns, Supplier Payments and Reports must not be inferred from Purchase Entry scope.
- Supplier Payment source contains Payment Entry, Payment Transactions, sequential SP numbering, filters, View/Edit/Cancel and derived Supplier Ledger calculations. Opening Balance entries are classified as Debit in the ledger calculation.
- Supplier Payment runtime CRUD, IndexedDB, ledger reconciliation, offline and Android tablet tests remain pending unless subsequently verified by Owner.
- Do not claim Purchase Entry runtime persistence or stock behavior without checking current source and actual runtime.

## Barcode Management
- Barcode Management is limited to Barcode Generation and Barcode Transaction. Printing is an action within Barcode Transaction.
- Label content: Sales Price and Code 128 barcode graphic only; no readable barcode number or other text.
- Excluded fields remain excluded: Barcode Type, Barcode Number as user-entry field, Primary Barcode and Remarks.
- Earlier Generic Code dropdown/rendering issue was corrected; Owner confirmed the screen was working. Temporary diagnostics were removed.
- PR #109 proposes shared Generic Code balance reconciliation across Purchase Entry, Active Opening Stock and saved Barcode quantities; Opening Stock Edit replaces its contribution and Cancel excludes it.
- PR #109 includes cross-source Generic Code uniqueness validation and Supplier ID distinction: Purchase Entry retains existing Supplier ID validation; Opening Stock Generic Codes do not require Supplier ID.
- DB_VERSION remains 6 in the proposed changes; no new store/index/schema migration is proposed.
- PR #109 integration behavior remains pending browser/IndexedDB and Android tablet runtime verification. Do not claim it is deployed or verified.

## Opening Stock
- FAB-27 owns Opening Stock transaction lifecycle and active source quantities.
- Approved Generic Code uniqueness applies across Purchase Entry and Opening Stock.
- Opening Stock uses approved sequential OP numbering and Generic Code construction; cancelled records remain retained and are excluded from active stock contribution.
- Approved shared Barcode dependency: Active Opening Stock quantities contribute to shared balance; Edit replaces prior contribution; Cancel removes contribution.
- Do not introduce new schema/store/index/migration without separate explicit approval and backup.

## Backup & Recovery — FAB-29
- Approved static Backup & Recovery UI is present in main: `modules/settings/backup-recovery.html` and `css/backup-recovery.css`; action controls remain disabled placeholders.
- PR #126 (`FAB-29: Open Backup & Recovery from navigation`) was merged by Owner; merge commit `f469ff2e5efce407f5192c8005948f12931058e6`.
- Main `js/app.js` contains the Backup & Recovery navigation handler and loader; verified main file blob SHA `2267fa02db298232af56ece23329a3736aba60d7`.
- Owner reports GitHub Pages deployment completed on 2026-12-21. Live-site and Android tablet landscape/portrait runtime verification remain pending.
- Scope completed to date is static UI plus navigation/display only. No backup/restore JavaScript, IndexedDB access, database writes, schema changes or data operations exist in this work.
- Backup/Restore functionality is NOT APPROVED; do not begin implementation or operate on live data until explicit Owner approval. FAB-29 remains In Progress.

## Sales Entry
- Sales Entry is separately tracked under FAB-19.
- PR #119 merged the Sales metadata consolidation into main (merge commit `4c19d305a337c774ae54c3bf940a7b47da166918`).
- Main baseline uses `app_metadata` for Sales numbering and has `FABTEX_DB` schema version 7. The deployed Owner-provided Inspector report showed the live database at version 6, with `app_metadata.nextSalesNumber=1002` and `sales_metadata.nextSalesNumber=1004`; `sales_metadata` still exists there.
- Owner explicitly approved treating both counter values and all current `sales_transactions` as Sales test data, clearing Sales transactions only, retiring `sales_metadata`, and resetting `app_metadata.nextSalesNumber` to 1000.
- Under FAB-19 branch `FAB-19-sales-test-data-cleanup`, `js/fabtex-db.js` now clears only `sales_transactions` and sets the shared Sales counter to 1000 during the v6→v7 versionchange transaction. It skips the old `nextSalesNumber` record while retiring `sales_metadata`; other `sales_metadata` keys still follow the existing conflict-safe migration. The existing pre-upgrade full `FABTEX_DB` backup download and explicit saved-backup confirmation remain mandatory.
- Non-Sales stores and other databases are not targeted by this cleanup. No live browser database was accessed or modified during development.
- PR #123 (`FAB-19: Clear approved Sales test data and reset numbering`) has been merged by Owner; the merged `main` `js/fabtex-db.js` content SHA is `21f814354c5bce58a7619022bf37ebfdd201a7e6`, matching the reviewed PR file. Owner reports GitHub Pages deployment completed on 2026-12-21.
- The deployed code keeps the existing full `FABTEX_DB` backup download and explicit saved-backup confirmation before schema upgrade. On v6→v7 upgrade it clears only `sales_transactions`, sets `app_metadata.nextSalesNumber=1000`, skips the old `sales_metadata.nextSalesNumber`, and retires `sales_metadata` through the versionchange transaction. No other store or database is targeted by this cleanup.
- Live site could not be independently fetched in this verification session. No browser/IndexedDB runtime result has yet been provided after deployment; do not claim that Sales records were actually cleared or that the counter is live at 1000 until the Owner runs the deployed app and confirms the post-upgrade Inspector report.
- Pending Owner-browser verification: save the full backup when prompted; confirm `FABTEX_DB` version 7, `sales_metadata` absent, `sales_transactions` empty, `app_metadata.nextSalesNumber=1000`, and all Purchase, Supplier Payment, Opening Stock, Barcode, Generic Code and other non-Sales records unchanged. Runtime/offline/Android tablet tests remain pending.
- Do not implement inventory deduction or Generic Code/Barcode stock posting without Owner-approved posting and rollback rules.
- Do not mix Sales Entry with Purchase or Barcode scopes.

## Stock Movement Report Lifecycle — FAB-28
- PR #146 (`FAB-28: Prevent stale Stock Movement Report loads on navigation`) was merged by Owner; merge commit: `b3eab387891713a86caa104802323084a6e22aaf`.
- Branch: `fix/FAB-28-stock-report-async-lifecycle`; head commit: `0673879f30828b083396d1cc33e3f5819b199442`.
- Modified `js/app.js` and `js/stock-movement-report.js` only. The report registers a cleanup hook in the existing FAB-32 navigation lifecycle; pending asynchronous IndexedDB work checks that the report instance remains active before rendering or updating controls, and a database connection opened after navigation is closed.
- No CSV/Excel export logic, report calculations, UI, database schema or stored data were changed.
- Owner reports GitHub Pages deployment completed and verified: fresh application open, report open, switching to another module and reopening, repeated module switching, data reload on every reopen, CSV/Excel exports, and Android tablet portrait/landscape.
- Android tablet Eruda Console inspection was performed by the Owner on 2026-12-25. Console operation was confirmed: `document.title` returned `FABTEX ERP`, `typeof window.indexedDB` returned `object`, and the application URL expression returned the GitHub Pages URL. A deliberate `console.error("FABTEX ERROR DISPLAY TEST")` appeared in red, confirming error display; this synthetic message was not an ERP defect. A top-level `await` SyntaxError was caused by the Eruda execution context and is not an ERP defect.
- Owner subsequently reports that the repeated-navigation Console test showed no errors. Record this as Owner-reported: no FABTEX runtime errors observed during the repeated-navigation test. The supplied evidence does not include a final screenshot, so do not describe this as independently verified by ChatGPT.
- Owner subsequently confirmed the remaining IndexedDB enumeration check as successful. Record this as Owner-reported success; the exact database name/version output was not supplied in the chat, so do not invent those values.
- Owner approved final verification and requested closure; Linear FAB-28 is now marked Done. No further FAB-28 code changes are required.
- No code or database changes were made during this inspection.

## Shared Module Lifecycle — FAB-32
- Earlier PR #141 is merged into `main`; merge commit: `79cb3491bfe59fe9a6058f7b16d345af4e76c4df`. Owner reported its GitHub Pages deployment completed on 2026-12-25.
- PR #149 (`FAB-32: Reset Product Master initialization guard on module reopen`) was merged by Owner and deployed per Owner confirmation on 2026-12-26.
- PR #149 branch: `FAB-32-product-master-reopen-guard-fix`; implementation commit: `97a5b42cefb8395ba55707d475d09099f7199096`; merge commit: `7f8c1f540bd287496f23e4dfdd61880783eb7a1c`.
- PR #149 changes only `js/app.js`: it resets `content.dataset.productMasterSingleReady` alongside the existing Product Master readiness guards when Business Setup markup is recreated. `js/business-setup.js`, HTML, CSS, IndexedDB schema and stored data were not changed by PR #149.
- Static review confirmed the Product Master IIFE uses `productMasterSingleReady` as its initialization guard and the Business Setup loader now clears that exact guard before loading the recreated module markup.
- Owner confirmed PR #149 Merge & Deploy Completed on 2026-12-26. This is Owner-reported deployment; ChatGPT has not independently verified the live site.
- Product Master first-open/reopen behavior, five repeated reopen cycles, Supplier List regression, Console, IndexedDB preservation, offline/online and Android tablet portrait/landscape runtime checks remain pending until the Owner reports results. Do not claim the original runtime defect is fixed solely from merge/deployment.
- No HTML, CSS, UI, business rules, IndexedDB schema, database data or records were changed in PR #149.

## Shared Frontend / Hosting
- FAB-13 main frontend shell and navigation UI verification completed.
- Purchase and Barcode navigation collapse/expand behavior was Owner-confirmed.
- GitHub Pages is the only approved hosting platform; Owner controls merge and deployment.

## Documentation Rules
- README and module release notes must show current verified active state, not development history.
- Release notes must not include ticket numbers, PR details or commit IDs.
- Mark pending runtime/device tests explicitly.
- Update documentation only within an existing relevant Linear ticket and approved scope.
- After Owner merge/deployment, verify repository and live site before describing changes as deployed.

## New Chat Startup Checklist
1. Read this file.
2. Fetch the relevant Linear ticket and review description, approvals, comments and current status.
3. Inspect current main branch, ticket branch, PR and code.
4. Verify runtime before claiming a feature is active or a bug is fixed.
5. Obtain Owner approval before approval-dependent work.
6. Never merge or deploy; Owner performs those actions.
7. Update this memory after each deployment cycle with the latest verified state, removing obsolete history.


## Latest Business Setup Updates — 2026-12-27

### FAB-33 — Champagne Sand Theme
- PR #166 (Supplier List table-header residual-blue correction) was merged into `main`; merge base for the subsequent Business Setup work is `863db66fee712e85823b5cb004e5413ce1b125e9`. Runtime visual verification remains pending unless separately confirmed by Owner.
- PR #167 applied the Owner-approved final Business Setup palette to `css/business-setup.css` only; merged into `main` on 2026-12-27. Merge commit: `863db66fee712e85823b5cb004e5413ce1b125e9`. Implementation commit: `9e68cce6d91a843c32d9adc47bcd38323656a355`. Owner reports GitHub Pages deployment completed on 2026-12-27.
- Final Business Setup palette includes Main Background `#F5F0E7`, Card `#FFFCF6`, Heading `#302B27`, Kicker `#806447`, active tab Coffee Brown `#604735` / white text, inactive tab Soft Ivory `#FFFCF6` / Coffee Brown text, table header `#F0E4D1` / `#604735`, table rows `#FFFCF6` / `#40372F`, input `#FFFEFA` with Dark Blue text `#12346D` and border `#D8C9B6`, Save `#E4C99B` / `#503B29`, Cancel `#FFFCF6` / `#604735`, Active status text `#23633B`, Inactive status text `#9B4545`.
- Owner reports GitHub Pages deployment completed on 2026-12-27. No Android Tablet runtime visual/functional verification result has been supplied for the final palette. Deployment is Owner-reported; runtime acceptance is not confirmed.

### FAB-34 — Business Setup Red-Marked Text Removal
- PR #168 merged into `main` on 2026-12-27. Merge commit: `1466f6ce932e5cfe966058a8bfd1985c050fad72`; implementation commit: `3089886a7dcec63669ed6ff349b6bb1d4bb103c1`.
- Only `modules/business-setup/business-setup.html` changed: four text elements removed — `Supplier Details`, `Enter the supplier information below.`, `RECORDS`, and `Search and review supplier records.`.
- `SUPPLIER MASTER`, `Supplier List`, supplier form fields, count, search, status filter, table, actions and pagination were preserved in source.
- Static review found no JavaScript references to the removed heading/kicker elements or IDs. Owner reports GitHub Pages deployment completed on 2026-12-27. Android Tablet visual/functional verification remains pending.

### FAB-35 — Supplier List Hide / Unhide
- Linear issue: [FAB-35 — Business Setup Supplier List Hide / Unhide](https://linear.app/fabtex/issue/FAB-35/fab-33-business-setup-supplier-list-hide-unhide).
- PR #169 merged into `main` on 2026-12-27. Merge commit: `6afebec30f34889e401bd3893f60203b444b5c34`; implementation head commit: `6b88a8a53bcaa770636e937032ba7403c087b227`.
- Files changed: `modules/business-setup/business-setup.html`, `css/business-setup.css`, `js/business-setup.js`.
- Supplier List content starts hidden on each Business Setup module initialization. Heading and supplier count remain visible. Toggle changes between Show Supplier List / Hide Supplier List and updates `aria-expanded`. Search, status filter, table, row actions and pagination are inside the collapsible content.
- No IndexedDB/database or supplier business logic changes were made.
- Static source review completed. Owner reports GitHub Pages deployment completed on 2026-12-27. Android Tablet runtime verification, expanded/collapsed interaction checks and regression checks remain pending; deployment does not establish runtime acceptance.

### Documentation / Verification Boundary
- Owner confirmed GitHub Pages deployment completed on 2026-12-27 for the merged Business Setup changes. This is Owner-reported deployment, not independent live-site verification.
- README and Supplier Management release note now reflect the deployed Business Setup UI state. Android Tablet runtime/functional verification remains pending until the Owner supplies test results.
