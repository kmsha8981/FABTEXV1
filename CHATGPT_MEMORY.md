# CHATGPT_MEMORY

Last verified project snapshot: 2026-12-20

## Project Rules
- Project scope: FABTEX ERP Purchase Management and Barcode Management. Sales Entry work is separately authorized only where its existing ticket permits it; do not expand project scope.
- Repository: `kmsha8981/FABTEXV1`.
- GitHub Pages: https://kmsha8981.github.io/FABTEXV1/
- GitHub only. Do not use Cloudflare.
- Owner MSHA is the final approval authority. Do not change approved requirements, UI, fields, labels or business logic without explicit approval.
- Every task must use an existing Linear ticket. Do not create tickets without explicit permission.
- Workflow: existing Linear ticket and approved scope → Owner approval → ticketed GitHub branch → coding → testing → PR → Owner review/approval → Owner merge → Owner GitHub Pages deployment → verification → Linear update.
- ChatGPT must not merge PRs or deploy. Ask the Owner to review/merge and deploy.
- Never modify production data or database schema without explicit approval and backup.
- Keep module scope and documentation separate. Release Notes must show only the latest verified active state, not development history. Distinguish completed, pending and unverified work.

## Active / Relevant Tickets
- FAB-8 / FAB-9 — Purchase Management requirements and Purchase Entry UI approval.
- FAB-11 — Barcode Management requirements.
- FAB-12 — Barcode Management UI and implementation; continue within this existing ticket for its authorized scope.
- FAB-13 — Main frontend side menu UI; verification completed.
- FAB-14 — GitHub Pages publishing and approved project documentation.
- FAB-15 — Purchase Entry static UI.
- FAB-16 — Purchase Entry JavaScript functionality.
- FAB-19 — Sales Entry implementation (separately authorized scope; do not mix with Purchase or Barcode work).
- FAB-20 — Cancelled. No further Google Apps Script, Google Sheets, Google OAuth, HTML Service hosting or related database integration work is authorized.

## Module Status

### Purchase Management
- Current implementation focus recorded previously: Purchase Entry. Do not assume Purchase Returns, Supplier Payments or Reports are included in the current implementation scope without checking the relevant approved ticket.
- FAB-15 static UI work was submitted/integrated; verify its current Linear acceptance status before relying on it.
- FAB-16 JavaScript work was recorded as in progress; verify current ticket, branch, PR and source before continuing.
- Do not describe persistence, stock posting, Generic Code balance changes or other business logic as active without checking current source and runtime.
- Pending items recorded previously: browser functional tests; Add/Edit/Delete/Cancel/Save and validation; data persistence/retrieval; PO number and duplicate safeguards; authorized stock balance/rollback behavior; offline behavior; Android tablet portrait/landscape; Owner verification.
- Purchase Returns, Supplier Payments and Reports must remain separate scope areas and must not be inferred from Purchase Entry approval.

### Barcode Management
- Generic Code dropdown/rendering issue: resolved in PR #66. The Owner confirmed merge and GitHub Pages deployment, and confirmed the screen was working.
- Temporary runtime diagnostics and the read-only Generic Code Check were removed as part of the PR #66 resolution. Do not reintroduce them unless a new issue is reported and authorized.
- The earlier supplied diagnostic data showed five matching Purchase Generic Codes and Generic Code Balance rows, with no mismatches. That data did not establish a Purchase/Balance mismatch as the cause of the dropdown issue; the issue was subsequently resolved and Owner-confirmed.
- No currently confirmed open Generic Code dropdown bug is recorded. Reopen only if the Owner reports a regression.
- Continue Barcode Generation and Barcode Transaction work only within FAB-12's approved scope and current Owner approvals. Printing remains an action within Barcode Transaction; the approved label contains Sales Price and a Code 128 barcode graphic only, with no readable barcode number or other text.
- Explicitly excluded Barcode Generation fields remain excluded unless separately approved: Barcode Type, Barcode Number, Primary Barcode and Remarks.
- Do not introduce unapproved Barcode Scanning, separate Barcode Printing submodule, separate Barcode Dashboard, cloud sync or other features.
- Before further work, verify the current FAB-12 Linear ticket, current default-branch code, relevant PRs and live runtime. Do not rely on older PR snapshots or this summary as proof of current implementation.
- Functional test coverage to verify where applicable: Generate/save, print enablement, Add/Edit/Delete/Cancel, quantity validation, stock deduction/restoration, rollback, duplicate protection, reload/offline behavior and Android tablet portrait/landscape. Mark tests pending until actually run.

### Sales Entry
- Initial interface and JavaScript were previously recorded on the `feature/sales-entry` development branch. Verify current branch and source before continuing.
- Syntax checks alone do not establish functional readiness.
- Inventory deduction and Generic Code/barcode stock posting were previously not implemented. Obtain Owner decision on posting and rollback rules before implementing them.
- Verify database architecture against current code and ticket before making persistence claims or changes.
- Do not mix Sales Entry scope with Purchase Management or Barcode Management.

## Shared Frontend / Hosting
- FAB-13 main frontend shell and side navigation UI verification completed.
- Purchase Management and Barcode Management navigation collapse/expand behavior was Owner-approved and deployed; Owner confirmed it works.
- GitHub Pages is the only approved hosting platform. Owner performs merge and deployment.

## Documentation / Pull Requests
- PR #73 — README project status update; last recorded as open. Re-check GitHub before relying on this status.
- PR #74 — Purchase Management release note; last recorded as open. Re-check GitHub before relying on this status.
- PR #75 — Barcode Management release note; last recorded as open. Re-check GitHub before relying on this status.
- PR #76 — Sales Management release note; last recorded as open. Re-check GitHub before relying on this status.
- Review documentation against current code before merge. In particular, re-verify Purchase Management persistence and stock-related claims against the correct current branch and runtime.
- Release Notes must contain only current verified active features, fields, UI and business logic, plus clearly identified pending/unverified items. Do not include ticket numbers, PR details or commit IDs in release note content.
- Update README and each module's release note only within the scope of the relevant existing ticket and with required Owner approval.

## Cancelled Google Apps Script Evaluation
- FAB-20 was cancelled by the Owner.
- Cleanup PR #72 was merged by the Owner; merge commit: `f4550eca8ba64227550b039d1df5f86ba007cb70`.
- Repository POC files were removed. The user's separate Google Apps Script deployment and Google Spreadsheet were not deleted by that repository cleanup.

## Latest Verified PR / Commit / Deployment Snapshot
- PR #66 — Barcode Generic Code dropdown/rendering fix and removal of temporary diagnostics; merged and deployed by the Owner. Owner confirmed the screen was working. The merge commit SHA is not recorded in this snapshot; verify it from GitHub if needed.
- PR #72 — FAB-20 repository cleanup; merged by Owner. Merge commit: `f4550eca8ba64227550b039d1df5f86ba007cb70`.
- PRs #73–#76 — last recorded as open; their current status must be checked live.
- Latest specifically recorded Owner deployment confirmation: PR #66. Do not infer a later production deployment from an open PR or an unverified commit.
- Current live URL: https://kmsha8981.github.io/FABTEXV1/

## New Chat Startup Checklist
1. Read this `CHATGPT_MEMORY.md` first.
2. Fetch the latest relevant Linear ticket and verify status, scope, acceptance criteria, Owner approvals, comments and pending work.
3. Inspect the current GitHub default branch and relevant ticket branch/PR. Do not assume this snapshot is newer than live repository state.
4. Check current code and actual runtime before claiming a feature is active or a bug is fixed.
5. Confirm Owner approval before starting approval-dependent work.
6. Never merge or deploy; request the Owner to merge and deploy.
7. After Owner merge/deployment, verify the resulting repository and live site, then update this file under the relevant existing ticket's scope.
