# Preview Store Location Hierarchy Audit

**পরিবেশ:** SEBA BONDHU (CHARU) Preview/Staging  
**পরীক্ষার তারিখ:** ৩ ডিসেম্বর ২০২৬  
**Preview URL:** https://seba-bondhu-charu-preview.onrender.com/  
**ডেটা উৎস:** `/api/shops/nearby` এবং `/api/locations/hierarchy?include_all=1`  
**পরীক্ষিত Store:** ৫টি সক্রিয়, suspended/rejected বাদ দিয়ে  
**Location catalog:** ৬,৮৫৯টি record

## Executive summary

পাঁচটি Store-এর Division → District → Upazila → Union hierarchy ID বিদ্যমান এবং parent context-এর সঙ্গে সামঞ্জস্যপূর্ণ। কোনো Store-এর selected Division, District, Upazila বা Union ID orphan বা ভুল type-এর নয়। তবে hierarchy ঠিক থাকলেই village coordinate ঠিক আছে—এটি নিশ্চিত হয় না।

দুটি data-quality finding পাওয়া গেছে:

1. **কোলাগাঁও-এর village record `পূর্ব কোলাগাঁও`-এর latitude/longitude `0,0`।** তাই খাজা গরীবিয়া ইলেকট্রিক এন্ড ইলেকট্রনিক্স এবং Md Monjurul Alam-এর address hierarchy সঠিক হলেও map তাদের village point ব্যবহার করতে পারে না; বর্তমানে Union/Upazila fallback coordinate দেখায়।
2. **চৌধুরী ডেকোরেটারের record `exact` হিসেবে চিহ্নিত**, কিন্তু public API-তে GPS capture/provenance field নেই এবং coordinate `22.2415, 91.9845` একই Habilas Dwip area coordinate-এর সঙ্গে মিলে যায়। এটি সত্যিকারের দোকানের GPS কিনা তা Preview UI/API থেকে নিশ্চিত করা যায়নি; provider-কে GPS recapture করতে বলা উচিত।

MAA STORE-এর ক্ষেত্রে আগের broad Patiya coordinate-এর পরিবর্তে এখন selected Habilas Dwip-এর village-level coordinate `22.2415, 91.9845` ব্যবহৃত হচ্ছে। এটি এই audit-এর আগে করা hierarchy-resolution fix-এর ফল।

## Store-by-store findings

| Store | Hierarchy ID status | Address detail | Current map result | Finding |
|---|---|---|---|---|
| **MAA STORE** | Division, District, Upazila, Thana এবং Habilas Dwip Union valid | Hulain, Ward 2, Mansar Tek | `22.2415, 91.9845`, `area` | Hierarchy valid। একই নামে একাধিক Hulain থাকলেও selected Habilas Dwip context অনুসরণ করছে। Ward name আছে, কিন্তু `wardId` নেই—এটি minor completeness issue। Building-level exact GPS নেই। |
| **খাজা গরীবিয়া ইলেকট্রিক এন্ড ইলেকট্রনিক্স** | Division, District, Upazila এবং Kolagaon Union valid | পূর্ব কোলাগাঁও, কাচারী পুকুর পাড় | `22.2952, 91.9797`, `area` | Store hierarchy valid, কিন্তু catalog-এর `পূর্ব কোলাগাঁও` village coordinate `0,0`; তাই map Union/Upazila fallback ব্যবহার করছে। Village coordinate সংশোধন দরকার। |
| **Shafi** | Division, District, Upazila এবং Habilas Dwip Union valid | পাঁচরিয়া বাজার, হাবিলাসদ্বীপ, নুর সাবান ফ্যাক্টরির পাশে | `22.2415, 91.9845`, `area` | Hierarchy valid। `villageName` নেই; market/station text আছে। তাই Union-level approximate point স্বাভাবিক। Exact GPS নেই। |
| **চৌধুরী ডেকোরেটার** | Division, District, Upazila এবং Habilas Dwip Union valid | স্টেশন: মনসারটেক | `22.2415, 91.9845`, `exact` | Hierarchy IDs valid। তবে address-এ village/ward নেই এবং exact point Habilas Dwip area coordinate-এর সঙ্গে অভিন্ন। GPS provenance যাচাই/recapture প্রয়োজন। |
| **Md Monjurul Alam** | Division, District, Upazila এবং Kolagaon Union valid | পূর্ব কলাগাঁও, চর কানাই, কোলাগাঁও | `22.2952, 91.9797`, `area` | Hierarchy valid। Village ID/name নেই এবং Kolagaon village catalog point `0,0`; তাই Union/Upazila fallback। বিস্তারিত village/area নির্বাচন ও catalog coordinate দরকার। |

## Hierarchy validation details

| Check | Result |
|---|---:|
| Active Store records audited | ৫/৫ |
| Valid Division ID | ৫/৫ |
| Valid District ID | ৫/৫ |
| Valid Upazila ID | ৫/৫ |
| Valid Union/Area ID | ৫/৫ |
| Police Station ID present and valid | ১/১ present record |
| Orphan hierarchy IDs | ০ |
| Wrong location type for selected IDs | ০ |
| Stores with exact map precision | ১ |
| Stores with area/approximate precision | ৪ |
| Village/location catalog records with invalid `0,0` coordinates affecting stores | ১ (`পূর্ব কোলাগাঁও`) |
| Stores missing `villageName` | ২ (Shafi, Md Monjurul Alam) |
| Stores with ward name but no ward ID | ১ (MAA STORE) |

## Corrective action recommendation

### জরুরি catalog correction

`পূর্ব কোলাগাঁও` record:

```text
Location ID: loc-e0349c97
Type: village
Parent Union: bd-area-663 (কোলাগাঁও)
Current coordinate: 0,0
```

এটির সঠিক representative coordinate official location source বা local administrator verification করে সংরক্ষণ করতে হবে। Coordinate না পাওয়া পর্যন্ত Store-গুলোকে ভুল exact point দেওয়া যাবে না; বর্তমান area fallback রাখা নিরাপদ।

### Store data cleanup

- MAA STORE-এর `wardName: 2` থাকলে সংশ্লিষ্ট valid `wardId` নির্বাচন/সংরক্ষণ করা উচিত।
- Shafi এবং Md Monjurul Alam-কে village/area dropdown থেকে নির্দিষ্ট location নির্বাচন করানো উচিত, শুধু station/market text নয়।
- চৌধুরী ডেকোরেটারের exact coordinate provider GPS দিয়ে পুনরায় capture ও save করা উচিত। GPS capture না হলে precision `area` করা নিরাপদ।

## সীমাবদ্ধতা

এই audit hierarchy consistency এবং stored representative coordinates যাচাই করেছে। কোনো দোকানের building-level pin বাস্তবে দোকানের দরজার সামনে আছে কিনা তা satellite/map survey বা provider-এর live GPS ছাড়া নিশ্চিত করা যায় না। তাই `exact` label-কে physical truth হিসেবে গ্রহণ করার আগে GPS capture provenance সংরক্ষণ করা উচিত।

এই audit-এ কোনো Production service, Production database, DNS বা secret পরিবর্তন করা হয়নি।
