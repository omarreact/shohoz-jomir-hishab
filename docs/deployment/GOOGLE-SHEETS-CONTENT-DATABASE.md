# Google Sheets content database — Cloudflare preview pilot

Owner selected their Google account and Google Sheets for editorial/public reference data.
The private workbook contains CMS_Pages, Blogs, Public_Settings, Services,
Mouza_Reference, Survey_Types, Map_Sources, Notices and FAQ.
Only CMS_Pages (about) is wired to the preview reader. The other tabs are
prepared schemas, not migrated or connected runtime tables. Services metadata
does not determine prices, entitlements or authorization. No user identities,
passwords, sessions, payment records, private configuration, or Firebase exports
are stored in the spreadsheet. The CMS seed and 13 service rows came from source
code defaults, not Firebase data.

## Enable a preview only
1. Enable Google Sheets API in a Google Cloud project and provision a dedicated
   service account without broad project permissions. Share only the private
   workbook with that account as Viewer; do not publish the workbook or enable
   anyone-with-link access.
2. Set the following in an isolated Cloudflare preview environment, not Git:
   LANDBD_ENV=preview, LANDBD_CMS_SOURCE=google-sheets,
   LANDBD_SHEETS_DOCUMENT_ID (the workbook ID),
   LANDBD_SHEETS_CLIENT_EMAIL and LANDBD_SHEETS_PRIVATE_KEY (secret).
   Do not paste keys into chat or logs. Existing Firebase credentials are not reused.
3. Deploy a separately isolated preview and verify /about with the actual account.
   Confirm valid content, hidden unpublished content, duplicate/malformed header
   rejection, timeout and quota failure, and that production stays unchanged.
4. Reconcile source CMS documents and admin editing workflow before allowing any
   production provider switch.

The reader uses a read-only Google OAuth scope, fixed endpoint and range,
10-second request timeouts, 60-second isolate-local cache, and strict row schema.
It never writes to Sheets. It is deliberately gated to preview + about only.
Google API credentials, actual API read and preview deployment remain pending.
Existing Firebase authority and D1 staging are retained. No production bindings
or environment secrets have been modified. Private workbook ID is not committed.
