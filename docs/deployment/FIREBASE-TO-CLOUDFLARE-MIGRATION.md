# LandBD Firebase → Cloudflare migration (Phase 1)
Owner authorized migration start 2026-11-30. This branch is staging only.
Firebase remains authoritative until an explicit reviewed cutover. Do not delete the
Firebase project, remove SDKs, change existing roles, or replace production bindings.

## Provisioned isolated resource
D1: landbd-app-migration-stage; UUID fa4b13e9-c750-48f6-98d2-a642c8f25641.
The schema in migrations/cloudflare-stage/0001_migration_inventory.sql was applied
via the D1 API. The existing Next tag cache D1 is not the application database.
No binding to the live worker is added. No paid plan or replication was requested.

## Source inventory
Static source evidence, not a complete live census:
- firebaseAdmin.ts: users, rajukPlots, blogs, customPages, siteSettings, blogComments,
  notifications, sessions, loginHistory, mapVisits, mapVisitors, reportVerifications.
- Additional literal collection references: adminAuditLog, landbdRateLimits,
  landbdPrivateConfig, landbdOrders, landbdServicePricing, landbdEntitlements,
  landbdPinPayEvidence, landbdCmsPages, landbdCmsVersions (nested entries).
- Search results are bounded; dynamic references, other nested collections, security
  rules, indexes, TTL and storage usage must be inventoried separately.
- Auth uses Firebase client login, reset, ID token, custom claims, server sessions,
  owner recovery and server-side account status; preserve UID and fail-closed RBAC.
- Worker currently uses a Firebase REST path in several services; migration must
  include SDK AND REST callers, not just remove imports.

## Read-only inventory
Run from an approved Node 22 checkout with Google Application Default Credentials
for the correct project and minimum required read permissions. Do not commit
credentials or inventory output. Default command prints a plan only.
```sh
node scripts/migration/firebase-readonly-inventory.mjs
LANDBD_MIGRATION_SOURCE_PROJECT=smart-khotiyan node scripts/migration/firebase-readonly-inventory.mjs --execute-read-only --include-auth-counts
```
Auth counts are optional; listUsers internally receives account data but prints only
aggregates. No password hash export, no data import, no real users created.
Live inventory has not run. Root count queries are not a consistent snapshot and
can consume read quota. Nested collections need an explicit census.

## Design gates
1. Record source counts, byte sizes, schemas and subcollections; take encrypted,
   access-controlled backup and verify restore. Confirm D1 capacity and free-tier
   quotas before import. Do not upload a backup to GitHub or public artifacts.
2. Stage lossless Firestore REST typed field JSON (including timestamps, references,
   integers, bytes, arrays and GeoPoints) and SHA-256. Never silently JSON.stringify
   SDK snapshots as a lossless export. Sensitive configuration/credentials must
   be separated and migrated into Workers Secrets, not copied into staging JSON.
   This schema is an inventory envelope, not a final relational app schema.
3. Define domain-specific D1 tables, constraints and repository contracts after
   observing actual schema. Start with read-only CMS parity, then transactional
   commerce and entitlement flows; preserve idempotency, audit trail and access rules.
4. Design authentication separately. Prefer a reviewed identity solution; preserve
   original UID, verified email, disabled status and server-derived roles. Firebase
   modified-scrypt verification needs compatibility tests or an approved reset
   plan. Never store plaintext passwords, elevate from profile data, reuse old
   tokens without verification or log hashes. Require secure session rotation,
   revocation, CSRF protection, rate limiting and account recovery.
5. Migrate only authorized objects into R2; preserve hashes and access policy.
6. Rehearse a consistent snapshot plus delta/write-freeze strategy, reconcile counts
   and content digests, test roles/locked accounts/payment replay/GIS/PDF, verify
   rollback and backups. Avoid uncontrolled dual writes.
7. Cut over only after independent acceptance; retain Firebase rollback until
   data reconciliation and recovery drills succeed. Remove legacy SDKs, secrets,
   config and infrastructure only after a separately reviewed retirement gate.

## Phase 1 status
D1 provisioned and schema applied. Inventory script authored. No Firebase export,
authentication migration, application reads/writes against D1, or production
cutover completed. No real user data imported.


## Phase 2 — published CMS pilot (2026-11-30)
The isolated D1 database was tested with a single explicitly synthetic run
`synthetic-cms-pilot-20261130`, source_project `synthetic-test`. Parameterized
insert, exact read-back of payload/timestamp/hash and reconciliation record succeeded.
This is not Firebase data and must be excluded from any source migration count.

The pilot CLI limits data to the nine known CMS slugs with explicit published=true,
rejects unknown fields/types, preserves the REST typed representation, checks
SHA-256 of canonical JSON after read-back, and records failed imports separately.
It rejects unexpected pagination and oversized rows. It does not migrate unpublished
content, nested collections, account details, secrets, payments or GIS records.
Review content sensitivity before live import; a field allowlist is not a guarantee
that arbitrary editorial text contains no personal data.

```sh
node scripts/migration/cms-pilot.mjs --plan
# Use an approved local environment with read-only Google ADC.
# Set LANDBD_MIGRATION_SOURCE_PROJECT=smart-khotiyan
node scripts/migration/cms-pilot.mjs --read-source
# Only after reviewing the pilot scope: provide scoped Cloudflare D1 API credentials
# in local environment, and LANDBD_MIGRATION_TARGET=fa4b13e9-c750-48f6-98d2-a642c8f25641
node scripts/migration/cms-pilot.mjs --import-stage
```
Do not paste credentials into chat, Git or workflow logs. The CLI checks the
specific staging account and database and generates an independent run ID.
The offline test workflow contains no credentials. No live Firebase access is
available in this session; live inventory/export/import has not run.
The pilot does not provide a consistent global snapshot or final production D1
application tables. No app route, auth mechanism or runtime binding is changed.


## Phase 3 — staged CMS read model
Applied migration 0002 to the isolated D1 database. The verified-run view requires
a real source project, verified run state, matching recorded and actual counts,
recognized CMS paths and explicit published status. It excludes the synthetic
fixture; confirmed zero eligible pages and one synthetic row.
The staging read adapter requires an explicit UUID, checks content digest and
the domain shape, and rejects missing or unsafe fields. It is not wired into
production Next.js routes. No synthetic or incomplete content can silently
become a production fallback. The actual application database schema still
requires a live source inventory and identity/commerce contract review.
Full CI previously failed because Jest picked up Node test files and a legacy
Vercel test expected the old hosting policy. Updated Jest's migration-directory
exclusion (dedicated Node CI remains active) and aligned the Vercel guard with
the owner-approved disabled configuration. Corrected CI results pending.


## Phase 4 — application D1 mirror behind a flag (2026-12-12)
Owner re-authorized the migration on 2026-12-12. The staging-only pieces above
remain for reference; the Google Sheets CMS pilot was dropped (superseded by the
Workers Firestore-REST CMS path now on main).

### Resources
- D1 database **landbd-app-db** (UUID fe2d72e8-8b84-463a-ba41-df25a9f6b9c7, APAC),
  bound to the production Worker as **LANDBD_DB** (`wrangler.jsonc`).
- Schema: `migrations/d1/0001_firestore_mirror.sql` (idempotent; applied via the D1 API).
  `firestore_docs` stores each document's Firestore REST typed `fields` verbatim
  (lossless) plus a decoded `data_json` copy used only for equality queries.
- Credentials/private config are never mirrored: `landbdPrivateConfig/*`, `config/*`, `siteSettings/rajuk_api_token`.

### Flag: `LANDBD_DB_BACKEND` (Worker secret, read per request)
| value | behaviour |
|---|---|
| `firestore` / unset / anything else | exactly the pre-migration behaviour; D1 is never touched |
| `dual` | Firestore stays primary for every read and write; successful writes are copied to D1 (REST writes directly, Admin-SDK writes for blogs/CMS/settings/services by re-reading the doc). Mirror failures are logged and ignored. |
| `d1-public` | `dual` + reads of `blogs`, `landbdCmsPages`, `siteSettings`, `landbdServicePricing` come from D1, falling back to Firestore when D1 has no row or errors |

User, auth, session, report-verification, payment/entitlement data is **not** read
from D1 in any mode yet. Rollback = set the secret to `firestore` (or delete it);
it takes effect on the next request with no deploy.

`GET /api/health/db` returns `{ backend, d1: bound|unbound|error, mirrored }` (no data).

### Firestore inventory (live, read-only, 2026-12-12)
Root collections and document counts: adminAuditLog 3, admin_users 4, blogComments 1,
blogs 1, config 2, dynamic_pages 2, landbdPrivateConfig 1, landbdRateLimits 8,
landbdServicePricing 1, mapVisitors 11, mapVisits 1139, posts 0 (container only),
rajuk_discovered_apis 708, reportVerifications 187, siteSettings 9, users 2.
`landbdCmsPages` has no documents (all CMS pages use built-in defaults).

Code paths (production = Workers, Firestore REST in `firebaseRest.ts`; Admin SDK elsewhere):
- Public reads: blogs (+blogComments) `/api/blogs*`, `blogPostLookup`; landbdCmsPages `cms-store`;
  siteSettings `/api/public/settings`, `searchIndexingPolicy`, security/page-access;
  landbdServicePricing `services-registry`; customPages `/p/[slug]`.
- Admin writes (Admin SDK): blogs, landbdCmsPages + landbdCmsVersions/*/entries, siteSettings,
  landbdServicePricing, customPages, users, adminAuditLog.
- REST writes: mapVisits/mapVisitors, landbdEntitlements, reportVerifications, blogComments
  (`createDocumentWithId`), landbdPrivateConfig/pinpay.
- Auth/user: users, sessions, loginHistory, admin_users, landbdRateLimits (+ Firebase Auth itself).
- Payments (PinPay off): landbdOrders, landbdEntitlements, landbdPinPay*.

### Backfill / parity
```sh
node scripts/migration/firestore-to-d1.mjs --export ./private-export     # read-only
node scripts/migration/firestore-to-d1.mjs --to-sql ./private-export/firestore-export.json ./private-export/backfill.sql
# apply backfill.sql to landbd-app-db via the D1 API / wrangler d1 execute --remote --file
node scripts/migration/firestore-to-d1.mjs --parity ./private-export/firestore-export.json ./d1-dump.json
```
Upserts never overwrite a row with a newer `update_time`, so backfill can be re-run
safely while dual-write is on. Never commit the export or dumps.

