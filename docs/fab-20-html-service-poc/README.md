# FAB-20 Apps Script HTML Service POC

Ticket: FAB-20 — [FAB-DB-001] Temporary Central Database using Google Sheets and Apps Script

## Purpose and approved scope

This isolated proof of concept evaluates Apps Script HTML Service with the native `google.script.run` bridge. It is limited to restricted Google-account access, server-call reachability, identity visibility, and observed Google sign-in persistence. It is not an implementation of the FABTEX database or application authentication.

- No Google Sheets access or spreadsheet creation.
- No business records, IndexedDB access, data migration, or FABTEX module integration.
- No OAuth tokens, client secrets, refresh tokens, or credentials are stored or returned.
- No change to the FABTEX application shell or Purchase / Barcode UI and logic.
- The page is hosted by Apps Script HTML Service; it does not use GitHub Pages to call the Apps Script endpoint cross-origin.

## Files

- `Code.gs`: serves the HTML page and exposes two harmless server functions.
- `Index.html`: standalone responsive test page using `google.script.run`.

## Owner setup and deployment

1. In the owner's Google account, create a **separate test Apps Script project**. Do not replace or modify the earlier FAB-20 CORS POC deployment.
2. Copy `Code.gs` and `Index.html` into the Apps Script editor, preserving the filenames.
3. Save the project.
4. Deploy as a **Web app** with the most restrictive access setting that allows the owner to test. Prefer **Execute as: User accessing the web app** and access limited to **Only myself**, if available for the account. Do not enable anonymous/public access.
5. Complete Google's authorization prompt, if shown. This POC requests no Sheets or Drive scopes.
6. Open the deployment URL in the intended browser profile and run the server-call tests.
7. Record whether the identity email is visible. A blank email is inconclusive and must not be treated as proof that the user is unauthenticated.
8. Close the browser fully, reopen it, and revisit the deployment URL. Record whether Google sign-in is still active and server calls still work.
9. Test a signed-out/private browser context. A restricted deployment should deny access or require sign-in; record the actual behavior.
10. If testing another Google account, use a separate browser profile to avoid ambiguous account selection.

## Test procedure

- **Initial load:** the page should load from the Apps Script deployment.
- **Identity check:** click **Check Session**. Record the result and whether active-user email is available.
- **Server bridge:** click **Run Server Ping**. A successful response proves the HTML Service `google.script.run` bridge can call the deployed server function.
- **Persistence:** close and reopen the browser, then repeat both checks.
- **Access restriction:** repeat while signed out or in a private profile. Do not change the deployment to public to make the test pass.
- **Account switch:** test only in a separate browser profile and record which account is selected.
- **Failure behavior:** record load failures, authorization prompts, server errors, and any unexpected identity values.

## Interpretation and limitations

- This validates only the Apps Script-hosted page and native server-call bridge. It does not establish that GitHub Pages can use the same authentication/session mechanism.
- Google sign-in persistence is controlled by the Google account and browser session. This POC does not implement a custom FABTEX logout, refresh-token store, or persistent application session cookie.
- `Session.getActiveUser().getEmail()` may be blank depending on account and deployment context. Never trust a client-supplied email or use a blank/nonblank email alone as authorization.
- The test does not validate multi-user authorization, spreadsheet permissions, database operations, transactional integrity, concurrency, quotas under load, or production security.
- Apps Script HTML Service uses a sandboxed iframe environment; this is a material hosting difference from the current GitHub Pages application.
- Do not add privileged actions or business data to this POC.

## Exit report

Record deployment access and execution settings, initial load, identity visibility, session persistence after browser restart, signed-out/private behavior, account-switch behavior, server-call results, and any limitations. Stop if secure restricted access cannot be maintained.

No spreadsheet creation, OAuth-client setup, database integration, application migration, production use, or production deployment is authorized by this POC.
