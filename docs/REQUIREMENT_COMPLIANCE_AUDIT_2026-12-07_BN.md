# SEBA BONDHU CHARU — Requirement Compliance Audit (2026-12-07)

**Repository:** `sayeeda3385/---SEBA-BONDHU-CHARU-`  
**Branch:** `phase-0-1-preview-foundation`  
**Scope:** Customer-added listing claim/link, permanent Profile ID, Admin edit persistence, mobile/category/session reliability, Preview data safety, test traceability, OTP, Neon, Preview-only and PRINT CHARU separation.  
**Method:** Read-only source inspection followed by limited, additive fixes on the Preview branch. No Production deployment or database mutation was performed.

## Executive result

The requested requirements are **not yet fully satisfied**. Several important code paths exist and some defects were corrected, but the customer-listing ownership claim workflow and an enforceable Preview data-safety gate are still missing. Browser/device acceptance tests and the current GitHub Actions result must pass before these items can be marked complete.

## Requirement-by-requirement status

| Requirement | Status | Evidence / finding |
|---|---|---|
| Customer-added listing is safely linked/merged when the owner later registers | **FAIL — blocker** | Community listing creation uses an unclaimed profile owner marker, but registration detects a matching provider phone and returns HTTP 409. No dedicated owner-claim request entity, claim approval endpoint or end-to-end UI workflow was found. Matching a public phone number alone must not prove ownership. |
| Stable unique Profile ID on all profile cards | **PARTIAL — UI/code fix applied** | Provider profiles already have stable `id` values and the Admin profile view shows Provider ID. Public Provider Cards did not display it; the card now displays the ID. Newly generated Provider IDs now use the full UUID rather than an 8-character UUID prefix. Existing IDs are preserved. A database-level uniqueness constraint and migration/audit for historical IDs are still not present in the JSONB state model. |
| Admin can edit profiles and changes persist after reload | **PARTIAL — persistence fix applied** | Admin user profile endpoint and provider update endpoint exist, with role checks and audit logging. Provider editing is available from the Admin provider-management controls; the detail modal itself is read-only for provider fields. The server previously awaited the synchronous `persistDb()` function rather than the queued Neon write. Async Admin write handlers now wait for `flushPersistentStore()` before responding. Reload/browser acceptance tests remain unrun. |
| Mobile forms and Category Builder undefined-array error | **PARTIAL — defensive fix applied** | The Category Builder rendered `allowedServiceModes.join(...)` without protecting older/partial records. The Admin UI now guards missing `allowedServiceModes` and `categoryIds` arrays with safe defaults. Android device and all-form regression tests have not yet been run. |
| Session persistence across refresh/restart and logout | **PARTIAL — persistence fix applied** | Access/refresh session records are stored in the application state and refresh uses an HttpOnly cookie. Session creation now waits for the Neon persistence queue before returning tokens; logout waits for revocation/audit persistence before clearing the cookie. Full browser test (login → refresh → reload → logout → revoked-session rejection) remains unrun. |
| Preview Publish pre/post Data Safety Gate | **FAIL — blocker** | Requirements describe backups and before/after ID/count comparisons, but no executable publish gate was found that captures the protected records, blocks deployment on mismatch, or verifies the Preview database target. Do not treat a successful build as a data-preservation check. |
| Requirement Traceability and PASS/FAIL Test Evidence | **PARTIAL / FAIL** | Unit tests and CI workflow exist for lint, tests and build, but the selected requirements do not yet have complete requirement-to-test mapping or a generated evidence report. The current workflow run must be checked after it completes. |
| OTP prohibited | **PASS by source inspection** | Auth routes are explicitly no-OTP; login and registration use mobile number/password; phone verification can remain unverified. No OTP verification endpoint/flow was found in the inspected auth implementation. |
| Neon PostgreSQL | **PARTIAL — implementation present** | Store initialization uses `DATABASE_URL` or `NEON_DATABASE_URL`, reads/writes `public.app_state`, and supports persistence flush. This audit did not perform a live Render-to-Neon connection test or inspect the live Preview database. |
| Preview-first and no Production change | **PASS for this change set; runtime deployment unverified** | All code/documentation commits in this audit target `phase-0-1-preview-foundation`. The Preview quality workflow's pull-request target was corrected from `main` to the Preview branch. No Render deployment was triggered or Production branch changed. |
| PRINT CHARU remains separate | **PASS for this change set** | Only the SEBA BONDHU CHARU repository was modified. No PRINT CHARU repository, service or database was accessed or changed. |

## Fixes committed on Preview

1. Provider Cards now display the stable Provider/Profile ID.
2. New Provider IDs use full UUIDs; existing Profile IDs are not rewritten.
3. Admin Category Builder safely handles missing `allowedServiceModes` and `categoryIds` arrays instead of throwing on `.join()`.
4. Session creation waits for Neon persistence before issuing authentication tokens.
5. Logout waits for session revocation and audit persistence before responding.
6. Async Admin update/review handlers wait for the Neon persistence queue instead of treating `await persistDb()` as a database commit.
7. Preview quality-check pull requests now target `phase-0-1-preview-foundation`, not `main`.

## Remaining blockers — do not mark complete

### A. Owner claim / profile merge

Implement a separate `ProviderClaimRequest` workflow:
- Allow an owner to create an account when their phone matches an unclaimed community listing, without automatically granting ownership.
- Keep the existing Profile ID and preserve contributor, review, booking, quotation, photo, category and location data.
- Record claimant, target Profile ID, evidence/review state, reviewer, decision reason and timestamps.
- Require Admin/Creator approval before changing the profile's `userId`.
- Once claimed, remove edit/delete rights from the original contributor unless separately authorized.
- Add claim inbox UI, approve/reject actions, audit events, IDOR/role-isolation tests and duplicate-registration tests.

### B. Preview data safety gate

Before and after any Preview publish/migration:
- Confirm the deployed commit and Preview Neon database target.
- Capture a protected snapshot of the Creator-designated 27 categories and 27 profiles plus the separately scoped remaining records.
- Compare stable IDs, counts, relationships and key fields before/after.
- Stop and report if any protected record is missing, duplicated, overwritten or re-linked unexpectedly.
- Do not run destructive seed/reset/migration operations as a shortcut.

### C. Test evidence

Add automated tests for owner claim authorization, duplicate handling, Profile ID stability, Admin edit persistence, Category Builder legacy/missing arrays, refresh-cookie rotation, logout revocation, Preview data snapshot comparison and no-OTP behavior. Run lint, tests and production build; then perform authenticated Preview browser/mobile acceptance tests and attach the actual results.

## Safety note

This report records source-level findings, not a claim that the whole application has passed. The unresolved FAIL/PARTIAL items above must remain visible until code changes and real test evidence demonstrate compliance. Preview only; no Production or PRINT CHARU changes.
