# SEBA BONDHU CHARU — Modern Upgrade Addendum v1.0

- **তারিখ:** 2026-12-01
- **Target:** `phase-0-1-preview-foundation` (Preview documentation only)
- **Parent Master:** Root `README.md`, Canonical Consolidated Master README — 2026-12-01
- **নীতি:** বিদ্যমান Technology Stack ও Database যেখানে আছে সেখানেই থাকবে। Supabase-এ Migration/স্থানান্তর এই Addendum-এর অংশ নয় এবং অনুমোদিত নয়।

## 1. উদ্দেশ্য ও Scope

এই Addendum নতুন Modern Upgrade পরিকল্পনাকে বিদ্যমান Master Demand-এর সঙ্গে সামঞ্জস্য করে। Parent Master-এর কোনো Requirement বাতিল, প্রতিস্থাপন বা দুর্বল করা হচ্ছে না। আগে থেকেই থাকা Requirement পুনরাবৃত্তি না করে এখানে কেবল নতুন বা আরও নির্দিষ্ট Acceptance Requirement যোগ করা হয়েছে।

এটি Documentation/Requirements Update; Application Feature Implementation, Build, Test বা Deployment সম্পন্ন হওয়ার প্রমাণ নয়।

## 2. প্রযুক্তিগত ধারাবাহিকতা — বাধ্যতামূলক সিদ্ধান্ত

1. বর্তমান Repository, Backend, Database, Authentication, Storage, API, Map এবং AI Provider আগে যাচাই করে যেটি বাস্তবে ব্যবহৃত হচ্ছে সেটিই বজায় রাখতে হবে।
2. Supabase Auth, Supabase PostgreSQL, Supabase Storage বা Supabase-এ Data Migration শুরু/পরিকল্পনা/প্রয়োগ করা যাবে না—ব্যবহারকারীর পরবর্তী পৃথক স্পষ্ট অনুমোদন ছাড়া।
3. বিদ্যমান Master-এর Neon PostgreSQL + PostGIS, S3-compatible private storage, REST API, Gemini AI, Google Maps এবং Render Preview-সংক্রান্ত শর্ত Parent Master অনুযায়ী বহাল থাকবে, যতটুকু বর্তমান প্রকল্পে বাস্তবায়িত/নির্বাচিত।
4. এই Addendum-এর কারণে Database provider, Auth provider, Storage provider, Hosting, Repository, Render Service/Project বা Environment Secret পরিবর্তন করা যাবে না।
5. বিদ্যমান Authentication Policy বহাল: Mobile Number + Password; OTP, Mock OTP, SMS OTP, Email OTP, OTP Provider/API সম্পূর্ণ নিষিদ্ধ। Duplicate Mobile Prevention এবং Unverified Phone policy বজায় থাকবে।
6. Technology/Architecture পরিবর্তনের প্রয়োজন দেখা দিলে আগে read-only technical assessment, compatibility analysis, backup/rollback plan ও লিখিত প্রস্তাব দিতে হবে; অনুমোদন না পাওয়া পর্যন্ত বর্তমান ব্যবস্থা অপরিবর্তিত থাকবে।

## 3. নতুন ও সম্প্রসারিত Requirements

### A. Modern Homepage & User Experience

| ID | Requirement | Priority |
|---|---|---|
| MU-001 | Homepage-এ আলাদা Emergency Services section থাকবে; কেবল Admin-অনুমোদিত Emergency Category/Provider দেখাবে। | P1 |
| MU-002 | Mobile-first responsive layout-এ search, location, category, nearby provider/shop, popular service ও AI assistant-এর সুস্পষ্ট hierarchy থাকবে। | P1 |
| MU-003 | Category icon/image, label, order, visibility ও featured status Dynamic Category/Admin configuration থেকে নিয়ন্ত্রিত হবে; hardcoded duplicate category list নয়। | P1 |
| MU-004 | Homepage-এ Loading, Empty, Error, GPS-denied এবং Offline/Unavailable state-এর ব্যবহারযোগ্য fallback থাকবে। | P1 |

### B. Location, Search & Discovery

| ID | Requirement | Priority |
|---|---|---|
| MU-005 | Search result-এ Distance Sorting থাকবে; GPS পাওয়া গেলে current coordinates, অন্যথায় নির্বাচিত Manual Location-এর coordinates/reference ব্যবহার হবে। | P1 |
| MU-006 | Distance sort/filter-এর ক্ষেত্রে missing/invalid coordinates-কে নিকটবর্তী বলে দেখানো যাবে না; location unavailable হলে স্পষ্ট fallback দেখাতে হবে। | P1 |
| MU-007 | Map/List view একই active filter, category, location ও result set ব্যবহার করবে; map marker নির্বাচন করলে সংশ্লিষ্ট list/profile item শনাক্ত হবে এবং উল্টোটিও সমন্বিত হবে। | P1 |
| MU-008 | GPS permission prompt-এর আগে কারণ ব্যাখ্যা, Deny/Unavailable অবস্থায় Manual Location এবং Map API ব্যর্থ হলে List View সচল রাখতে হবে। | P1 |

### C. Provider Profile, Portfolio & Availability

| ID | Requirement | Priority |
|---|---|---|
| MU-009 | Provider-এর Weekly Working Schedule: weekday, start/end time, break, holiday/leave ও exceptional date নির্ধারণের ব্যবস্থা থাকবে। | P1 |
| MU-010 | Provider Availability status (Available/Busy/Unavailable) কেবল বাস্তব schedule ও provider/admin action অনুযায়ী দেখাতে হবে; অনুমানভিত্তিক Live Availability নয়। | P1 |
| MU-011 | Portfolio item-এ কাজের শিরোনাম, বিবরণ, category/service, সম্পন্নের তারিখ (ঐচ্ছিক), ছবি এবং publication/moderation status থাকবে। | P2 |
| MU-012 | Before/After ছবি থাকলে আলাদা label ও একই Portfolio item-এর সঙ্গে সংযুক্ত থাকবে; অনুমতি ছাড়া Customer-এর ব্যক্তিগত ছবি Portfolio-তে প্রকাশ করা যাবে না। | P2 |
| MU-013 | Verification badge কেবল অনুমোদিত verification record ও বর্তমান active status থেকে দেখাতে হবে; Suspended/Rejected/Expired হলে badge প্রত্যাহার হবে। | P1 |

### D. Booking Calendar, Time Slot & Completion

| ID | Requirement | Priority |
|---|---|---|
| MU-014 | Customer Provider/Shop-এর উপলব্ধ তারিখ Calendar UI-তে দেখতে ও তারিখ নির্বাচন করতে পারবেন। | P1 |
| MU-015 | Time Slot Provider-এর schedule, existing confirmed booking, break, leave ও service duration অনুযায়ী তৈরি হবে। | P1 |
| MU-016 | একই Provider/Resource-এর overlapping confirmed booking Database/API স্তরে প্রতিরোধ করতে হবে; শুধু UI validation যথেষ্ট নয়। | P0 |
| MU-017 | Slot selection/booking confirmation transaction-safe হবে; simultaneous request এলে একটি বৈধ booking-ই slot পাবে এবং অন্য Customer স্পষ্ট conflict response পাবেন। | P0 |
| MU-018 | Reschedule Request-এ প্রস্তাবিত নতুন date/time, requester, reason, status ও timestamps থাকবে; অপর পক্ষের অনুমোদন ছাড়া Confirmed slot নীরবে পরিবর্তন করা যাবে না। | P1 |
| MU-019 | Completion-এর পরে Provider কাজ সম্পন্নের প্রস্তাব দেবেন এবং Customer Confirm/Dispute করতে পারবেন; timeout/exception policy Admin-configurable হবে। | P1 |
| MU-020 | Emergency booking standard booking queue-কে অতিক্রম করতে পারবে না; আলাদা priority flag, audit trail ও provider acceptance প্রয়োজন হবে। | P2 |

### E. Customer Features, Favorites & Reviews

| ID | Requirement | Priority |
|---|---|---|
| MU-021 | Customer Provider ও Shop Favorite করতে, তালিকা দেখতে এবং Favorite থেকে Remove করতে পারবেন। | P1 |
| MU-022 | Favorite কেবল সংশ্লিষ্ট Customer-এর private data; অন্য Customer/Provider তা দেখতে পারবেন না। | P1 |
| MU-023 | Customer Dashboard-এ Upcoming, Pending, Completed, Cancelled/Disputed booking এবং Favorite-এর পৃথক summary/list থাকবে। | P1 |
| MU-024 | Provider Dashboard-এ incoming requests, accepted/upcoming bookings, schedule, profile completion ও Portfolio management-এর পৃথক view থাকবে। | P1 |
| MU-025 | Review কেবল eligible completed booking-এর Customer দিতে পারবেন; duplicate review prevention, report/moderation state এবং Provider reply (যদি চালু হয়) audit করতে হবে। | P1 |

### F. Emergency Service

| ID | Requirement | Priority |
|---|---|---|
| MU-026 | Admin Dynamic Category/Service থেকে Emergency flag ও visibility নিয়ন্ত্রণ করতে পারবেন; Emergency listing-এর জন্য অনুমোদিত Provider/Shop প্রয়োজন। | P1 |
| MU-027 | Emergency result-এ service type, area, contact action, verification status ও actual availability দেখাতে হবে; unavailable Provider-কে available দেখানো যাবে না। | P1 |
| MU-028 | Emergency Call/Contact বাটন কেবল অনুমোদিত ও দৃশ্যমান contact information ব্যবহার করবে; click event-কে completed call হিসেবে গণ্য করা যাবে না। | P1 |

### G. AI Voice & Assistance

| ID | Requirement | Priority |
|---|---|---|
| MU-029 | AI Assistant-এর Voice Input optional feature হিসেবে বিবেচিত হবে; browser/device support, microphone permission ও user consent ছাড়া microphone access করা যাবে না। | P2 |
| MU-030 | Voice Input unavailable/denied হলে text chat সম্পূর্ণ সচল থাকবে; speech transcription ভুল হলে Customer-কে text সংশোধনের সুযোগ দিতে হবে। | P2 |
| MU-031 | AI Voice বা Text—কোনোটিই Customer confirmation ছাড়া booking, cancellation, payment বা অন্য consequential action সম্পন্ন করতে পারবে না। | P1 |

### H. Admin Governance & System Monitoring

| ID | Requirement | Priority |
|---|---|---|
| MU-032 | Admin Emergency Category/Provider eligibility, homepage visibility, priority এবং emergency notice নিয়ন্ত্রণ করতে পারবেন। | P1 |
| MU-033 | Review Moderation-এ Pending/Visible/Hidden/Reported/Actioned status, moderator, reason ও timestamp সংরক্ষণ করতে হবে। | P1 |
| MU-034 | Provider schedule, Portfolio, Favorite abuse report, Emergency listing এবং Booking conflict-এর জন্য প্রয়োজনীয় Admin filters/report থাকবে। | P2 |
| MU-035 | System Health view-এ Realtime/notification channel, map provider, database, storage ও API-এর বাস্তব health/error state দেখাতে হবে; শুধু static green indicator নয়। | P1 |

### I. PWA, Realtime & Reliability

| ID | Requirement | Priority |
|---|---|---|
| MU-036 | PWA installability, manifest, icons, service worker ও update prompt বাস্তব supported browser/device-এ পরীক্ষা করতে হবে। | P2 |
| MU-037 | Offline অবস্থায় cached public content থাকলে তা stale/offline হিসেবে চিহ্নিত করতে হবে; Booking, Verification, Payment বা অন্য server mutation offline-এ সফল বলে দেখানো যাবে না। | P1 |
| MU-038 | Realtime update না এলে polling/manual refresh fallback থাকবে; duplicate notification/event এবং stale status প্রতিরোধ করতে হবে। | P1 |
| MU-039 | Notification delivery status (queued/sent/failed/read যেখানে প্রযোজ্য) সংরক্ষণ করতে হবে; external channel integration না থাকলে delivery দাবি করা যাবে না। | P1 |

## 4. Data/API Impact — Implementation-এর আগে যাচাই

নিচের data structure/API প্রস্তাবিত logical need; এগুলো বর্তমান schema-তে ইতিমধ্যে থাকলে duplicate table/endpoint তৈরি করা যাবে না। আগে schema ও API inventory করতে হবে।

- Provider schedule/exceptional availability এবং service duration.
- Booking slot/reschedule request, slot conflict protection এবং completion confirmation.
- Customer favorites.
- Portfolio item/media/moderation.
- Review moderation/reply.
- Emergency flag/priority এবং emergency activity.
- Voice input consent/transcription metadata (শুধু প্রয়োজন হলে; raw audio default-এ সংরক্ষণ নয়).
- PWA/realtime/notification health ও delivery evidence.

প্রতিটি পরিবর্তনের আগে existing table, column, endpoint ও component mapping; migration impact; backward compatibility; authorization/RLS-equivalent server policy; backup ও rollback plan লিখতে হবে। Existing DB engine ও provider অপরিবর্তিত থাকবে।

## 5. Acceptance Test Checklist

প্রতিটি Test-এর ফলাফল কেবল PASS / FAIL / PARTIAL / NOT TESTED হবে।

- [ ] MU-001–004: Homepage mobile, emergency section, dynamic categories ও failure states.
- [ ] MU-005–008: Distance sorting, GPS denial, manual location, map/list synchronization ও map fallback.
- [ ] MU-009–013: Weekly schedule, leave, availability accuracy, Portfolio privacy ও verification status.
- [ ] MU-014–020: Calendar, slot calculation, concurrent booking conflict, reschedule approval, completion confirmation ও emergency priority.
- [ ] MU-021–025: Favorite isolation, Customer/Provider Dashboard, eligible review, duplicate prevention ও moderation.
- [ ] MU-026–028: Emergency eligibility, real availability, contact number ও call event semantics.
- [ ] MU-029–031: Microphone consent, voice/text fallback, transcription correction এবং no-auto-booking.
- [ ] MU-032–035: Admin controls, review moderation audit ও real system-health signals.
- [ ] MU-036–039: PWA install/update, offline-safe behaviour, realtime fallback ও notification delivery status.
- [ ] Existing No-OTP Authentication, existing database persistence, booking/quotation, file privacy, security and backup acceptance tests remain passing.
- [ ] Database provider, Authentication provider, Storage provider, Render service, Main branch ও Production অপরিবর্তিত আছে।

## 6. Priority & Delivery Order

| Priority | Scope |
|---|---|
| P0 | MU-016, MU-017 — Booking slot integrity and concurrency |
| P1 | Homepage, location/search, provider schedule, calendar, booking, favorites, emergency, review moderation, dashboard, reliability |
| P2 | Portfolio enhancements, emergency analytics, voice input, advanced PWA and monitoring |

Suggested delivery sequence:
1. Read-only source/schema audit and backup.
2. Homepage/search/location improvements.
3. Provider schedule and availability.
4. Calendar/time slot and transaction-safe booking.
5. Favorites, dashboard, completion confirmation and reviews.
6. Emergency service and Admin controls.
7. Voice input, PWA/realtime refinements.
8. Full Preview regression, security, persistence and restart tests.

## 7. Change Control & Environment Safety

- Implementation only on approved Preview branch/environment after source audit and change plan.
- Before each code/schema change: backup, affected files, DB/API/security impact and rollback plan.
- No Production DB, Production deploy, Main merge, Render service rename, credential rotation or provider migration.
- No Supabase setup, connection string, migration, data copy or auth conversion under this Addendum.
- Do not remove existing Master Requirements or existing working features.
- Documentation completion is not implementation completion. Feature status requires code, build/test and Preview evidence.
- Report each requirement ID with branch, commit, environment, test result and evidence.

## 8. Parent Master Relationship

এই Addendum Parent README-এর Requirements 1–29-এর পরিপূরক। Conflict হলে নিরাপত্তা ও Preview-first-এর কঠোর নিয়ম বহাল থাকবে; প্রযুক্তি পরিবর্তনের ক্ষেত্রে বর্তমান ব্যবহারকারী নির্দেশ—“Supabase-এ স্থানান্তর করতে হবে না, যা যেখানে আছে সেখান থেকেই চলবে”—এই Addendum-এর বাধ্যতামূলক সিদ্ধান্ত হিসেবে গণ্য হবে।

**এই Addendum-এর মাধ্যমে কোনো Supabase Migration অনুমোদিত নয়।**
