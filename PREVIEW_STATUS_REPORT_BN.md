# SEBA BONDHU (CHARU) — Preview Status Report

**তারিখ:** 2026-11-29  
**পরিবেশ:** Render Preview only  
**Branch:** `phase-0-1-preview-foundation`  
**Preview URL:** https://seba-bondhu-charu-preview.onrender.com  
**Production:** অপরিবর্তিত

## সম্পন্ন ও যাচাইকৃত

1. Render Preview deployment `854ee8ae553d4bdd3d7472362068af1be9a5905c` সফলভাবে Live হয়েছে।
2. Render build সফল; Vite frontend এবং Express server bundle তৈরি হয়েছে।
3. Runtime log-এ Neon PostgreSQL state load (revision 27) নিশ্চিত হয়েছে।
4. Existing PostgreSQL state-এ নতুন seed location additive ভাবে যোগ হয়েছে; কোনো existing/admin location overwrite বা delete করা হয়নি।
5. `GET /api/health` — HTTP 200।
6. Category API — HTTP 200।
7. Patiya Upazila বাংলা ও ইংরেজি সার্চ — HTTP 200, সঠিক ফলাফল।
8. Habilas Dwip Union বাংলা ও ইংরেজি সার্চ — HTTP 200, Patiya Upazila parent context সহ সঠিক ফলাফল।
9. Unauthenticated `/api/auth/me`, `/api/admin/overview`, `/api/admin/users`, `/api/bookings` — HTTP 401; server-side authentication guard সক্রিয়।
10. No-OTP mobile/password registration ও login source code-এ রয়েছে; duplicate mobile prevention এবং password hashing রয়েছে।
11. Refresh session restore-এর জন্য HttpOnly, Secure (production), SameSite=Lax cookie এবং app startup restore flow যুক্ত ও Preview-এ deploy হয়েছে।
12. Notice board scroll/modal এবং বড় বাংলা font আগের Preview branch change-এ আছে।
13. Patiya ও Habilas Dwip search-এর unit test যোগ হয়েছে; Preview branch-এর জন্য lint/test/build GitHub Actions workflow যোগ হয়েছে।

## এখনও সম্পূর্ণ যাচাই হয়নি / Go-live blocker

- Login → refresh → reload → logout-এর পূর্ণ browser acceptance test করতে বিদ্যমান ব্যবহারকারীর বৈধ login দরকার। কোনো অজানা/বাস্তব নম্বরে test account তৈরি করা হয়নি।
- Creator setup endpoint জানায় initial Creator ইতিমধ্যে claimed; unauthenticated admin API 401 দেয়। বিদ্যমান Creator account দিয়ে login না করে Admin workflow পরীক্ষা করা যায়নি। কোনো password reset বা role change করা হয়নি।
- Clean Preview database-এ provider list বর্তমানে খালি; বাস্তব provider onboarding/approval পরীক্ষা প্রয়োজন।
- Gemini API key/configuration ও live AI response যাচাই করা হয়নি।
- Render build log-এ 4টি high-severity npm audit vulnerability দেখিয়েছে; dependency audit ও safe remediation বাকি।
- Frontend bundle প্রায় 1.48 MB; code splitting/performance optimization বাকি।
- GitHub Actions workflow যোগ হয়েছে; lint/unit-test result এখনও আলাদাভাবে নিশ্চিত করা হয়নি।
- Booking, quotation, provider/shop admin CRUD, complaint reply, file/image upload, notification, backup/restore ও full role-permission acceptance test বাকি।

## নিরাপত্তা ও সীমা

- Production branch, Production service বা Production database-এ কোনো পরিবর্তন করা হয়নি।
- Preview database-এ কেবল missing built-in location seed additive ভাবে যোগ হয়েছে।
- OTP flow যোগ করা হয়নি।
- কোনো real customer/provider record বা test account তৈরি করা হয়নি।
