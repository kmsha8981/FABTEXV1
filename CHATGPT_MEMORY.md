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
- FAB-25 — Supplier Payment implementation and release documentation. Payment Entry, Payment Transactions, sequential SP numbering, filters, View/Edit/Cancel, Supplier Ledger summary and edit-only Entry Type are present. PR #100 visibility fix merged by Owner; merge commit `2734b9d6ce3c44d0cb56f4ddd7dcf924ed996c38`; GitHub Pages workflow Run #107 succeeded. Runtime acceptance remains pending.

## Module Status

### Purchase Management
- Current implementation focus recorded previously: Purchase Entry. Do not assume Purchase Returns, Supplier Payments or Reports are included in the current implementation scope without checking the relevant approved ticket.
- **Supplier Payment (FAB-25):** Static UI PR #89 and functional implementation PR #90 are merged. PR #100 corrected the Entry Type hidden-state CSS override and was merged by Owner; GitHub Pages workflow Run #107 completed successfully. New Entry hides Entry Type; Edit Mode reveals it; reset/save hides it again, based on source inspection. Browser runtime and Android tablet portrait/landscape verification remain pending. See `docs/releases/supplier-payment.md`. Current code adds the `supplier_payments` IndexedDB store (database schema v4 → v5), Payment Entry, Payment Transactions, sequential SP numbering, supplier/payment filters, edit/cancel handling and a derived Supplier Ledger using Purchase Net Debit, existing Purchase Paid Credit and active Supplier Payment Credit. Opening Balance records with `entryType: "opening_balance"` are calculated as Debit. Purchase Returns, bill settlement/allocation, advance adjustment and inventory changes are excluded.
- FAB-25 validation limits: JavaScript syntax checks passed; browser runtime, backup download and schema-upgrade verification, payment CRUD, ledger calculations, offline behavior and Android tablet portrait/landscape tests remain pending. GitHub Pages workflow success confirms deployment pipeline completion, not runtime acceptance. The approved UI has no control to create an Opening Balance record; the internal discriminator and Debit calculation exist, but creating such a record requires an Owner-approved interaction or UI clarification. Do not add a field/control without approval.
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
- PR #100 — FAB-25 Supplier Payment Entry Type visibility correction; merged by Owner. Merge commit: `2734b9d6ce3c44d0cb56f4ddd7dcf924ed996c38`. GitHub Pages workflow Run #107 (ID `50658450690`) completed successfully. Runtime acceptance remains pending.
- PR #90 — FAB-25 Supplier Payment functional implementation; merged by Owner. Merge commit: `3dbefe22ccf71d3ccd9add5ebb1c1984612d8faa`. GitHub Pages workflow run #50644792102 completed successfully for this commit. Runtime acceptance tests remain pending.
- PR #89 — FAB-25 Supplier Payment static UI; merged by Owner. Merge commit: `98845802e977ed7e86424e5f25e17c8a2b4b606d`. GitHub Pages workflow run #50643687707 completed successfully.
- PR #91 — FAB-12 `CHATGPT_MEMORY.md` refresh; merged by Owner. Merge commit: `2248dad67b2266272e16124ca7dc0697a0682596`. GitHub Pages workflow run #50645131257 completed successfully.
- PR #66 — Barcode Generic Code dropdown/rendering fix and removal of temporary diagnostics; merged and deployed by the Owner. Owner confirmed the screen was working. The merge commit SHA is not recorded in this snapshot; verify it from GitHub if needed.
- PR #72 — FAB-20 repository cleanup; merged by Owner. Merge commit: `f4550eca8ba64227550b039d1df5f86ba007cb70`.
- PRs #73–#76 — last recorded as open; their current status must be checked live.
- Latest verified GitHub Pages workflow success in this snapshot: run #50645131257 for PR #91 merge commit. The PR #89 and PR #90 deployment workflows also completed successfully. Do not treat a successful workflow as proof of browser/runtime acceptance; those tests must be run separately.
- Current live URL: https://kmsha8981.github.io/FABTEXV1/

## New Chat Startup Checklist
1. Read this `CHATGPT_MEMORY.md` first.
2. Fetch the latest relevant Linear ticket and verify status, scope, acceptance criteria, Owner approvals, comments and pending work.
3. Inspect the current GitHub default branch and relevant ticket branch/PR. Do not assume this snapshot is newer than live repository state.
4. Check current code and actual runtime before claiming a feature is active or a bug is fixed.
5. Confirm Owner approval before starting approval-dependent work.
6. Never merge or deploy; request the Owner to merge and deploy.
7. After Owner merge/deployment, verify the resulting repository and live site, then update this file under the relevant existing ticket's scope.
