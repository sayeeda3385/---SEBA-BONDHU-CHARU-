# SEBA BONDHU CHARU — Preview Branch Audit (প্রাথমিক)

**পরীক্ষার ব্রাঞ্চ:** `phase-0-1-preview-foundation`  
**পরীক্ষার তারিখ:** 2026-11-29  
**পরীক্ষার ধরন:** GitHub source-code read-only inspection  
**Production:** কোনো পরিবর্তন করা হয়নি।

## যাচাইকৃত বিষয়

1. `package.json`-এ React/Vite/TypeScript অ্যাপ, Express সার্ভার, build, lint ও test scripts আছে।
2. `server.ts`-এ `/api/auth/register` এবং `/api/auth/login` routes আছে। কোডে স্পষ্টভাবে `AUTH ROUTES (STRICTLY NO OTP)` লেখা।
3. Registration-এ বাংলাদেশি মোবাইল নম্বর normalize করা হয় এবং একই normalized নম্বরে duplicate account হলে HTTP 409 দেওয়া হয়।
4. Registration password কমপক্ষে ৬ অক্ষর, confirmation match, এবং `hashPassword` দিয়ে scrypt hash করে।
5. নতুন user record-এ `phoneVerificationStatus: 'unverified'` সেট করা হয়।
6. Login-এ password verify এবং per-phone failed-attempt rate limiting আছে।
7. `src/server/store.ts`-এ persistence JSON file-এ হয়; PostgreSQL client/connection এই ফাইলে নেই।
8. `render.yaml`-এ একটি free Node web service আছে; PostgreSQL database বা persistent disk resource সংজ্ঞায়িত নেই।
9. `firestore.rules`-এর `isSignedIn()` helper `request.auth.token.email_verified == true` চায়। তবে অ্যাপের প্রধান server authentication bearer token ও JSON store ব্যবহার করে; Firestore rules বাস্তবে সক্রিয়ভাবে ব্যবহৃত হচ্ছে কি না তা এখনো যাচাই হয়নি।

## ঝুঁকি ও পরবর্তী যাচাই

- **উচ্চ — স্থায়ী ডেটা সংরক্ষণ:** JSON store Render-এর ephemeral filesystem-এ থাকলে redeploy/restart-এ ডেটা হারাতে পারে। Render-এ বাস্তব runtime configuration ও storage mount পরীক্ষা করতে হবে।
- **উচ্চ — PostgreSQL অনুপস্থিত:** প্রয়োজনীয় relational database migration/connection layer এখনো এই প্রাথমিক পরিদর্শনে পাওয়া যায়নি। PostgreSQL-এ স্থানান্তরের আগে schema, transaction, migration ও backup পরিকল্পনা দরকার।
- **মাঝারি — Firestore rules mismatch:** Firestore rules-এ email verification বাধ্যতামূলক; Firestore ব্যবহার নিশ্চিত না করে rules পরিবর্তন করা উচিত নয়।
- **মাঝারি — Rate limit durability:** login-attempt Map process memory-তে থাকে; server restart হলে counter reset হয় এবং একাধিক instance-এ shared protection থাকে না।
- **পরবর্তী পরীক্ষা:** `bun install`/dependency install, build, lint, unit tests এবং auth/API integration tests চালিয়ে ফলাফল নথিভুক্ত করতে হবে। এই audit-এ runtime tests চালানো হয়নি।

## নিরাপত্তা সীমা

এই রিপোর্ট তৈরির সময় কেবল Preview branch-এ নতুন audit document যোগ করা হচ্ছে। কোনো application source file, Production branch, Render service বা database পরিবর্তন করা হয়নি।
