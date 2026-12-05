# SEBA BONDHU (চারু) — Preview Release Readiness Report

**রিপোর্টের তারিখ:** ২০২৬-১২-০৫  
**Repository:** `sayeeda3385/---SEBA-BONDHU-CHARU-`  
**Target branch:** `fix/preview-map-category-booking-security-audit-2026-12-01`  
**Preview URL:** https://seba-bondhu-charu-preview.onrender.com

## Executive Summary

সর্বশেষ Preview branch এবং Render state পুনরায় যাচাই করা হয়েছে। Preview service সক্রিয় এবং public URL-এ ব্যবহারযোগ্য। Preview-তে কয়েকটি release-blocking সমস্যা ঠিক করা হয়েছে এবং সর্বশেষ deploy live হয়েছে। তবে এটিকে Production/public live release বলা যাবে না: Render inventory-তে SEBA-এর আলাদা Production service পাওয়া যায়নি, Production database/secrets/DNS/live cutover নির্ধারিত বা যাচাই করা হয়নি। তাই Production release করা হয়নি।

## Verified এবং Fixed

- সর্বশেষ live Preview commit: `c1f81b4bdfeb7df882b3d90bd945ddc3ad3ec27f`।
- Render deploy: `dep-dc9s91c9v7es73f4es6g`, status `live`।
- `npm run lint`: সফল।
- `npm test -- --run`: **২৯/২৯ pass**। এর মধ্যে location hierarchy, GPS/address fallback, booking/quotation rules, review moderation, backup validation, AI context/fallback এবং crawler endpoint test রয়েছে।
- `npm run build`: সফল। Vite chunk-size/config-loader warning আছে, কিন্তু build ব্যর্থ হয়নি।
- `git diff --check`: সফল।
- `/api/health`: HTTP 200 এবং `{"ok":true,"persistence":{"backend":"neon","revision":1092,"healthy":true}}`।
- `/api/categories`, `/api/services`: HTTP 200 এবং বাস্তব database-backed result।
- `/api/locations/search?q=পটিয়া` সঠিক URL encoding-এ HTTP 200; Patiya result পাওয়া গেছে। আগের HTTP 400টি deployed route bug নয়—ভুল/অসঠিক URL encoding-এর ফল ছিল।
- `/robots.txt`: এখন `text/plain`; SPA `index.html` আর ফেরত দেয় না। `/api/` disallow এবং Preview sitemap URL আছে।
- `/sitemap.xml`: এখন valid `application/xml`; Preview origin-এর root URL আছে।
- Security response headers সক্রিয়: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` সরানো হয়েছে।
- JSON body limit 25MB থেকে 5MB করা হয়েছে; বর্তমান profile image limit-এর সঙ্গে সামঞ্জস্যপূর্ণ।
- Login, creator setup, password-reset request, complaint creation এবং AI chat endpoint-এ process-level abuse throttling যোগ করা হয়েছে।
- Production-এ `ADMIN_SETUP_CODE` না থাকলে creator setup fail-closed করা হয়েছে; Production-এ অনিরাপদ open initial-admin claim থাকবে না।
- Private Notes-এর latest Preview TypeScript blocker ঠিক করা হয়েছে: `seedKey` optional type এবং missing audit `entityId` যোগ করা হয়েছে।
- Preview branch-এ কোনো Production service, Production database, DNS বা Production secret পরিবর্তন করা হয়নি।

## Render ও Database State

Render inventory-তে SEBA-এর জন্য একটি service পাওয়া গেছে:

- `seba-bondhu-charu-preview`
- Service ID: `srv-dc5q46mi0phs73en1sj0`
- Branch: `fix/preview-map-category-booking-security-audit-2026-12-01`
- Auto deploy: enabled
- Region: Singapore
- Plan: Free
- URL: `https://seba-bondhu-charu-preview.onrender.com`

এই workspace-এ SEBA নামে পৃথক Production service পাওয়া যায়নি। Render Postgres inventory-তে যে database দেখা গেছে সেটি `print-charu-preview-db`; সেটি SEBA-এর Production database নয় এবং ইচ্ছাকৃতভাবে পরিবর্তন করা হয়নি। SEBA application code Neon `DATABASE_URL`/`NEON_DATABASE_URL`-এর server-side secret ব্যবহার করে; Render inspection-এ সেই Neon credential/value প্রকাশ বা পরিবর্তন করা হয়নি। ফলে Preview Neon persistence বর্তমানে application startup ও source configuration-এ প্রত্যাশিত হলেও database round-trip, independent backup copy এবং restore drill-এর সম্পূর্ণ evidence এই audit-এ প্রতিষ্ঠিত নয়।

## এখনো Release Blocker / অসম্পূর্ণতা

README-এর master requirements অনুযায়ী নিচের বিষয়গুলো Production release-এর আগে প্রমাণসহ সম্পন্ন করতে হবে:

1. **আলাদা Production target নেই:** Production Render service, Production Neon project/branch, domain/DNS, environment separation এবং production secret inventory নির্ধারিত নয়।
2. **Backup completeness অপ্রমাণিত:** Database backup endpoint/source snapshot code আছে, কিন্তু আলাদা encrypted storage copy এবং পৃথক temporary target-এ restore drill-এর evidence নেই।
3. **Persistence restart evidence অসম্পূর্ণ:** Registration, login, profile, provider, booking, quotation, contact এবং audit data তৈরি করে Render restart/redeploy-এর পর read-back-এর পূর্ণ evidence সংরক্ষিত নেই।
4. **Quotation master requirements পুরোপুরি পূরণ প্রমাণিত নয়:** server-generated private PDF, independent quotation entities/revisions/delivery status এবং full request-to-accept workflow-এর পূর্ণ E2E evidence নেই; বর্তমান কিছু flow booking quotation/browser print-এর উপর নির্ভরশীল।
5. **Image/storage requirements অসম্পূর্ণ:** Private/object storage, MIME/content validation, thumbnail, signed URL, media ownership/audit এবং profile/shop gallery-এর সম্পূর্ণ workflow প্রমাণিত নয়।
6. **Central Contact Directory অসম্পূর্ণ/অপ্রমাণিত:** Creator/Admin-managed multi-entry contact page, reorder, archive এবং audit workflow-এর পূর্ণ Preview E2E evidence নেই।
7. **Device-level QA অসম্পূর্ণ:** Android-এর বাস্তব File Manager/Camera, map zoom/pan/fullscreen/marker-list sync এবং সকল page/modal/form-এর end-to-end smoke test সম্পন্ন নয়।
8. **Rate limiting durability:** বর্তমানে process-memory throttling আছে; বহু instance/restart জুড়ে shared durable limiter নয়। Production scale-এর আগে Redis/DB-backed policy বা Render architecture অনুযায়ী সীমা নির্ধারণ করা দরকার।
9. **SEO scope সীমিত:** robots/sitemap ঠিক করা হয়েছে, কিন্তু SPA initial HTML এখনো content-bearing SSR/prerender নয়; public profile/detail route indexing চাইলে আলাদা SSR/prerender পরিকল্পনা দরকার।
10. **Build warnings:** Vite `__dirname` native config warning এবং বড় client bundle warning আছে। এগুলো বর্তমান build blocker নয়, কিন্তু performance hardening হিসেবে পরবর্তী কাজ।

## Public বনাম Production অবস্থান

Preview URL ইতিমধ্যে ইন্টারনেট-উন্মুক্ত staging/Preview হিসেবে ব্যবহারযোগ্য এবং live verification পাস করেছে। কিন্তু Preview-কে Production/public release হিসেবে ঘোষণা করা নিরাপদ নয়, কারণ Production database, secrets, backup/restore, domain এবং cutover plan এখনো নিশ্চিত নয়। কোনো customer data বা real public operation Production target-এ নেওয়া হয়নি।

## এই audit pass-এ code-level fixes

- Quotation line item এখন server-side-এ description, quantity, unit, unit price এবং calculated line total হিসেবে validate হয়; negative/অসীম/অতিরিক্ত বড় অর্থমূল্য এবং মোটের চেয়ে বেশি discount প্রত্যাখ্যাত হয়।
- Provider একই booking-এ সংশোধিত quotation পাঠালে আগের quotation `superseded` হয়ে `quotationHistory`-তে সংরক্ষিত থাকে এবং status history-তে revision evidence লেখা হয়। Customer/provider authorization আগের মতো server-side-এ বজায় আছে।
- Browser print quotation-এ structured item quantity/unit/unit price/line total দেখানো হয়। এটি এখনও server-generated private PDF নয়—তাই সেই blocker ইচ্ছাকৃতভাবে unresolved হিসেবে রাখা হয়েছে।
- Neon persistence queue transient failure-এর পর permanently rejected না থেকে পরের write-এ retry করতে পারে; `/api/health` backend, revision ও persistence health জানায়।
- এই pass-এর local quality gates: `npm run lint`, `npm test -- --run` (**১৫/১৫**), `npm run build`, `git diff --check` সফল।

## অনুমতি-নির্ভর পরবর্তী ধাপ

Production release করতে হলে আগে ব্যবহারকারীর পৃথক স্পষ্ট অনুমতি প্রয়োজন। অনুমতি চাওয়ার সময় exact payload হবে:

- কোন Render Production service তৈরি/ব্যবহার হবে;
- কোন আলাদা Neon Production project/branch/database ব্যবহার হবে;
- Production `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_SETUP_CODE`, `GEMINI_API_KEY` কীভাবে secret হিসেবে সেট হবে;
- pre-release database backup ও restore drill কোথায় হবে;
- কোন custom domain/DNS record পরিবর্তন হবে;
- final smoke test শেষে কোন সময়ে live cutover হবে;
- rollback target ও rollback procedure কী হবে।

এই অনুমতি না পাওয়া পর্যন্ত কেবল Preview audit, fixes, tests এবং release planning করা যাবে; Production deploy, Production database migration, secret change, DNS change বা live cutover করা হবে না।
