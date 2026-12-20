# FABTEXV1

FABTEX Retail ERP — repository for the approved frontend and module development.

**Repository:** [kmsha8981/FABTEXV1](https://github.com/kmsha8981/FABTEXV1)  
**Live site:** [https://kmsha8981.github.io/FABTEXV1/](https://kmsha8981.github.io/FABTEXV1/)  
**Hosting:** GitHub Pages only. Cloudflare is not used.

> **Project rule:** Linear tickets and owner-approved requirements are the source of truth. This README is a high-level progress record, not a replacement for ticket specifications or approvals. Each module's implementation must remain within its own ticket scope.

## Project scope

The FABTEX Retail ERP work tracked in this repository currently includes:

- Purchase Management
- Barcode Management
- Sales Entry
- Shared application shell and navigation

Application UI language is English. Android tablets are the primary target, with landscape and portrait layouts supported. Development follows an offline-first approach where approved module scope calls for local browser storage.

## Current project status

| Area | Linear reference | Current status |
| --- | --- | --- |
| Main frontend shell and side navigation | [FAB-13](https://linear.app/fabtex/issue/FAB-13/fab-ui-impl-001-main-frontend-side-menu-static-ui-implementation) | Completed; UI verification recorded. |
| GitHub Pages publishing workflow | [FAB-14](https://linear.app/fabtex/issue/FAB-14/fab-deploy-001-publish-approved-fabtex-frontend-via-github-pages) | In progress; GitHub Pages is the approved hosting platform. |
| Purchase Management requirements and UI sketch | [FAB-8](https://linear.app/fabtex/issue/FAB-8/fab-pur-req-001-purchase-management-submodule-structure-and-complete), [FAB-9](https://linear.app/fabtex/issue/FAB-9/fab-pur-sketch-002-purchase-entry-ui-sketch-and-approval) | Purchase Entry is the current implementation focus; requirements and UI approvals are maintained in the linked tickets. |
| Purchase Entry static UI | [FAB-15](https://linear.app/fabtex/issue/FAB-15/purchase-entry-static-ui-implementation) | Implementation submitted and integrated; see ticket for the exact current acceptance and test state. |
| Supplier Payment | [FAB-25](https://linear.app/fabtex/issue/FAB-25/fab-sup-pay-001-supplier-payment-technical-plan-and-implementation) | Payment Entry, Payment Transactions and Supplier Ledger summary are implemented; Entry Type is edit-only. Runtime acceptance tests remain pending. See [Supplier Payment release notes](docs/releases/supplier-payment.md). |
| Purchase Entry JavaScript | [FAB-16](https://linear.app/fabtex/issue/FAB-16/purchase-entry-javascript-functionality) | In progress. IndexedDB integration is not part of the currently authorized FAB-16 stage. |
| Barcode Management requirements and UI | [FAB-11](https://linear.app/fabtex/issue/FAB-11/fab-bar-req-001-barcode-management-sketch-requirements), [FAB-12](https://linear.app/fabtex/issue/FAB-12/fab-bar-sketch-002-barcode-management-ui-sketch-and-approval) | Generic Code dropdown/rendering issue was fixed; owner confirmed the screen is working. FAB-12 remains the detailed status reference. |
| Sales Entry | [FAB-19](https://linear.app/fabtex/issue/FAB-19/fab-sal-impl-001-sales-entry-development-implementation) | Initial interface and JavaScript are on the development branch. Syntax checks passed; browser functional testing, integration checks and owner review remain pending. |

## Completed repository milestones

### Main frontend shell

- The shared FABTEX frontend shell and side navigation were implemented under FAB-13.
- Purchase Management and Barcode Management navigation sections support collapse/expand; the owner confirmed the behavior.
- Main shell UI verification is recorded as complete in FAB-13.

### Purchase Management

#### Supplier Payment

- Payment Entry and Payment Transactions are available with sequential SP numbering, supplier/payment filters, and View/Edit/Cancel actions.
- Existing payment edits update the same record. Entry Type is shown only in Edit Mode; new entry and cleared/saved forms hide it.
- Supplier Ledger summary and Opening Balance debit classification are implemented in the current source.
- Runtime CRUD, IndexedDB, offline and Android tablet portrait/landscape acceptance tests remain pending. See [Supplier Payment release notes](docs/releases/supplier-payment.md).

- Purchase Entry is being developed under its dedicated tickets rather than mixing Purchase Returns, Supplier Payments or Reports into the current implementation stage.
- The approved Purchase Entry field set, actions and layout remain governed by FAB-9 and FAB-15.
- JavaScript functionality and its restrictions are tracked in FAB-16. Do not assume IndexedDB persistence or additional business rules are approved under that ticket.

### Barcode Management

- Barcode Management requirements and UI decisions remain governed by FAB-11 and FAB-12.
- A Generic Code dropdown/rendering issue was investigated and corrected.
- Temporary runtime diagnostics and the read-only Generic Code Check were removed in [PR #66](https://github.com/kmsha8981/FABTEXV1/pull/66).
- PR #66 was merged and deployed by the owner. The owner subsequently confirmed that the Barcode screen was working.
- Do not reintroduce temporary diagnostics unless a new issue requires them and is authorized.

### Sales Entry

- Sales Entry development is tracked separately under FAB-19.
- Initial Sales Entry interface and JavaScript functionality have been added on the feature/sales-entry development branch.
- JavaScript syntax checks passed for the Sales module and application navigation.
- Browser functional testing, scanner/device verification, transaction editing and data-integrity checks remain pending as recorded in FAB-19.
- Inventory deduction and Generic Code / Barcode stock-balance posting are not implemented; exact posting and rollback rules require owner confirmation before that integration.
- Do not treat Sales Entry as production-ready based only on the initial implementation or syntax checks.

### Google Apps Script evaluation — cancelled

- The temporary Google Apps Script / Google Sheets evaluation was tracked under [FAB-20](https://linear.app/fabtex/issue/FAB-20/cancelled-fab-db-001-temporary-central-database-evaluation), which is now **Cancelled** by owner decision.
- No further Apps Script, Google Sheets, Google OAuth, HTML Service hosting or related database integration work is authorized.
- The isolated proof-of-concept files were removed through [PR #72](https://github.com/kmsha8981/FABTEXV1/pull/72).
- PR #72 was merged into main; merge commit: f4550eca8ba64227550b039d1df5f86ba007cb70.
- This cleanup did not change Purchase/Barcode runtime behavior, application UI, IndexedDB schema or local user data.
- The approved hosting platform remains GitHub Pages. The cancelled evaluation does not replace the existing application architecture.

## Development and approval rules

1. Every development task must be linked to its relevant Linear ticket.
2. Review the ticket requirements, approved UI sketch and acceptance criteria before coding.
3. Obtain explicit owner approval before crossing approval-dependent stages or changing requirements, UI, fields, labels or business logic.
4. Use the approved repository: kmsha8981/FABTEXV1.
5. Include the Linear ticket number in branch names, commit messages and Pull Request titles.
6. Keep HTML, CSS and JavaScript separated; reuse approved shared components and avoid duplicated business logic.
7. Preserve offline-first behavior and use IndexedDB only where the relevant ticket authorizes it.
8. Test Add, Edit, Delete, Cancel, Save, validation, confirmations, data retrieval, error handling, offline behavior, and Android tablet landscape/portrait layouts as applicable to the ticket.
9. Submit changes through a Pull Request for owner review. The assistant must not merge Pull Requests or deploy GitHub Pages.
10. The owner reviews/merges approved Pull Requests and owns GitHub Pages deployment. Do not use Cloudflare.
11. Record progress, pending work, bugs, testing results, PR links, commit IDs and deployment verification in the corresponding Linear ticket.
12. Do not delete repositories or branches, alter production data, or change database schemas without explicit authorization and required backups.

## Contribution workflow

Linear ticket → requirements/UI review → owner approval → ticketed GitHub branch → implementation → testing → Pull Request → owner review and merge → owner-managed GitHub Pages deployment → verification → Linear update

## Important links

- [FABTEX GitHub repository](https://github.com/kmsha8981/FABTEXV1)
- [Live FABTEX application](https://kmsha8981.github.io/FABTEXV1/)
- [Purchase Management requirements — FAB-8](https://linear.app/fabtex/issue/FAB-8/fab-pur-req-001-purchase-management-submodule-structure-and-complete)
- [Barcode Management UI — FAB-12](https://linear.app/fabtex/issue/FAB-12/fab-bar-sketch-002-barcode-management-ui-sketch-and-approval)
- [Sales Entry development — FAB-19](https://linear.app/fabtex/issue/FAB-19/fab-sal-impl-001-sales-entry-development-implementation)

---
Progress snapshot updated: 2026-12-20. Refer to the linked Linear tickets for the latest authoritative status and approval records.
