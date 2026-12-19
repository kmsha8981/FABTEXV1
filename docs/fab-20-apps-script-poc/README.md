# FAB-20 Apps Script Authentication & CORS POC

Ticket: FAB-20 — [FAB-DB-001] Temporary Central Database using Google Sheets and Apps Script

## Scope

This is an isolated, read-only transport/authentication proof of concept. It does not connect to FABTEX modules, IndexedDB, Google Sheets, or business data. It does not create a spreadsheet, store records, or change application UI.

## Files

- `Code.gs`: Apps Script Web App diagnostic endpoint. GET returns a health response; POST echoes a small test payload. No data is persisted.
- `index.html`: standalone browser test page. It runs only when opened directly and is not linked from the FABTEX application shell.

## Owner setup required

1. In the owner's Google account, create a standalone Apps Script project.
2. Copy the contents of `Code.gs` into its script editor and save.
3. Deploy as a **Web app**. For the POC, choose the most restrictive account-access option that permits the intended owner account to test. Prefer execution as the accessing user if available. Do not choose anonymous/public access.
4. Complete Google's authorization prompts. Do not place OAuth tokens, passwords, or deployment secrets in this repository.
5. Copy the deployed Web App URL and open the standalone POC page. Enter the URL in the page's endpoint field.
6. Run GET and POST tests while signed in to the intended Google account, then repeat in a signed-out/private browser context to observe the access-control result.

Apps Script deployment choices and the value returned by `Session.getActiveUser().getEmail()` depend on account type and deployment context. A blank email is not proof of authentication. The POC records it as inconclusive.

## Interpretation

- A successful authenticated GET/POST demonstrates only that the tested browser/account/deployment combination can reach the endpoint.
- A denied signed-out request is expected for a restricted deployment.
- A CORS/preflight/redirect error means browser JavaScript cannot use this transport as currently deployed. Do not bypass it with public access or by exposing secrets.
- Apps Script ContentService responses may redirect. Inspect the browser result and network behavior; do not treat a script-editor test as proof of browser CORS compatibility.
- No result here proves transactional behavior or suitability as a database.

## Safety

No business data is sent. POST sends only a fixed POC marker and timestamp. The endpoint does not read or write a spreadsheet. Do not paste credentials or personal data into the test page.

## Exit criteria

Record GET and POST results for authenticated and signed-out contexts, the observed CORS behavior, deployment settings, and whether the active-user email is available. Stop and report blockers if a secure restricted configuration cannot be used from GitHub Pages. No production integration is authorized by this POC.
