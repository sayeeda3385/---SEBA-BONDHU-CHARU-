# সেবা বন্ধু (চারু) — Preview পূর্ণাঙ্গ Gap Audit

**Audit তারিখ:** ২০২৬-১২-০৪  
**Repository:** `sayeeda3385/---SEBA-BONDHU-CHARU-`  
**Branch:** `fix/preview-map-category-booking-security-audit-2026-12-01`  
**সর্বশেষ কোড পরিবর্তন (Audit লেখার সময়):** `4f4f4fac68149a57848d4ed10d40df1a7168ebd0`  
**Render Preview:** https://seba-bondhu-charu-preview.onrender.com  
**পরিবেশের সীমা:** Preview branch only; Production ও PRINT CHARU পরিবর্তন করা হয়নি।

## ১. এই অডিটের পরিধি ও পদ্ধতি

GitHub Preview branch-এর React UI, Express API, persistent store, permission middleware, AI management, support page, branch editor, CSS এবং test workflow-এর source-code inspection করা হয়েছে। GitHub Actions-এর Preview quality checks-এ TypeScript check, unit tests ও production build সফল হয়েছে।

এটি source-code audit এবং CI verification; এটি Super Admin হিসেবে বাস্তব অ্যাপে লগইন করে সব বাটন/ডেটা পরিবর্তন করে দেখা বা Android ডিভাইসে হাতে-কলমে visual acceptance test নয়। সে কারণে যেসব বিষয় বাস্তব ব্যবহারকারীর লগইন/ডিভাইস প্রয়োজন করে, সেগুলোকে আলাদা করে Pending রাখা হয়েছে।

## ২. অনুরোধকৃত Admin মডিউল

| মডিউল | কোডে পাওয়া ব্যবস্থা | অডিট ফল |
|---|---|---|
| Module Management | মডিউল enable/disable, Admin role অনুযায়ী module permission; API middleware-এ server-side enforcement; পরিবর্তন Super Admin-only | কোডে বাস্তবায়িত |
| Backup | Super Admin-only server snapshot, JSON export/download, JSON restore, restore-এর আগে automatic safety backup | কোডে বাস্তবায়িত |
| Backup validation | Export format/version, প্রয়োজনীয় collection, unique IDs, user roles, অন্তত একজন Super Admin, location types, provider structure, AI config ও permissions যাচাই | এই কাজের মধ্যে যোগ করা ও unit test করা |
| Restore session safety | পুরোনো backup-এর refresh sessions পুনরুদ্ধার না করে সব session বাতিল; Restore শেষে আবার login করতে হবে | এই কাজের মধ্যে যোগ করা |
| AI Management | API key আছে কি না (Key value কখনো UI-তে প্রকাশ নয়), primary/fallback model, daily usage, budget, AI enable/disable, creator knowledge-base CRUD ও test প্রশ্ন | কোডে বাস্তবায়িত |
| AI configuration security | `aiEnabled` ও `aiDailyBudgetTokens` পরিবর্তন শুধু Super Admin; Admin view-only | এই কাজের মধ্যে server ও UI-তে প্রয়োগ |
| Branch Editor | JSON ছাড়াই form-এ shop branch add/edit, staff names edit, location select, address/hours/coordinates; server-side max 30 branches ও Bangladesh coordinate validation | কোডে বাস্তবায়িত |

### Backup Restore-এর নিরাপত্তা আচরণ

- Restore কেবল Super Admin করতে পারবেন।
- Restore confirmation phrase আবশ্যক।
- Restore-এর আগে বর্তমান Preview state-এর automatic safety backup তৈরি হয়।
- ভুল format, missing collection, duplicate ID, invalid role, Super Admin অনুপস্থিতি, invalid AI budget/permissions ইত্যাদি থাকলে restore প্রত্যাখ্যান হয়।
- Restore-এর পরে পুরোনো login session বাতিল হয়; ব্যবহারকারীদের পুনরায় login করতে হবে।
- Backup-এ password hash ও ব্যক্তিগত তথ্য থাকতে পারে; ফাইলটি গোপন ও নিরাপদ স্থানে রাখতে হবে।

## ৩. যোগাযোগ ও সহায়তা পেজ

কোডে `SupportCenter` পেজ এবং footer navigation link রয়েছে। এতে:
- Creator-এর নাম, পদবি, ঠিকানা ও ফোন প্রদর্শন
- `tel:` direct call link
- `wa.me` WhatsApp chat link
- Creator photo ও app logo display
- সফটওয়্যার পরিচিতি/ব্যবহার নির্দেশিকা
- Customer Care ticket submit, ticket lookup ও reply workflow

**সীমাবদ্ধতা:** Creator photo field ও upload control আছে; কিন্তু প্রকৃত Creator portrait অ্যাকাউন্টে সংরক্ষিত/প্রদর্শিত আছে কি না তা Super Admin login ছাড়া যাচাই করা যায়নি। ছবি না থাকলে placeholder দেখাবে। প্রকৃত ছবি Creator Access থেকে upload করতে হবে।

## ৪. নিরাপত্তা অডিট

| ক্ষেত্র | যাচাইয়ের ফল |
|---|---|
| Admin API | Authentication ও Admin role guard আছে |
| Module permissions | Server-side middleware-এ module enabled ও role permission পরীক্ষা হয় |
| AI settings | Non-Super Admin-এর direct API request-ও 403 পাবে |
| Backup restore | Strict structure validation ও automatic pre-restore backup যোগ হয়েছে |
| Session restore | Backup থেকে পুরোনো session পুনরায় চালু হয় না |
| Login | Mobile + password; OTP নেই; password hash/scrypt ও failed-attempt rate limit source-এ আছে |
| Session cookie | HttpOnly, production Secure, SameSite=Lax cookie source-এ আছে |
| Audit log | Settings, backup, restore ও branch পরিবর্তনের জন্য audit event লেখা হয় |

### নিরাপত্তার অবশিষ্ট ঝুঁকি / আরও কাজ

1. Login failed-attempt limiter process-memory-ভিত্তিক; একাধিক instance বা server restart-এর পর shared durable rate limit নয়। Production-grade shared limiter (যেমন Redis/DB-backed) দরকার হতে পারে।
2. পূর্ববর্তী Preview audit-এ npm dependency audit-এ ৪টি high-severity finding দেখা গিয়েছিল। এই run-এ নতুন `npm audit` remediation করা হয়নি; dependency advisory review এখনও প্রয়োজন।
3. বাস্তব Super Admin session দিয়ে unauthorized-role API test এবং Restore round-trip test করা হয়নি। CI unit test ও source inspection বাস্তব production data দিয়ে পরীক্ষা করার বিকল্প নয়।

## ৫. মোবাইল UI অডিট

Source inspection-এ Admin Dashboard, module cards, Backup/AI forms, Branch Editor ও Support Center-এ responsive grid/flex classes, small-screen spacing এবং wrapping দেখা গেছে। Root/admin content-এ `min-w-0` ও `max-w-full` ব্যবহারও রয়েছে।

**বাস্তব Android viewport visual test এখনও Pending।** এই পরিবেশে authenticated mobile browser session নিয়ন্ত্রণ করে screenshot, horizontal overflow, touch target, keyboard overlap, file picker এবং scroll behavior যাচাই করা হয়নি। তাই “সব মোবাইলে নিখুঁত” বলে দাবি করা হচ্ছে না।

## ৬. GitHub CI ফলাফল

সর্বশেষ সংশ্লিষ্ট Preview quality workflow:
- Run ID: `47252663885`
- Commit: `4f4f4fac68149a57848d4ed10d40df1a7168ebd0`
- Result: `success`
- যাচাই: Bun install, TypeScript check, unit tests, production build

Backup validator-এর unit tests-এ valid export, unknown format, missing collection, duplicate IDs, Super Admin বাদ পড়া এবং invalid AI budget/permission পরীক্ষা করা হয়েছে।

## ৭. চূড়ান্ত Gap তালিকা

| বিষয় | অবস্থা |
|---|---|
| Module Management code + server permissions | সম্পন্ন |
| Backup create/export/restore code | সম্পন্ন |
| Restore file validation + safety snapshot + session revoke | সম্পন্ন |
| AI Management code + Super Admin guard | সম্পন্ন |
| Branch Editor form + server validation | সম্পন্ন |
| Call/WhatsApp/Support ticket page | কোডে সম্পন্ন |
| Creator portrait actual upload/display | বাস্তব অ্যাকাউন্টে যাচাই বাকি |
| GitHub CI TypeScript/tests/build | সফল |
| Render latest deployment | Deploy status দিয়ে আলাদাভাবে নিশ্চিত করতে হবে |
| Super Admin live acceptance test | Pending |
| Android mobile visual acceptance test | Pending |
| Dependency vulnerability remediation | Pending |
| Shared durable login rate limiting | Pending |

## ৮. নিরাপদ পরিবর্তনের ঘোষণা

এই audit ও code changes Preview branch-এ সীমাবদ্ধ। Production branch, PRINT CHARU, এবং Preview database-এর existing customer/provider/booking records-এ কোনো manual restore, destructive migration বা data replacement করা হয়নি। Backup restore endpoint-এ নিরাপত্তা যাচাই যোগ করা হয়েছে, কিন্তু কোনো backup restore চালানো হয়নি।
