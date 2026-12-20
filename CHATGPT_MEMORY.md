# CHATGPT_MEMORY

Last verified repository/documentation snapshot: 2026-12-21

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
- FAB-14 — GitHub Pages and project documentation.
- FAB-15 / FAB-16 — Purchase Entry UI and JavaScript implementation.
- FAB-19 — separately tracked Sales Entry.
- FAB-20 — Cancelled; no further Google Apps Script / Google Sheets integration authorized.
- FAB-25 — Supplier Payment implementation and release documentation.
- FAB-27 — Opening Stock transaction lifecycle and approved shared-stock dependency with Barcode Management.

## Current Repository / PR State
- PR #109 (FAB-12 Opening Stock / Barcode integration) was merged by Owner on 2026-12-20; merge commit: 5610413ae344338fbb0f34838d6788d5ef9c57d7. Runtime and Android tablet landscape/portrait verification remain pending unless separately confirmed.
- PR #119 (FAB-19 Sales metadata consolidation) was merged by Owner on 2026-12-20; merge commit: 4c19d305a337c774ae54c3bf940a7b47da166918. Owner reports GitHub Pages deployment completed. The live site could not be independently fetched in this verification session; do not claim independent live verification.
- Documentation refresh branch: FAB-14-project-documentation-refresh was previously created from main; its current status has not been rechecked.
- Do not treat a merged PR or Owner-reported deployment as proof of browser/IndexedDB or device runtime testing.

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

## Sales Entry
- Sales Entry is separately tracked under FAB-19.
- PR #119 merged the Sales metadata consolidation into main (merge commit `4c19d305a337c774ae54c3bf940a7b47da166918`).
- Current main source uses `app_metadata` for Sales numbering; `sales_metadata` is no longer a defined object store and is referenced only by the one-time migration/removal code.
- `FABTEX_DB` schema version is 7. Existing `sales_metadata` records are copied into `app_metadata` during the versionchange transaction with conflict protection; the old store is deleted only after successful copy. Any remaining `FABTEX_SALES_DB` transactions/metadata are backed up, migrated and verified before legacy database deletion.
- Owner reports GitHub Pages deployment completed after PR #119. Independent live-site fetch and actual browser/IndexedDB migration were not completed in this verification session.
- Pending runtime verification: backup download and confirmation; DB v6→v7 upgrade; identical/conflicting metadata handling; legacy database migration/deletion; Sales numbering after reload; no-loss checks for other stores; offline behavior; Android tablet landscape/portrait.
- No production database was accessed or changed during development. Actual migration occurs only in the Owner's browser after backup confirmation.
- Syntax checks do not establish functional readiness.
- Do not implement inventory deduction or Generic Code/Barcode stock posting without Owner-approved posting and rollback rules.
- Do not mix Sales Entry with Purchase or Barcode scopes.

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
