# FAB-20 Server-side Email Allow-list POC

Ticket: FAB-20 — [FAB-DB-001] Temporary Central Database using Google Sheets and Apps Script

## Purpose and approved scope

This isolated proof of concept tests server-side authorization using the active Google account email and a fail-closed allow-list stored in Apps Script Script Properties.

- The allow-list is read and enforced on the server; the browser cannot submit an identity to authorize itself.
- A missing/malformed allow-list, blank active-user email, or non-listed email is denied.
- The protected server ping runs only after the server-side check passes.
- No Google Sheets, Drive, business records, IndexedDB, OAuth tokens, refresh tokens, or credentials are accessed or stored.
- No FABTEX application integration or Purchase / Barcode UI or business-logic changes are included.
- This remains a POC, not production authentication.

## Files

- `Code.gs`: active-user identity check, Script Properties allow-list reader, fail-closed authorization guard, and protected harmless ping.
- `Index.html`: responsive test page using `google.script.run`.

## Owner setup

1. In the owner's separate FAB-20 Apps Script test project, copy the updated `Code.gs` and `Index.html` from this folder.
2. In Apps Script **Project Settings → Script Properties**, add:
   - Property: `FABTEX_ALLOWED_EMAILS`
   - Value (JSON array): `["wrongrider150@gmail.com","kmsha8981@gmail.com"]`
3. Save the project.
4. Keep anonymous access disabled. Use the approved signed-in Google-account deployment setting for this POC. The currently tested **Anyone with a Google Account** setting allows any signed-in Google account to load the page; it is not itself an allow-list. The server guard must deny every non-listed account.
5. Deploy a new version of the Web App manually. The owner performs deployment; do not replace the earlier CORS POC deployment.
6. Open the new deployment URL and run the tests below.

Note: Script Properties keeps the list out of browser code and Git history, but it is not a dedicated secret vault. Restrict Apps Script project editor access to trusted maintainers. Do not store OAuth refresh tokens or other high-value secrets in Script Properties.

## Required test matrix

| Test account/context | Check Access | Protected Server Ping |
|---|---|---|
| `wrongrider150@gmail.com` | Must report `accessAllowed: true` | Must succeed |
| `kmsha8981@gmail.com` | Must report `accessAllowed: true` | Must succeed |
| A different signed-in Google account | Must report `accessAllowed: false` | Must fail with access denied |
| Active-user email unavailable/blank | Must report `accessAllowed: false` | Must fail with access denied |
| Allow-list property missing or malformed | Must report `allowlistConfigured: false` and deny | Must fail with access denied |

Use separate browser profiles when switching Google accounts. Record the account actually shown by the diagnostic. Never treat the effective-user email as the caller's identity; authorization uses only `Session.getActiveUser().getEmail()`.

## Interpretation and limitations

- A successful test for both listed accounts and denial for a third account is required before considering this identity mechanism suitable for further development.
- If the active-user email is blank or incorrect for either approved account, stop. Do not weaken the check or fall back to a client-supplied email.
- This POC does not establish production-grade authentication, spreadsheet authorization, database integrity, concurrency safety, or multi-user performance.
- The deployment access setting controls who can reach the page; the server-side allow-list controls who can invoke the protected server function. Both controls matter.
- This POC is limited to the two named accounts and a harmless ping. It must not be used to protect or expose business data until the remaining database/security design gates are separately reviewed and approved.

## Owner verification report

Record:
- Deployment access and execution settings.
- Active-user email visibility for each approved account.
- Successful protected ping for both approved accounts.
- Denial for a third signed-in account.
- Denial when active-user identity is blank/unavailable.
- Denial when Script Properties configuration is missing or malformed.
- Any unexpected behavior or errors.

No spreadsheet creation, database integration, data migration, FABTEX application integration, Purchase / Barcode change, or production use is authorized by this POC.
