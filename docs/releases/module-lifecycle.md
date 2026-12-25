# Shared Module Loading and Reopening

## Current active behavior
- Module navigation uses a shared sequence guard so an older asynchronous module response cannot replace the most recently selected screen.
- A pending module script is cancelled when navigation changes. Completed script elements are removed after execution, and load errors are shown only for the active navigation.
- Business Setup retains its existing request-sequence protection.
- Supplier Ledger stylesheet injection is deduplicated.
- Purchase Entry global keyboard and before-unload listeners are cleaned up when leaving the module.
- Backup & Recovery interval, visibility-change and page-show resources are cleaned up when leaving the module.

## Scope
- The changes affect shared module loading and lifecycle handling.
- No screen layout, HTML, CSS, labels, business rules, IndexedDB schema, database records or stored data were changed.

## Verification status
- JavaScript syntax parsing and static lifecycle checks passed before merge.
- Owner reports GitHub Pages deployment completed.
- Browser-based open → navigate away → reopen testing, rapid module switching, delayed-response reproduction, console/network inspection, IndexedDB regression, offline/online behavior and Android tablet portrait/landscape verification are pending.
- Merge and deployment confirmation do not by themselves establish successful runtime regression testing.
