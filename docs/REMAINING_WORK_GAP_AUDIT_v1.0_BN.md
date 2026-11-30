# SEBA BONDHU CHARU — Remaining Work & Gap Audit v1.0

- **তারিখ:** 2026-12-01
- **Repository:** `sayeeda3385/---SEBA-BONDHU-CHARU-`
- **Target branch:** `phase-0-1-preview-foundation`
- **Target environment:** Render Preview — `https://seba-bondhu-charu-preview.onrender.com/`
- **Parent requirement:** Root `README.md`, Chapter 1–30 (বিশেষত Chapter 29-এর ১৬৫টি consolidated acceptance requirement)
- **Modern Upgrade:** `docs/MODERN_UPGRADE_ADDENDUM_v1.0_BN.md`, MU-001–MU-039
- **Document type:** Source-level preliminary gap audit এবং implementation backlog
- **নিরাপত্তা অবস্থা:** Preview-only; কোনো Production/Main/Production DB পরিবর্তন অনুমোদিত নয়।

---

## 1. উদ্দেশ্য ও Audit সীমা

এই নথিতে Master README এবং Modern Upgrade Addendum—দুইটির শর্তকে বর্তমান Preview source code-এর সঙ্গে মিলিয়ে অবশিষ্ট কাজ, অগ্রাধিকার, প্রয়োজনীয় পরীক্ষা ও acceptance evidence একত্র করা হয়েছে। এটি implementation plan; কোনো feature সম্পন্ন হয়েছে এমন ঘোষণা নয়।

### 1.1 Status সংজ্ঞা

- **PASS:** Acceptance criteria বাস্তব পরিবেশে যথাযথ test evidence-সহ পূরণ।
- **FAIL:** পর্যালোচিত Source Code-এ প্রয়োজনীয় feature/আচরণ অনুপস্থিত বা স্পষ্টভাবে অসম্পূর্ণ।
- **PARTIAL:** কিছু implementation আছে, কিন্তু সম্পূর্ণ acceptance criteria বা evidence নেই।
- **NOT TESTED:** বর্তমান Source Code/Metadata থেকে নির্ভরযোগ্য সিদ্ধান্ত সম্ভব নয়; runtime/integration/security test দরকার।

### 1.2 Audit evidence ও সীমাবদ্ধতা

এই প্রাথমিক পর্যালোচনায় নিচের source file ও metadata দেখা হয়েছে:

- `README.md` এবং `docs/MODERN_UPGRADE_ADDENDUM_v1.0_BN.md`
- `src/App.tsx`
- `src/components/ServiceMapView.tsx`
- `src/components/BookingWorkspace.tsx`
- `src/components/ProviderWorkspace.tsx`
- `src/components/UserPanel.tsx`
- `src/components/AdminDashboard.tsx`
- `src/components/GeminiAssistant.tsx`
- `src/components/SupportCenter.tsx`
- `src/lib/api.ts`, `src/lib/types.ts`
- `server.ts`, `src/server/store.ts`, `src/server/seedData.ts`
- `package.json`, `index.html`, `src/main.tsx`, `firestore.rules`
- Render Preview service metadata ও deploy history

**গুরুত্বপূর্ণ সীমা:** Build, lint/typecheck, test suite, live browser E2E, database row read-back, restart persistence, backup restore ও security penetration/IDOR test এই audit-এ চালানো হয়নি। তাই Source Code-এ উপস্থিত বলে মনে হওয়া কোনো feature-কে পূর্ণ PASS বলা হয়নি। নিচের status হলো source-level preliminary status; runtime test-এর পরে পরিবর্তন করতে হবে।

### 1.3 বর্তমান Stack বিষয়ে বাধ্যতামূলক নির্দেশ

- Supabase-এ Migration/স্থানান্তর করা যাবে না।
- বর্তমান Repository, Backend, Database, Authentication, Storage, API, AI Provider, Map Provider, Hosting ও Render Preview setup যেখানে আছে সেখানেই থাকবে।
- বর্তমান source-এ Neon PostgreSQL driver/persistence code পাওয়া গেছে; প্রকৃত live database connectivity ও data persistence এখনও runtime-এ যাচাই করতে হবে।
- বর্তমান Map component-এ OpenStreetMap iframe দেখা গেছে; Master README-তে Google Maps-এর উল্লেখ আছে। এটি একটি documented stack discrepancy; কোনো Map Provider পরিবর্তন এই audit অনুমোদন করে না।
- কোনো Provider/Database/Auth/Storage/Hosting/Map/AI stack পরিবর্তনের আগে read-only assessment, compatibility, backup/rollback plan এবং ব্যবহারকারীর পৃথক স্পষ্ট অনুমোদন লাগবে।
- Mobile + Password authentication বজায় থাকবে। OTP, Mock OTP, SMS OTP, Email OTP, OTP Provider/API সম্পূর্ণ নিষিদ্ধ। Duplicate mobile prevention ও phone-unverified policy অক্ষত রাখতে হবে।

---

## 2. Modern Upgrade Addendum — MU-001 থেকে MU-039 Status

প্রাথমিক Source Code review অনুযায়ী:

- **FAIL: ২১টি**
- **PARTIAL: ১৮টি**
- **PASS: ০টি সম্পূর্ণভাবে প্রমাণিত**
- **NOT TESTED:** উপরের source-level status-এর বাইরে থাকা runtime acceptance evidence; অর্থাৎ পূর্ণ runtime test suite এখনও বাকি।

এখানে FAIL মানে source review-এ feature অনুপস্থিত/অপূর্ণ; live site-এ পরীক্ষা করে ব্যর্থ প্রমাণ করা হয়েছে—এমন দাবি নয়।

| ID | Priority | প্রাথমিক Status | অবশিষ্ট কাজ / Acceptance |
|---|---|---|---|
| MU-001 | P1 | FAIL | Homepage-এ Admin-controlled Emergency Services section; শুধু eligible/approved provider দেখাতে হবে। |
| MU-002 | P1 | PARTIAL | Mobile-first Homepage hierarchy, search/location/category/nearby/popular/AI section ও সব breakpoint test সম্পূর্ণ করা। |
| MU-003 | P1 | PARTIAL | Category icon/image, label, order, visibility ও featured state Admin/Dynamic Category থেকে নিয়ন্ত্রণ; hardcoded duplicate list বাদ। |
| MU-004 | P1 | PARTIAL | Loading, Empty, Error, GPS-denied ও Offline/Unavailable fallback implement ও test। |
| MU-005 | P1 | PARTIAL | GPS বা selected Manual Location-এর ভিত্তিতে distance sort; missing coordinate handling-সহ test। |
| MU-006 | P1 | PARTIAL | Invalid/missing coordinates-কে nearest হিসেবে না দেখানো; location unavailable হলে স্পষ্ট fallback। |
| MU-007 | P1 | FAIL | একই filtered result set দিয়ে Map/List; marker click ↔ list selection/profile sync। |
| MU-008 | P1 | PARTIAL | GPS permission-এর আগে explanation, denial fallback, Map failure-এ functional List View। |
| MU-009 | P1 | FAIL | Weekly schedule, weekday, start/end, break, holiday/leave ও exceptional date management। |
| MU-010 | P1 | PARTIAL | Schedule ও Provider/Admin action-ভিত্তিক বাস্তব Available/Busy/Unavailable state; seed/demo state-কে live availability বলা যাবে না। |
| MU-011 | P2 | FAIL | Portfolio item schema ও UI: title, description, service/category, optional date, image, moderation state। |
| MU-012 | P2 | FAIL | Before/After label, linked media, customer consent ও private image protection। |
| MU-013 | P1 | PARTIAL | Verification record, active/expired/suspended/rejected state, evidence, actor, timestamp ও badge withdrawal। |
| MU-014 | P1 | PARTIAL | Provider availability calendar; selected date-এর available/unavailable state। |
| MU-015 | P1 | FAIL | Schedule, duration, break, leave ও existing confirmed booking থেকে valid time slot তৈরি। |
| MU-016 | P0 | FAIL | একই Provider/Resource-এর overlapping confirmed booking DB/API স্তরে block। |
| MU-017 | P0 | FAIL | Transaction-safe concurrent booking; simultaneous request-এ একটিই slot পাবে, অন্যটি conflict response পাবে। |
| MU-018 | P1 | FAIL | Reschedule request, proposed slot, requester, reason, approval/rejection ও status history। |
| MU-019 | P1 | FAIL | Provider completion proposal; Customer confirm/dispute; timeout/exception policy। |
| MU-020 | P2 | FAIL | Emergency priority flag, provider acceptance, queue semantics ও audit trail। |
| MU-021 | P1 | PARTIAL | Existing Favorite UI/API end-to-end যাচাই; Provider ও Shop support এবং add/remove persistence নিশ্চিত করা। |
| MU-022 | P1 | PARTIAL | Favorite Customer-private; cross-customer IDOR/privacy tests। |
| MU-023 | P1 | PARTIAL | Customer dashboard-এ Upcoming/Pending/Completed/Cancelled/Disputed ও Favorites summary/list। |
| MU-024 | P1 | FAIL | Provider dashboard: incoming request, accepted/upcoming booking, schedule, profile completion ও portfolio। |
| MU-025 | P1 | PARTIAL | Completed booking eligibility, duplicate review prevention, report/moderation status ও audit; provider reply চালু থাকলে সেটিও। |
| MU-026 | P1 | FAIL | Admin Dynamic Category/Service-এ Emergency flag ও visibility; eligible Provider/Shop ছাড়া listing নয়। |
| MU-027 | P1 | PARTIAL | Emergency results-এ real availability, service/area/contact/verification; unavailable provider-কে available নয়। |
| MU-028 | P1 | PARTIAL | অনুমোদিত contact action; click-কে completed call বলা যাবে না; প্রয়োজনীয় audit event। |
| MU-029 | P2 | FAIL | Optional voice input, browser support detection, explicit microphone consent ও permission handling। |
| MU-030 | P2 | FAIL | Voice unavailable/denied হলে text fallback; transcript correction; raw audio default-এ store নয়। |
| MU-031 | P1 | PARTIAL | Voice/Text AI কোনো booking/cancel/payment action Customer confirmation ছাড়া করবে না; action authorization test। |
| MU-032 | P1 | FAIL | Admin Emergency eligibility, homepage visibility, priority ও notice controls। |
| MU-033 | P1 | PARTIAL | Pending/Visible/Hidden/Reported/Actioned review states; moderator, reason ও timestamp। |
| MU-034 | P2 | FAIL | Schedule, portfolio, favorite abuse, emergency listing ও booking conflict report/filter। |
| MU-035 | P1 | FAIL | Database, storage, API, map, realtime/notification-এর প্রকৃত health/error signal; static green indicator নয়। |
| MU-036 | P2 | FAIL | PWA manifest, icons, service worker, installability ও update prompt। |
| MU-037 | P1 | PARTIAL | Offline cache state স্পষ্ট; server mutation offline-এ success দেখানো যাবে না; stale content label। |
| MU-038 | P1 | FAIL | Realtime update ও polling/manual refresh fallback; duplicate event ও stale status protection। |
| MU-039 | P1 | FAIL | Notification queued/sent/failed/read delivery status; external delivery না হলে sent দাবি নয়। |

---

## 3. Master README — অবশিষ্ট কাজের Backlog

নিচের Master Requirement ID-গুলো Parent README Chapter 29-এর ১৬৫টি requirement-এর নম্বর। প্রতিটি কাজের পরে সংশ্লিষ্ট requirement reference রাখা হয়েছে, যাতে implementation ও retest-এ traceability বজায় থাকে।

### 3.1 Homepage, Map ও Location

**Priority: P1**

- [ ] সম্পূর্ণ Map View: pan/zoom/navigation ও provider/shop/worker-এর একাধিক valid marker। [MR-001–008]
- [ ] Map Marker ও Provider List একই query/filter/result set থেকে render; উভয় দিকের selection sync। [MR-004–008]
- [ ] Category অনুযায়ী marker icon/color/legend এবং map filters। [MR-006–007]
- [ ] GPS denied/unavailable হলে Manual Location; Map provider ব্যর্থ হলে retry ও usable list fallback। [MR-009–010]
- [ ] Seed/Demo location, rating, provider ও availability স্পষ্টভাবে Demo হিসেবে চিহ্নিত; বাস্তব verified হিসেবে দেখানো যাবে না। [MR-002, MR-011–012, MR-048]
- [ ] Provider/shop-এর coordinates, address, service area ও source record-এর consistency যাচাই। [MR-012]
- [ ] Master README-তে Google Maps উল্লেখ বনাম বর্তমান source-এর OpenStreetMap iframe—এই discrepancy নথিভুক্ত রেখে provider change ছাড়া বর্তমান provider-এ acceptance criteria পূরণ/সিদ্ধান্ত। [MU-007–008]

### 3.2 Category, Service, Provider, Worker ও Shop

**Priority: P1**

- [ ] Admin-এর Category/Subcategory/Service CRUD: বাংলা/ইংরেজি নাম, description, icon, image, parent, order, status, custom fields। [MR-013–014]
- [ ] Provider/Worker-এর complete profile, skill, experience, service area, location, availability, price, verification ও edit history। [MR-015, MR-023]
- [ ] Shop/Branch/Owner/Staff/Opening Hours/Gallery/Services management। [MR-016, MR-041–044]
- [ ] Profile, Shop, Category ও Gallery image upload/replace/archive/remove workflow। [MR-017, MR-046]
- [ ] Active/Inactive, Archive/Restore ও historical relation preservation। [MR-018–020]
- [ ] Duplicate mobile/person/shop detection ও safe link/merge process। [MR-021–022]
- [ ] Verification actor, evidence, timestamp, expiry ও badge lifecycle। [MR-023]
- [ ] Dynamic Category update Customer Search, Profile, Shop Listing ও Booking Form-এ propagate। [MR-024]
- [ ] Verified Provider, Portfolio ও schedule feature MU-009–013 অনুযায়ী implement।

### 3.3 Booking, Quotation ও Work Progress

**Priority: P0/P1**

- [ ] Booking, Quotation ও Work Progress আলাদা tab/subpage এবং একই server-side source record। [MR-025, MR-039]
- [ ] Quotation line item-এর structured model: description, quantity, unit, unit price, labour/material/other charge, line total। [MR-026–029]
- [ ] Add/Edit/Remove/Reorder line controls এবং live subtotal/grand total calculation। [MR-026–029]
- [ ] Server-side total recalculation/validation; client-supplied total trust করা যাবে না। [MR-029]
- [ ] Draft save/edit/preview/send ও immutable revision history। [MR-030–031]
- [ ] Customer quotation inbox, details, line items, validity/status ও provider information। [MR-032]
- [ ] বাংলা Font-সহ PDF preview/download/print; private URL ও ownership authorization। [MR-033–034]
- [ ] Accept/Reject, optional reject reason, actor/timestamp/audit history। [MR-035–036]
- [ ] Booking state transition server-side rules; quotation acceptance-কে payment/advance completion হিসেবে গণ্য নয়। [MR-037–038]
- [ ] Customer/Provider/Shop/Worker একই booking/work-progress state দেখবে; cross-account access blocked। [MR-039–040]
- [ ] Provider schedule, calendar, time slot, overlap prevention ও concurrent transaction-safe booking। [MU-009–017]
- [ ] Reschedule approval, completion confirmation/dispute ও emergency priority। [MU-018–020]

### 3.4 Customer Dashboard, Provider Dashboard ও Review

**Priority: P1**

- [ ] Customer upcoming/pending/completed/cancelled/disputed bookings summary ও detail। [MU-023]
- [ ] Provider incoming/upcoming bookings, schedule, profile completion ও portfolio management। [MU-024]
- [ ] Customer/Shop/Provider Favorite add/remove/list persistence ও ownership isolation। [MU-021–022]
- [ ] Review শুধু eligible completed booking থেকে; duplicate prevention, report, moderation reason/status/actor/time। [MR-048, MU-025, MU-033]
- [ ] Provider reply feature চালু থাকলে reply history ও moderation/audit। [MU-025]

### 3.5 Emergency Services

**Priority: P1/P2**

- [ ] Admin-controlled Emergency Category/Service/Provider eligibility ও Homepage visibility। [MU-001, MU-026, MU-032]
- [ ] Emergency listing-এ actual service area, verified status, availability ও contact। [MU-027]
- [ ] Emergency priority flag ও Provider acceptance; normal booking integrity নষ্ট করা যাবে না। [MU-020]
- [ ] Call/contact click event ও completed call-এর পার্থক্য বজায় রাখা। [MU-028]
- [ ] Emergency notice, audit, filters ও reports। [MU-032, MU-034]

### 3.6 Customer Care ও AI Escalation

**Priority: P1**

- [ ] Customer Care Centre-কে Contact & Support থেকে পৃথক module হিসেবে যাচাই/সম্পূর্ণ করা। [MR-049]
- [ ] Login/OTP ছাড়াই Name + Mobile দিয়ে complaint submit; duplicate/spam/rate limit ও validation। [MR-050–051]
- [ ] Unique Ticket, attachment, customer/assigned responder, reply history ও status history। [MR-052–055]
- [ ] Customer-এর নিজের ticket নিরাপদে lookup; অন্যের ticket access blocked। [MR-053–054]
- [ ] AI শুধু approved knowledge base/FAQ/manual/policy/ticket context থেকে উত্তর দেবে। [MR-056]
- [ ] Low-confidence response হলে অনুমান না করে Human/Chief Product Intelligence escalation। [MR-057–059]
- [ ] Bangla/English/mixed-language response ও AI/human reply history। [MR-060]
- [ ] Voice input optional; consent, transcript correction, text fallback ও no-auto-action। [MU-029–031]

### 3.7 Authentication, Session ও Authorization

**Priority: P0**

- [ ] Mobile + Password; OTP/Mock OTP/SMS OTP/Email OTP/OTP API কোথাও নেই—source/config/network regression scan। [MR-061]
- [ ] Duplicate mobile prevention, secure password hashing ও phone-unverified label। [MR-062–063, MR-070]
- [ ] Refresh, browser reload, session restore, logout, expiry ও invalid-cookie E2E। [MR-064–069]
- [ ] Logout-এর পরে refresh/session invalidation এবং protected API denial। [MR-067]
- [ ] Customer-to-Customer, Provider-to-Provider, Shop-to-Shop IDOR এবং role escalation tests। [MR-093–103]
- [ ] Role change, admin action, verification, archive/restore ও security event audit। [MR-103]

### 3.8 File, Image, Gallery ও Persistent Storage

**Priority: P0/P1**

- [ ] বর্তমান storage provider/config read-only যাচাই; কোনো provider migration নয়। [MU Section 2]
- [ ] Secure upload endpoint ও File Type/MIME/Extension/Size/Content validation। [MR-071–074]
- [ ] Persistent private storage; Render ephemeral local disk-এ permanent user file নয়। [MR-077]
- [ ] Entity owner, storage key, MIME, size, checksum, created time ও access policy metadata। [MR-076]
- [ ] Profile/Shop/Category/Complaint Gallery upload/preview/replace/archive/order। [MR-075, MR-078]
- [ ] Unauthorized/guessable URL, path traversal ও executable upload tests। [MR-073]
- [ ] Upload failure/retry ও file persistence/restart test। [MR-074, MR-077]

### 3.9 Database, Persistence, Backup ও Data Integrity

**Priority: P0 — Feature implementation-এর আগে**

- [ ] বর্তমান Neon/PostgreSQL connection ও live Preview database identity read-onlyভাবে নিশ্চিত। [MR-079]
- [ ] DATABASE_URL/config missing হলে safe fail behavior; accidental JSON fallback/seed overwrite বন্ধ বা explicit status। [MR-080, MR-085, MR-089]
- [ ] API Write → DB row/state read-back → server restart → read-back round-trip evidence। [MR-081–082]
- [ ] Current JSONB app-state persistence design-এর lost update/concurrent write risk বিশ্লেষণ। [MR-083–084]
- [ ] Write queue error handling, awaited persistence/commit semantics ও failure propagation যাচাই/সংশোধন। [MR-083–084, MR-090]
- [ ] Booking/Quotation/Payment/Complaint/Audit data-এর transaction integrity। [MR-084, MR-091]
- [ ] Seed/startup routine existing user data overwrite বা duplicate তৈরি করে কি না পরীক্ষা। [MR-085]
- [ ] Legacy/missing optional field ও schema version backward compatibility। [MR-086]
- [ ] Migration-এর আগে backup/rollback plan; backup restore drill। [MR-087–088]
- [ ] DB failure হলে fail-closed; empty seed দিয়ে existing data overwrite নয়। [MR-089]
- [ ] DB commit সফল হওয়ার আগে mutation success response নয়। [MR-090]
- [ ] Migration readiness-এ migration execute, schema verify ও data check; file presence alone PASS নয়। [MR-092]

**সতর্কতা:** এই backlog কোনো Database Migration/Schema Write-কে স্বয়ংক্রিয় অনুমোদন করে না। প্রথমে backup, exact change plan, rollback plan এবং পৃথক অনুমোদন প্রয়োজন।

### 3.10 API Security ও Access Control

**Priority: P0**

- [ ] সব protected route-এ server-side authentication/RBAC। [MR-093]
- [ ] Customer নিজের profile/booking/quotation/complaint/file ছাড়া অন্য কিছু দেখতে/পরিবর্তন করতে পারবেন না। [MR-094]
- [ ] Provider/Worker নিজের বা অনুমোদিত assignment-এর data-তেই সীমাবদ্ধ। [MR-095]
- [ ] Shop Owner/Staff নিজের shop/branch scope-এ সীমাবদ্ধ। [MR-096]
- [ ] Admin/Creator privilege separation; request body/Frontend state দিয়ে role escalation নয়। [MR-097]
- [ ] ID guessing, URL/body manipulation, cross-tenant ও IDOR security suite। [MR-098]
- [ ] Input validation, rate limit, abuse protection, secure CORS/cookie/CSRF/security headers। [MR-099, MR-101]
- [ ] Secrets server-side environment-এ; frontend bundle/repository-তে secret নয়। [MR-100]
- [ ] Sensitive data logging/response থেকে বাদ; secure error handling। [MR-102]
- [ ] Privileged action-এর immutable audit evidence। [MR-103]

### 3.11 Mobile UI, Accessibility ও Error States

**Priority: P1**

- [ ] Mobile width-এ horizontal overflow, clipped text/button/modal/form test। [MR-104]
- [ ] Full-width notice/announcement strip। [MR-105]
- [ ] Booking, Quotation, Profile, Gallery, Map ও Admin form responsive layout। [MR-106]
- [ ] Quotation add/remove/reorder/total controls mobile-এ ব্যবহারযোগ্য। [MR-107]
- [ ] Label, required state, validation, save/cancel/retry feedback। [MR-108]
- [ ] Loading/Empty/Error/Offline/Success state পৃথক। [MR-109]
- [ ] Bengali Unicode/font, mixed-language search, long address overflow। [MR-110]
- [ ] সব control functional; keyboard navigation, contrast, accessible labels ও touch target। [MR-111–112]

### 3.12 AI Assistant ও Service Search

**Priority: P1/P2**

- [ ] বাংলা/ইংরেজি/mixed language এবং একবারে একটি প্রয়োজনীয় clarifying question। [MR-113]
- [ ] AI suggestions real Category/Service/Provider/Shop database থেকে। [MR-114–115]
- [ ] Fake provider/price/rating/availability/booking claim নিষিদ্ধ। [MR-116]
- [ ] Confidence কম হলে support ticket/escalation। [MR-117]
- [ ] AI provider usage/error/escalation monitoring। [MR-118]
- [ ] বিদ্যমান AI provider ও server-side secret বজায় রেখে graceful failure। [MR-119]
- [ ] Customer confirmation ছাড়া booking/payment/cancellation নয়। [MR-120, MU-031]

### 3.13 Admin, Contact, Analytics ও System Health

**Priority: P1/P2**

- [ ] Admin CRUD/archive/restore: provider/shop/worker/category/location/booking/quotation/complaint। [MR-041–042]
- [ ] Shop Owner/Staff scope ও server-side permission। [MR-043–044]
- [ ] Contact person/mobile/email/address CRUD, order ও visibility। [MR-045]
- [ ] Direct call ও profile contact তথ্য সঠিক record থেকে। [MR-047]
- [ ] Admin analytics-এ বাস্তব DB count/status; demo metrics হলে Demo label। [MR-048]
- [ ] Review moderation ও complaint assignment/reply history। [MR-052–059]
- [ ] Emergency/schedule/portfolio/booking conflict report। [MU-032–034]
- [ ] Database/storage/API/map/realtime/notification health check; শুধু `{ok:true}` নয়। [MU-035]

### 3.14 PWA, Offline, Realtime ও Notification

**Priority: P1/P2**

- [ ] Manifest, icons, service worker ও installability। [MU-036]
- [ ] Cache strategy: public content stale/offline label; sensitive/private content leak নয়। [MU-037]
- [ ] Offline-এ booking/payment/verification mutation success দেখানো যাবে না। [MU-037]
- [ ] Realtime provider বর্তমান stack-এ থাকলে ব্যবহার; না থাকলে অনুমোদিত fallback design। Provider migration নয়। [MU-038]
- [ ] Polling/manual refresh fallback, duplicate event prevention ও stale state recovery। [MU-038]
- [ ] Notification queued/sent/failed/read status; channel সত্যিই send না করলে sent claim নয়। [MU-039]

### 3.15 GitHub, Render ও Delivery Governance

**Priority: P0/P1**

- [ ] এই repository ও Preview branch-ই target; ভুল repo/branch নয়। [MR-121–123]
- [ ] Branch divergence/PR/patch source review ছাড়া merge/cherry-pick নয়। [MR-124–128, MR-163]
- [ ] File SHA/backup/branch HEAD verify করে commit; post-write read-back। [MR-126, MR-129–130]
- [ ] Render service name, branch, region ও auto-deploy setup অযথা পরিবর্তন নয়। [MR-131–133]
- [ ] Deploy-এর আগে dependency install, lint/typecheck, build, unit/API/integration/security test। [MR-134]
- [ ] Deploy-এর পরে health, startup/log, auth, CRUD, map, booking, quotation, upload, DB round-trip। [MR-135]
- [ ] Restart/redeploy-এর পর auth restore ও persistence test। [MR-136]
- [ ] Build/deploy failure হলে log/root cause; success evidence ছাড়া complete নয়। [MR-137]
- [ ] Free plan sleep/cold start/resource limits report। [MR-138]
- [ ] Main/Production DB/Secrets/Deploy/DNS untouched। [MR-140]

---

## 4. P0/P1/P2 Implementation Order

### P0 — Data Integrity, Booking Integrity & Security

**এই ধাপ শেষ না করে high-risk booking/data features release করা যাবে না।**

1. [ ] Current Preview branch, commit SHA, critical files ও DB backup evidence capture।
2. [ ] Database connection, schema, persistence queue, write/commit behavior read-only audit।
3. [ ] JSONB state write concurrency/lost-update risk reproduce or test harness design।
4. [ ] Awaited/atomic persistence semantics; failure response and retry behavior।
5. [ ] Database round-trip + restart + restore test।
6. [ ] Booking slot conflict model ও DB/API transaction-safe protection।
7. [ ] Customer/Provider/Shop role ownership & IDOR security test।
8. [ ] No-OTP authentication, refresh, logout, duplicate mobile regression test।
9. [ ] Structured Quotation data model/API plan; migration backup/rollback plan।
10. [ ] Build/lint/unit/API/security regression suite pass before P1 release।

### P1 — Core Marketplace Completion

1. [ ] Map/List multi-marker synchronization and location fallback।
2. [ ] Provider weekly schedule, break, leave, exceptional date and availability।
3. [ ] Calendar and real time-slot generation।
4. [ ] Booking conflict-safe confirmation, reschedule approval, completion confirmation।
5. [ ] Structured quotation rows, revision, PDF, acceptance/rejection and audit।
6. [ ] Customer and Provider Dashboard।
7. [ ] Favorite privacy, review eligibility and moderation।
8. [ ] Emergency service and Admin governance।
9. [ ] Private persistent file upload/gallery।
10. [ ] Customer Care escalation and support history।
11. [ ] Real System Health, error states and notification fallback।
12. [ ] Mobile responsive and accessibility regression tests।

### P2 — Modern Experience & Enhancements

1. [ ] Provider Portfolio/Before-After gallery with consent and moderation।
2. [ ] AI Voice Input with permission, transcript correction and text fallback।
3. [ ] PWA manifest/service worker/install/update।
4. [ ] Offline-safe public cache and mutation blocking।
5. [ ] Realtime/polling resilience and notification delivery tracking।
6. [ ] Advanced Admin analytics and operational reports।

---

## 5. Test & Acceptance Evidence Register

প্রতিটি implementation item-এর জন্য test record-এ নিচের তথ্য দিতে হবে:

- Requirement ID (MR-xxx / MU-xxx)
- Test Case ID
- Date/time and timezone
- Environment (Preview only)
- Git branch and commit SHA
- Render deploy ID (যদি deploy করা হয়)
- Test account role (কোনো secret/password সংরক্ষণ নয়)
- Preconditions and test data
- Steps, expected result, actual result
- Status: PASS / FAIL / PARTIAL / NOT TESTED
- Evidence reference (log/test report/screenshot/API result/DB row proof)
- Defect ID ও retest result

### Minimum regression suites

- [ ] Build, lint/typecheck ও unit tests।
- [ ] API integration ও database round-trip।
- [ ] Restart/redeploy persistence।
- [ ] Concurrent booking conflict।
- [ ] Quotation line-item math ও ownership।
- [ ] Auth refresh/logout/expiry/no-OTP।
- [ ] Customer-to-customer / shop-to-shop / provider-to-provider IDOR।
- [ ] File upload type/size/access/persistence।
- [ ] Map marker/list/filter/GPS/manual fallback।
- [ ] Customer Care public ticket/rate limit/lookup/AI escalation।
- [ ] Mobile viewport/accessibility।
- [ ] PWA offline mutation safety ও notification fallback।

---

## 6. Explicitly Out of Scope / নিষিদ্ধ পরিবর্তন

- Supabase Auth/PostgreSQL/Storage setup, migration, data copy বা authentication conversion।
- Production DB schema/data, Production secrets, Production deploy, DNS/live cutover।
- Main branch merge/push, branch deletion, force push।
- Render service/project rename বা অপ্রয়োজনীয় service configuration change।
- বর্তমান Database/Auth/Storage/AI/Map/Hosting provider পরিবর্তন—পৃথক স্পষ্ট অনুমোদন ছাড়া।
- OTP/Mock OTP/SMS OTP/Email OTP/OTP provider/API।
- User data delete/reset/overwrite; backup ও explicit approval ছাড়া destructive migration।
- Seed/demo provider, rating, location, availability-কে real verified data হিসেবে দেখানো।

---

## 7. Completion Definition

কোনো item “সম্পন্ন” বলা যাবে কেবল যখন:

1. Requirement ID ও acceptance criteria পূরণ।
2. Preview branch-এ code/documentation commit SHA পাওয়া গেছে।
3. প্রয়োজনীয় build/lint/test pass।
4. সংশ্লিষ্ট API/UI বাস্তবে Preview-তে test।
5. Database feature হলে write/read/restart proof।
6. Security/ownership test pass।
7. Render deploy status ও deploy commit যাচাই (যদি deploy প্রযোজ্য হয়)।
8. Known issue ও rollback plan report করা হয়েছে।

শুধু README-তে লেখা, UI-তে button দেখা, API route থাকা বা source code-এ function থাকা—এগুলো একা PASS নয়।

---

## 8. Audit Snapshot — 2026-12-01

- Parent Master README: Chapter 1–30; Chapter 29-এ ১৬৫টি consolidated acceptance requirements।
- Modern Upgrade Addendum: MU-001–MU-039।
- Preliminary MU source-review status: ২১ FAIL, ১৮ PARTIAL, ০ fully evidenced PASS।
- Build/lint/unit/API/E2E/security/live DB round-trip/restart/restore: NOT TESTED in this audit.
- Render service metadata previously read: service active, Preview branch `phase-0-1-preview-foundation`, auto deploy enabled, Free plan, Singapore region.
- Latest recorded successful Render deploy: 2026-11-29; documentation commits on 2026-12-01 were not proven deployed.
- No application code, database, production, Main branch, Render configuration or deployment was changed as part of this audit.

**পরবর্তী কাজ:** P0-এর read-only database/persistence/security investigation ও backup/rollback proposal; তারপর পৃথক অনুমোদন নিয়ে Preview-only implementation এবং test।



### 3.16 Test, Audit, Acceptance Evidence ও Change Control — MR-141–165

**Priority: P0/P1 — প্রতিটি release-এর বাধ্যতামূলক gate**

- [ ] প্রতিটি Master Requirement ও MU ID-এর unique test case, priority, status ও evidence reference বজায় রাখা। [MR-141]
- [ ] Status শুধু PASS/FAIL/PARTIAL/NOT TESTED; code presence বা UI screenshot একা PASS নয়। [MR-142]
- [ ] Build, typecheck/lint, unit, API, integration, security, E2E ও mobile/browser test আলাদা report। [MR-143]
- [ ] Map acceptance: zoom/pan, marker accuracy, marker/list sync, category filter, manual location ও fallback। [MR-144]
- [ ] Booking/Quotation acceptance: multi-line items, calculations, revision, PDF, download/print, accept/reject ও ownership isolation। [MR-145]
- [ ] Authentication acceptance: refresh, restore, logout, expiry, invalid cookie, duplicate mobile ও no-OTP policy। [MR-146]
- [ ] Persistence acceptance: API write/read, DB row evidence, concurrent update ও restart/redeploy persistence। [MR-147]
- [ ] File acceptance: valid/invalid type, size, unauthorized access, replace, archive ও persistence। [MR-148]
- [ ] Customer Care acceptance: public complaint, spam/rate limit, ticket lookup, AI confidence/escalation ও human reply history। [MR-149]
- [ ] Security acceptance: customer/customer, shop/shop, provider/provider isolation এবং role escalation/IDOR। [MR-150]
- [ ] প্রতিটি test report-এ date, environment, branch, commit SHA, deploy ID, steps, expected/actual ও evidence। [MR-151]
- [ ] Failed/incomplete test, known issue ও next action স্পষ্টভাবে লিখতে হবে। [MR-152]
- [ ] Preview source ও branch-এর backup/commit SHA সংরক্ষণ করে তারপর code change। [MR-153]
- [ ] Existing requirement delete নয়; নতুন চাহিদা addendum/revision-এ সংরক্ষণ। [MR-154]
- [ ] Duplicate requirement consolidate করা যাবে, acceptance criteria বাদ নয়। [MR-155]
- [ ] Reported bug, feature request, audit finding ও unverified concern আলাদা classification। [MR-156]
- [ ] প্রতিটি change-এর আগে scope, affected files, DB/API/security impact ও rollback plan। [MR-157]
- [ ] Database/schema change-এর আগে backup ও rollback plan এবং অনুমোদন। [MR-158]
- [ ] Preview test সফল হওয়ার আগে Production change নয়। [MR-159]
- [ ] Main/Production merge বা deploy কেবল পৃথক স্পষ্ট অনুমোদনের পরে। [MR-160]
- [ ] User data delete/reset/overwrite নয়; archive/restore ও backup/recovery strategy। [MR-161]
- [ ] Completion claim-এর আগে GitHub commit, build/test, Render deploy ও runtime evidence যাচাই। [MR-162]
- [ ] একই কাজ একাধিক branch-এ প্রয়োগের আগে divergence/conflict review। [MR-163]
- [ ] README-তে requirement লেখা মানেই implementation complete নয়। [MR-164]
- [ ] প্রতিটি কাজ শেষে changed files, branch/commit, tests, remaining work ও Production safety report। [MR-165]


---

## 11. Implementation Progress Log

এই অংশে Remaining Work backlog অনুযায়ী বাস্তব source পরিবর্তন ও verification evidence নথিভুক্ত হবে। কোনো partial code change-কে পূর্ণ requirement PASS হিসেবে গণ্য করা যাবে না।

### 11.1 2026-12-01 — Map component প্রথম সংশোধন

- **ফাইল:** `src/components/ServiceMapView.tsx`
- **পরিবর্তন:** Map header-এ literal `${providers.length}` প্রদর্শনের bug ঠিক করে React expression ব্যবহার করা হয়েছে; provider list পরিবর্তনে পুরোনো selected ID stale হলে প্রথম উপলব্ধ provider select হয়; invalid/missing GPS coordinates-এর জন্য safe fallback এবং স্পষ্ট UI notice যোগ; provider row-তে valid distance থাকলে দেখানো; selected row-তে `aria-pressed` ও keyboard-visible focus outline যোগ।
- **GitHub commit:** `7a9842eee88ac09fd67861b3cd4e0120d151d3cc`
- **Blob SHA:** `215d24a1ae65403e1899e294cfdbdda0f394544e`
- **Read-back:** PASS — updated file fetch করে result count expression, invalid-coordinate handling, stale-selection handling ও OTP অনুপস্থিতি যাচাই করা হয়েছে।
- **সম্পর্কিত requirement:** MU-004, MU-005, MU-006, MU-008; MR-001–012-এর Map/Location অংশ।
- **বর্তমান অবস্থা:** PARTIAL — এটি map UI-এর নির্ভরযোগ্যতা ও দৃশ্যমান bug সংশোধন; multi-marker interactive map, map marker ↔ list selection sync, full filter synchronization, live browser verification এখনও বাকি।
- **পরীক্ষা:** Build/Lint/Unit/E2E/Live browser — NOT TESTED। এই ধাপে কোনো runtime test চালানো হয়নি।
- **নিরাপত্তা:** শুধু Preview branch source file পরিবর্তিত; Supabase migration, OTP, Production/Main, database, Render configuration বা deployment পরিবর্তন করা হয়নি।


### 11.2 2026-12-01 — Interactive Map, GPS, structured quotation ও booking concurrency implementation

**A. Map ও GPS**

- **ফাইল:** `src/components/ServiceMapView.tsx`
  - OpenStreetMap tile layer ব্যবহার করে একাধিক geocoded Provider-এর Marker দেখানো।
  - Marker ও পাশের Provider List-এর দুই দিকের selection synchronization।
  - Filter পরিবর্তনের পর একই filtered Provider dataset থেকে Marker ও List তৈরি; ফলাফলের সব বৈধ স্থানাঙ্ক map viewport-এ auto-fit।
  - Drag/pan, mouse-wheel zoom, zoom controls, Bangladesh reset, selected Provider focus এবং OpenStreetMap attribution।
  - বৈধ Provider GPS location না থাকলে Marker বাদ দিয়ে List-এ স্পষ্ট notice।
  - GPS পাওয়া গেলে ব্যবহারকারীর অবস্থানের আলাদা blue marker এবং provider bounds-এর সঙ্গে auto-fit।
- **ফাইল:** `src/App.tsx`
  - বিদ্যমান category, search, location, service-mode, verified, available-now ও radius filter-এর একই Provider result array Map/List-এ পাঠানো।
  - GPS coordinate validation, high-accuracy request, timeout, permission denied ও position unavailable-এর পৃথক Bengali status।
  - `userCoords` Map component-এ পাঠানো।
- **Map source status:** PARTIAL — source-level implementation ও GitHub read-back সম্পন্ন; live browser interaction, tile loading, GPS permission এবং real device test এখনও করা হয়নি।

**B. Structured Quotation**

- **ফাইল:** `src/lib/types.ts`
  - `QuotationLineItem`: `id`, `kind`, `label`, `quantity`, `unitPrice`, `amount`।
  - পুরোনো quotation record-এর জন্য `lineItems` optional রাখা হয়েছে; legacy record আগের labour/material/travel fields দিয়ে প্রদর্শিত হবে।
- **ফাইল:** `src/lib/api.ts`
  - Quotation API-তে structured line items ও `expectedVersion` পাঠানোর contract।
- **ফাইল:** `src/components/BookingWorkspace.tsx`
  - অতিরিক্ত line item-এ নাম, পরিমাণ ও একক মূল্য; যোগ/মুছে ফেলা; quantity × unit price-ভিত্তিক total।
  - Quotation detail এবং print/PDF output-এ পৃথক line item, quantity, unit price, line total ও discount।
  - double-submit কমাতে submit pending অবস্থায় button disable।
- **ফাইল:** `server.ts`
  - Server-side line item validation; quantity/price সীমা, shop booking-এ travel charge নিষিদ্ধ, total ও discount validation।
  - Client পাঠানো total বিশ্বাস না করে server নিজে line item থেকে total পুনর্গণনা করে।
  - JSONB `app_state`-এ structured line items সংরক্ষণ; কোনো database schema migration প্রয়োজন হয়নি।
- **Quotation source status:** PARTIAL — source implementation ও compatibility path আছে; build, API integration, persisted round-trip এবং PDF/browser test বাকি।

**C. Booking concurrency ও persistence queue**

- **ফাইল:** `src/lib/types.ts`, `src/lib/api.ts`, `src/components/BookingWorkspace.tsx`, `server.ts`
  - Booking version field; নতুন Booking version 1 থেকে শুরু।
  - Quotation send ও status update-এ client-এর `expectedVersion` যাচাই।
  - stale version হলে HTTP 409 Conflict; পুরোনো client state দিয়ে নতুন পরিবর্তন overwrite করা বন্ধ।
  - সফল mutation-এ version increment।
- **ফাইল:** `src/lib/domain.ts`, `src/lib/domain.test.ts`
  - optimistic version comparison helper এবং legacy version 1, current version, stale version ও missing version-এর unit test cases যোগ।
- **ফাইল:** `src/server/store.ts`
  - PostgreSQL persistence queue-তে একটি transient write rejection-এর পর queue যেন স্থায়ীভাবে blocked না হয়, সেই recovery path যোগ; পরের সফল full-state snapshot আগের ব্যর্থ snapshot-এর পরে persist হতে পারে।
- **Concurrency source status:** PARTIAL — optimistic guard ও queue recovery source-এ যুক্ত; parallel API request, 409 response, PostgreSQL write failure/recovery এবং multi-client test এখনও চালানো হয়নি।

**D. এই ধাপের Source Read-back যাচাই**

- Map, App, BookingWorkspace, types, API, server, store, domain ও domain test — মোট ৯টি ফাইল GitHub থেকে পুনরায় fetch করে implementation markers যাচাই।
- যাচাইকৃত source markers: multi-marker tile map, auto-fit, marker/list sync, GPS marker, shared filtered results, structured quotation payload/display/print, server-side amount validation, booking version guard, persistence queue recovery এবং version test cases।
- **Build:** NOT TESTED
- **Lint / TypeScript:** NOT TESTED
- **Unit tests:** NOT TESTED (নতুন test cases source-এ যোগ হয়েছে; test command চালানো হয়নি)
- **API integration / DB round-trip:** NOT TESTED
- **Live browser / GPS / mobile:** NOT TESTED
- **Parallel booking/quotation concurrency:** NOT TESTED
- **Render deployment:** নতুন code commit-এর পর deployment record এখনও পাওয়া যায়নি; Preview live version update নিশ্চিত নয়।

**E. নিরাপত্তা ও প্রযুক্তি সীমা**

- শুধু `phase-0-1-preview-foundation` branch-এর source file পরিবর্তন।
- বর্তমান OpenStreetMap, Neon/PostgreSQL JSONB persistence ও বিদ্যমান API architecture বজায় রাখা হয়েছে।
- Supabase migration, OTP, নতুন database/provider, Production/Main branch, Production DB, Render configuration বা Production deployment পরিবর্তন করা হয়নি।
- **সর্বশেষ code commit:** `d6864382b33645940bc2258e17fa8deb62e45bb7`
