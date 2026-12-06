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


---

## ২০২৬-১২-০৭ — Live Preview ও Database Verification Update

এই অংশটি আগের Source-only Audit-এর পরবর্তী Live Verification; নিচের তথ্য ২০২৬-১২-০৭ তারিখে Preview Render Service ও Preview Neon Database থেকে পুনরায় যাচাই করা হয়েছে। আগের অংশে “live connection/deployment unverified” বলা হয়েছিল; এই আপডেট সেই বক্তব্য সংশোধন করছে।

### Live Preview ও CI ফলাফল

- Render Service: `সেবা বন্ধু (চারু) | SEBA BONDHU (CHARU)-preview`
- Render Repository/Branch: `sayeeda3385/---SEBA-BONDHU-CHARU-` / `phase-0-1-preview-foundation`
- Latest deployed commit: `e4d904fbf978a91074d85cf941c86a8756e25b58`
- Latest Render deployment: **LIVE**
- `/api/health`: `{"ok":true,"service":"seba-bondhu-charu"}`
- Render application log: Neon state loaded successfully; revision **1290**.
- GitHub Actions Preview Quality Checks run **#801**: TypeScript Check, Unit Tests ও Production Build—সব **SUCCESS**।
- Public Admin API probe: `/api/admin/overview` এবং `/api/admin/provider-candidates`—দুটিই credentials ছাড়া `Authentication required` দেয়।
- Creator setup status: `creatorSetupClaimed=true`, `canClaimInitialCreator=false`; প্রাথমিক Creator Account ইতোমধ্যে Claim করা।
- এই কাজের সব Code/README/Audit পরিবর্তন Preview Branch-এ; Main/Production ও PRINT CHARU পরিবর্তন করা হয়নি।

### Preview Database Snapshot — Revision 1290

| তথ্য | বর্তমান সংখ্যা/ফলাফল |
|---|---:|
| Service Categories | 58 |
| Live Provider Profiles (Worker + Shop) | 598 |
| Provider Candidates (separate review pool) | 417 |
| User Accounts | 15 |
| Live Profile-এর Duplicate ID | 0 |
| Category-এর Duplicate ID | 0 |
| Live Profile-এর Invalid/Null/0,0 Coordinate | 0 |
| Live Profile Location Precision: Area | 558 |
| Live Profile Location Precision: Exact | 40 |
| Live Profile-এর Pending Review | 93 |
| Pending Live Profile-এর Reviewer Assigned | 93 / 93 |
| Candidate Pool: Approved | 398 |
| Candidate Pool: Pending Review | 19 |
| Pending Candidate-এর Reviewer Assigned | 0 / 19 |
| Approved Candidate-এর Existing Provider-এর সঙ্গে Phone Match | 138 |

**সংখ্যাগুলোর ব্যাখ্যা:** ৪১৭টি Candidate-কে ৪১৭টি Pending বলা সঠিক নয়। বর্তমান Database-এ ৩৯৮টি Candidate Approved এবং ১৯টি Pending Review। অন্যদিকে Live Provider Profile-এর মধ্যে ৯৩টি Pending Review। এগুলো আলাদা Data Set/Workflow; Unique ID দিয়ে মিলিয়ে না দেখে একত্রে যোগ করা যাবে না।

**Data Safety:** Database-এ ৫৮ Category ও ৫৯৮ Profile অক্ষত আছে; Duplicate ID পাওয়া যায়নি। Creator-নির্দিষ্ট ২৭ Category ও ২৭ Profile-এর আলাদা Protected Marker/Manifest না থাকায় ওই নির্দিষ্ট ২৭+২৭ সেটকে বর্তমান সব রেকর্ড থেকে আলাদা করে শনাক্ত করা যায়নি। তাই সব ৫৮+৫৯৮ রেকর্ডের সামগ্রিক Count/ID Integrity যাচাই করা হয়েছে; এটি এখনও স্বয়ংক্রিয় Pre/Post Publish Gate-এর বিকল্প নয়।

### নতুন কোড সংশোধন ও Deploy

1. পুরোনো Provider Records-এ `coordinateAccuracy` অনুপস্থিত থাকলেও `mapLocationPrecision`-এ থাকা `exact/area` Metadata ব্যবহার করে Map Pin দেখানোর জন্য compatibility fix যোগ করা হয়েছে।
2. Legacy Area-level Pin-কে “আনুমানিক এলাকা Marker” এবং তার Distance-কে “আনুমানিক দূরত্ব” হিসেবে চিহ্নিত করা হয়েছে; Area Coordinate-কে Exact GPS বলা হচ্ছে না।
3. Creator Control Panel-এর Heading নির্দিষ্ট করা হয়েছে এবং “নতুন প্রতিষ্ঠান/সেবাদাতা যাচাই” Section-এর Navigation Link যোগ করা হয়েছে; Section আগে থাকলেও মূল Navigation-এ Link ছিল না।
4. Floating AI Assistant-এর Header ধরে Pointer/Touch দিয়ে Drag করে সরানোর সুবিধা যোগ করা হয়েছে।
5. এই সংশোধনগুলোর TypeScript, Unit Test ও Production Build GitHub Actions-এ সফল এবং সর্বশেষ Preview Deploy Live হয়েছে।

### বর্তমান গুরুত্বপূর্ণ ঘাটতি — এখনও FAIL/PARTIAL

| Requirement | বর্তমান অবস্থা | Live Evidence / কারণ |
|---|---|---|
| Owner Claim / Existing Profile Merge | **FAIL** | Owner Registration-এর পরে নিরাপদ Claim Request, Approval ও Profile Ownership Transfer-এর পূর্ণ Workflow নেই। শুধু Phone Match দিয়ে Ownership দেওয়া যাবে না। |
| Automated Preview Data Safety Gate | **FAIL** | ২৭+২৭ protected record-এর manifest এবং deploy block/rollback gate নেই। |
| Public Directory Candidate → Live Promotion | **FAIL / BLOCKED BY DATA QUALITY** | ৩৯৮ Approved Candidate-এর মাত্র ৭টির Coordinate আছে; ৩৯১টির Accuracy এখনো Unknown। ১৩৮টি Candidate-এর Phone বিদ্যমান Provider-এর সঙ্গে মেলে। তাই সব Candidate-কে একসঙ্গে Live করলে Duplicate/ভুল Location হওয়ার ঝুঁকি আছে। |
| Pending Candidate Assignment | **PARTIAL** | ১৯ Pending Candidate-এর কাউকেই Reviewer Assign করা হয়নি। UI-তে Assignment Action আছে; Creator/Admin-এর অনুমোদিত Reviewer নির্বাচন করে দায়িত্ব দিতে হবে। Live Provider-এর ৯৩ Pending Profile-এ Reviewer Assigned আছে। |
| Android Profile Photo — Camera/File Manager | **FAIL** | Profile/User/Provider Photo-এর জন্য Camera/File Picker Upload ও Persistent Storage Flow পাওয়া যায়নি। Category Image Upload আলাদা Feature; সেটি Profile Photo Requirement পূরণ করে না। |
| Creator Call/WhatsApp Contact Page | **FAIL / INPUT NEEDED** | Support Centre/Ticket আছে; Creator Photo, Designation, Direct Call ও WhatsApp-এর পূর্ণ Contact Page নেই। অনুমোদিত Phone/WhatsApp Number ছাড়া Link বানানো যাবে না। |
| AI Documentation Knowledge Base | **PARTIAL** | AI Service Search/Provider Context ব্যবহার করে; Master README/সব Software Documentation-এর Versioned Knowledge Index/Refresh Flow প্রমাণিত নয়। |
| Mobile Device End-to-End Acceptance | **NOT TESTED** | GitHub CI Build/Unit Test পাস হলেও বাস্তব Android Camera, File Picker, Touch, Responsive Admin Form ও Login/Reload Workflow এই Audit-এ Device Interaction দিয়ে পরীক্ষা করা হয়নি। |
| Dependency Security Audit | **NEEDS REVIEW** | Render Build Log-এ ৬টি npm vulnerability (১টি Low, ৫টি High) রিপোর্ট হয়েছে। নির্দিষ্ট Dependency Advisory যাচাই ছাড়া `npm audit fix --force` চালানো হয়নি। |

### পরবর্তী নিরাপদ কাজের অগ্রাধিকার

1. Candidate-এর ১৩৮ Phone Match আগে Duplicate Review; ৩৯১ Unknown Location-এর Address Geocoding/Verification; তারপর কেবল যাচাইযোগ্য Entry Live Promotion।
2. Owner Claim Request, Admin/Creator Approval, Audit Trail ও IDOR/Role Isolation Test।
3. Profile Photo-এর Persistent Storage সিদ্ধান্ত/অনুমোদন; তারপর Camera/File Picker UI/API।
4. Creator Contact Page-এর অনুমোদিত ছবি, Designation, Phone ও WhatsApp Link।
5. Automated Preview Snapshot/ID Comparison Gate এবং Android End-to-End Test।
6. npm Vulnerability-এর Advisory/Dependency Path যাচাই করে non-breaking remediation।

**চূড়ান্ত অবস্থা:** Preview বর্তমানে Live এবং CI পাস; কিছু নির্দিষ্ট ত্রুটি সংশোধন করা হয়েছে। কিন্তু Master Requirements-এর সব চাহিদা এখনও পূরণ হয়নি। উপরের FAIL/PARTIAL/NOT TESTED Requirement-গুলোকে সম্পূর্ণ বলা যাবে না।
