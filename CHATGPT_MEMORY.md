# CHATGPT_MEMORY

Last verified project snapshot: 2026-12-20

## Project Rules
- Project scope: FABTEX ERP Purchase Management, Barcode Management and separately authorized Sales Entry.
- Repository: `kmsha8981/FABTEXV1`.
- GitHub Pages: https://kmsha8981.github.io/FABTEXV1/
- GitHub only. Do not use Cloudflare.
- Owner MSHA is the final approval authority. Do not change approved requirements, UI, fields, labels or business logic without explicit approval.
- Every task must use an existing Linear ticket. Do not create tickets without explicit permission.
- Workflow: ticket and approved scope → owner approval → ticketed GitHub branch → coding → testing → PR → owner review/merge → owner GitHub Pages deployment → verification → Linear update.
- ChatGPT must not merge PRs or deploy. Ask the owner to review/merge and deploy.
- Never modify production data or database schema without explicit approval and backup.
- Keep module scope and documentation separate. Release Notes show only the latest verified active state, not development history. Remove/replace outdated details and distinguish pending or unverified work.

## Active / Relevant Tickets
- FAB-14 — GitHub Pages publishing and approved project documentation.
- FAB-15 — Purchase Entry static UI.
- FAB-16 — Purchase Entry JavaScript functionality.
- FAB-12 — Barcode Management UI/functionality.
- FAB-19 — Sales Entry implementation.
- FAB-8 / FAB-9 — Purchase Management requirements and Purchase Entry UI approval.
- FAB-11 — Barcode Management requirements.
- FAB-13 — Main frontend side menu UI; verification completed.
- FAB-20 — Cancelled. No further Google Apps Script, Google Sheets, Google OAuth, HTML Service hosting or related database integration work is authorized.

## Module Status

### Purchase Management
- Current implementation focus: Purchase Entry only; do not assume Purchase Returns, Supplier Payments or Reports are part of the current implementation scope.
- FAB-15 static UI work was submitted/integrated; check its Linear ticket for current acceptance status.
- FAB-16 JavaScript work remains in progress.
- Before describing persistence, stock posting, Generic Code balance changes or other business logic as active, verify the current source branch and runtime implementation. Do not rely solely on an older release note or prior summary.
- Pending: browser functional tests, Add/Edit/Delete/Cancel/Save and validation, data persistence/retrieval, PO number and duplicate safeguards, stock balance/rollback behavior where authorized, offline behavior, Android tablet portrait/landscape and owner verification.

### Barcode Management
- Generic Code dropdown/rendering issue was fixed. Temporary runtime diagnostics and Read-only Generic Code Check were removed in PR #66.
- PR #66 was merged and deployed by the owner; the owner confirmed the screen was working.
- Do not reintroduce temporary diagnostics unless a new issue is reported and authorized.
- Pending: regression/runtime tests for generation, save, edit, delete, stock deduction/restoration and rollback, duplicate protection, legacy Generic Code reconciliation, reload/offline, printing, Android tablet layouts and owner verification.

### Sales Entry
- Initial interface and JavaScript exist on the `feature/sales-entry` development branch.
- Syntax checks passed; this does not establish full functional readiness.
- Pending: browser functional and data-integrity tests, scanner/device verification, customer integration, save/reload/edit/search/print, offline behavior, Android tablet layouts and owner review.
- Inventory deduction and Generic Code/barcode stock posting are not implemented. Obtain owner decision on posting and rollback rules before implementing them.
- Verify the database architecture against current code and ticket before making any persistence claims or changes.

## Shared Frontend / Hosting
- FAB-13 main frontend shell and side navigation UI verification completed.
- Purchase Management and Barcode Management navigation collapse/expand behavior was owner-approved and deployed; owner confirmed it works.
- GitHub Pages is the only approved hosting platform. Owner performs merge and deployment.

## Documentation / Open Pull Requests
- PR #73 — README project status update; open, not merged at last verification.
- PR #74 — Purchase Management release note; open, not merged at last verification.
- PR #75 — Barcode Management release note; open, not merged at last verification.
- PR #76 — Sales Management release note; open, not merged at last verification.
- Documentation PRs must be reviewed against current code before merge. In particular, re-verify Purchase Management persistence and stock-related claims against the correct current branch and runtime.
- The release note files must contain only current verified active features/fields/business logic and important pending or unverified work. Do not include ticket numbers, PR details or commit IDs inside release note content.
- Update README and each module's release note only within the scope of the relevant existing ticket and with required owner approval.

## Cancelled Google Apps Script Evaluation
- FAB-20 was cancelled by the owner.
- Cleanup PR #72 was merged by the owner; merge commit: `f4550eca8ba64227550b039d1df5f86ba007cb70`.
- Repository POC files were removed. The user's separate Google Apps Script deployment and Google Spreadsheet were not deleted by that repository cleanup.

## Known Bugs
- No currently confirmed open bug is recorded in this snapshot.
- The previous FAB-12 Generic Code dropdown issue is resolved and owner-confirmed. Reopen only if the owner reports a regression.
- Record any newly reported bug under its existing relevant ticket; do not assume it is resolved until verified.

## Latest Verified PR / Commit / Deployment Snapshot
- PR #72 cleanup: merged by owner. Merge commit `f4550eca8ba64227550b039d1df5f86ba007cb70`.
- PR #73 README: open; head commit `81e5d2fe5da28ff78f7aa47b6b21ead2e5481b9a`.
- PR #74 Purchase release note: open; head commit `8c55cef79741dac2d68f538105a9a239bcf9c885`.
- PR #75 Barcode release note: open; head commit `9d2df95813aaec8853002aede4f3ca6bcfa34030`.
- PR #76 Sales release note: open; head commit `98c82d7da09fb673f966cab0aee9c39303fed5f7`.
- Latest specifically recorded owner deployment confirmation: PR #66 Barcode fix. Do not infer a newer production deployment from an open PR or an unverified commit.
- Current live URL: https://kmsha8981.github.io/FABTEXV1/

## New Chat Startup Checklist
1. Read this `CHATGPT_MEMORY.md` first.
2. Fetch the latest relevant Linear ticket and verify its status, scope, acceptance criteria, owner approvals, comments and pending work.
3. Inspect the current GitHub default branch and the relevant ticket branch/PR. Do not assume this snapshot is newer than live repository state.
4. Check current code and actual runtime before claiming a feature is active or a bug is fixed.
5. Confirm owner approval before starting approval-dependent work.
6. Never merge or deploy; request the owner to merge and deploy.
7. After owner merge/deployment, verify the resulting repository and live site, then update this file under the relevant existing ticket's scope.
