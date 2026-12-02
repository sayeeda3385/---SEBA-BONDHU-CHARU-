# বাংলাদেশ ঠিকানা ডেটার উৎস ও সীমাবদ্ধতা

SEBA BONDHU Preview-এর ঠিকানা ক্যাটালগে বর্তমানে নিচের উন্মুক্ত ডেটাসেট ব্যবহার করা হচ্ছে:

1. **বাংলাদেশের বিভাগ, জেলা, উপজেলা/থানা, ইউনিয়ন/সিটি-এলাকার তালিকা** — [Frabbi727/bangladesh-complete-geo-data](https://github.com/Frabbi727/bangladesh-complete-geo-data)। CSV-তে ৮ বিভাগ, ৬৪ জেলা, ৫৭৬ উপজেলা/সিটি-থানা এবং ৪,৮৫৫ ইউনিয়ন/এলাকা রেকর্ড আছে। ডেটাসেটটি MIT লাইসেন্সে প্রকাশিত; উৎসে সরকারি পোর্টাল, BBS, সিটি কর্পোরেশন ও কমিউনিটি অবদান উল্লেখ আছে।
2. **পোস্ট অফিস ও পোস্টকোড** — [ifahimreza/bangladesh-geojson](https://github.com/ifahimreza/bangladesh-geojson), `bd-postcodes.json`। ১,৩৪৯টি পোস্ট অফিস/পোস্টকোড রেকর্ড। ডেটাবেসের লাইসেন্স ODbL; ডেটা-উৎসের লাইসেন্স/অ্যাট্রিবিউশন শর্ত বজায় রাখতে হবে।
3. **উপজেলা পর্যায়ের ভৌগোলিক স্থানাঙ্ক** — [open-admin-data/bangladesh-administrative-divisions](https://github.com/open-admin-data/bangladesh-administrative-divisions), `data/all-upazila.json`। ৪৯৫টি উপজেলার স্থানাঙ্ক; CC-BY-4.0 লাইসেন্স। স্থানাঙ্ক না থাকা ইউনিয়ন/গ্রামকে নিকটতম অবস্থান হিসেবে ভুলভাবে দেখানো হয় না।
4. **স্থানীয় অতিরিক্ত ঠিকানা** — ব্যবহারকারীর দেওয়া দক্ষিণ হুলাইন, এয়াকুবদন্ডী, হাবিলাসদ্বীপ, ১ নং ওয়ার্ড, পটিয়া ও চট্টগ্রামের ঠিকানা আলাদা searchable record হিসেবে যুক্ত হয়েছে।

## Coordinate coverage and classification safeguards

- The 495-row `open-admin-data` coordinate file is matched against 576 community catalog rows by English name and district. Unmatched records remain without coordinates; no nearest-point or parent-coordinate substitution is used for administrative rows. Coordinates in this dataset are representative points, not verified addresses or boundaries.
- Coordinate provenance is attached to matched upazila/thana records. Missing records carry an explicit missing status. The catalog does not provide a reliable coordinate source for all 576 entries.
- The upstream [catalog dataset README](https://github.com/Frabbi727/bangladesh-complete-geo-data#-city-corporation-coverage-what-makes-this-dataset-unique) identifies catalog rows 495–576 as its appended city-corporation-thana block. Those rows are represented as `police_station`; this follows the community source's classification and has not been independently crosswalked record-by-record against BBS codes.
- The [Bangladesh GIS Platform](https://gis.gov.bd/) advertises administrative geocode downloads. This change does not import its downloadable table because the row-level data was not available for verification in this review.
- The [DGHS Shared Health Record location registry](https://en.info.shr.dghs.gov.bd/technical-support/location-registry/) documents the Bangladesh Geo Code hierarchy and references BBS codes, but this code change does not import or claim to verify an official row-level crosswalk.

## গুরুত্বপূর্ণ সীমাবদ্ধতা

- এই ডেটাসেটগুলোকে সরকারি কর্তৃপক্ষের পূর্ণাঙ্গ ও চূড়ান্ত রেজিস্টার হিসেবে দাবি করা হচ্ছে না।
- সব গ্রামের নামের নির্ভরযোগ্য জাতীয় তালিকা এই সোর্সে নেই। তাই গ্রামের জন্য searchable তালিকার পাশাপাশি বিস্তারিত ঠিকানায় নিজে লেখার সুবিধা রাখা হয়েছে; পরবর্তী ধাপে বাংলাদেশ GIS Platform/BBS/স্থানীয় সরকার কর্তৃপক্ষের যাচাইকৃত গ্রাম-জিওকোড আমদানি করতে হবে।
- পোস্ট অফিসের সোর্সে অনেক নাম ইংরেজিতে; বাংলা বানান যাচাই ও স্থানীয় নামের alias যোগ করা প্রয়োজন।
- ওয়ার্ড/এলাকার কিছু রেকর্ড কমিউনিটি ডেটাসেটে ইউনিয়ন/এলাকা হিসেবে শ্রেণিবদ্ধ; সেগুলোর প্রশাসনিক ধরন স্থানীয় কর্তৃপক্ষের তথ্য দিয়ে যাচাই করা প্রয়োজন।

ডেটা আপডেটের সময় বিদ্যমান ব্যবহারকারী-নির্ধারিত লোকেশন মুছে ফেলা বা ওভাররাইট করা যাবে না; নতুন রেকর্ড additive merge করতে হবে।
