
# সেবা বন্ধু চারু | SEBA BONDHU CHARU

**বাংলাদেশের স্থানীয় সেবা, কাজের লোক, মিস্ত্রি, সার্ভিস প্রোভাইডার ও দোকান খুঁজে পাওয়ার ডিজিটাল মার্কেটপ্লেস।**

> Android-first Local Service Marketplace  
> Project Version: 1.0  
> Requirements Version: Master Requirements v1.0  
> Project Status: Planning / Development Preparation

---

## ১. প্রকল্প পরিচিতি (Project Overview)

SEBA BONDHU CHARU একটি আধুনিক Android-first লোকাল সার্ভিস মার্কেটপ্লেস। এর মাধ্যমে বাংলাদেশের যেকোনো এলাকার গ্রাহক সহজে প্রয়োজনীয় কাজের লোক, মিস্ত্রি, সার্ভিস প্রোভাইডার, দোকান, ওয়ার্কশপ এবং সেবা-প্রতিষ্ঠান খুঁজে পাবেন।

গ্রাহক নিজের প্রয়োজন অনুযায়ী সেবা খুঁজতে পারবেন, কর্মী বা দোকানের প্রোফাইল দেখতে পারবেন, যোগাযোগ করতে পারবেন, quotation চাইতে পারবেন এবং বুকিং দিতে পারবেন।

এই সফটওয়্যারটি শুধু একটি সাধারণ ডিরেক্টরি নয়; এটি হবে বাস্তব Backend, Database, API, Customer App এবং Admin Dashboard-সহ পূর্ণাঙ্গ Marketplace System।

### প্রকল্পের মূল লক্ষ্য

- বাংলাদেশের সব এলাকার স্থানীয় সেবা এক প্ল্যাটফর্মে নিয়ে আসা।
- গ্রাহক ও সেবাদাতার মধ্যে সহজ যোগাযোগ তৈরি করা।
- দক্ষ কর্মী ও মিস্ত্রিদের ডিজিটাল পরিচিতি তৈরি করা।
- দোকান ও সার্ভিস প্রতিষ্ঠানের অনলাইন উপস্থিতি তৈরি করা।
- Home Service এবং Shop Service আলাদা করে খোঁজার সুবিধা।
- নিরাপদ Booking, Quotation ও Service Management।
- AI Assistant-এর মাধ্যমে সেবা খোঁজার সুবিধা।

---

## ২. User Roles & Permissions

| User Role | দায়িত্ব |
|---|---|
| Customer | সেবা খোঁজা, বুকিং, quotation, যোগাযোগ ও review |
| Provider | নিজের সেবা ও প্রোফাইল পরিচালনা |
| Worker / Mistri | দক্ষতা, কাজের এলাকা ও কাজের অনুরোধ পরিচালনা |
| Shop Owner | দোকান, শাখা, কর্মী ও সেবা পরিচালনা |
| Admin | ব্যবহারকারী, কর্মী, দোকান, category ও booking পরিচালনা |
| Super Admin | সম্পূর্ণ সিস্টেম নিয়ন্ত্রণ ও Admin permission |

প্রতিটি Role-এর অনুমতি Backend-এ যাচাই করতে হবে। শুধু Frontend-এ বাটন লুকিয়ে নিরাপত্তা নিশ্চিত করা যাবে না।

---

## ৩. Registration & Login System

### Authentication Policy

**এই প্রকল্পে OTP Verification সম্পূর্ণ বাদ।**

কোনো SMS OTP, Email OTP, Mock OTP, OTP Provider বা OTP API তৈরি করা যাবে না।

### Registration Fields

1. Full Name
2. Mobile Number
3. Password
4. Confirm Password
5. User Type
6. Division
7. District
8. Upazila
9. Thana
10. Union / Municipality
11. Village / Area
12. Terms & Conditions Acceptance

### Login

- Mobile Number
- Password

### Security Requirements

- বাংলাদেশি মোবাইল নম্বর standard format-এ সংরক্ষণ।
- 01XXXXXXXXX এবং +8801XXXXXXXXX উভয় format গ্রহণ।
- একই মোবাইল নম্বরে duplicate account নয়।
- Password secure hashing ব্যবহার করে সংরক্ষণ।
- Login rate limiting ও brute-force protection।
- Secure session management।
- নিরাপদ password recovery।
- মোবাইল নম্বর পরিবর্তনে বর্তমান password অথবা Admin approval।
- OTP ছাড়া যাচাই না হওয়া নম্বরকে Unverified হিসেবে দেখাতে হবে।
- Admin চাইলে কর্মী ও দোকানের account তৈরি করে initial credentials দিতে পারবেন।

---

## ৪. Bangladesh Location Management

বাংলাদেশের সম্পূর্ণ Location Hierarchy Database-এ রাখতে হবে।

### Location Types

1. Division
2. District
3. Upazila
4. Police Station / Thana
5. Union
6. Municipality / Pourashava
7. City Corporation
8. Ward
9. Village
10. Local Area / Neighborhood

**গুরুত্বপূর্ণ:** Upazila এবং Police Station / Thana-কে একই Entity হিসেবে বিবেচনা করা যাবে না।

### Location Search Features

- বাংলা নাম দিয়ে সার্চ।
- ইংরেজি নাম দিয়ে সার্চ।
- Alternative Name / Alias।
- Partial Search।
- Typo-tolerant Search।
- Unicode Normalization।
- Bengali Digit Normalization।
- Transliteration Support।
- Parent Location Context।
- Admin Location Management।
- Duplicate Location Detection।

উদাহরণ:

কোতোয়ালি — থানা · চট্টগ্রাম জেলা

ফতেপুর — ইউনিয়ন · হাটহাজারী উপজেলা

### Important API

`GET /api/locations/search?q=...`

GPS বন্ধ থাকলেও Manual Location Search কাজ করতে হবে।

---

## ৫. Worker, Mistri & Provider Management

Admin সরাসরি কাজের লোক, মিস্ত্রি ও সার্ভিস প্রোভাইডারের তথ্য যুক্ত করতে পারবেন।

### Worker Information

- নাম
- মোবাইল নম্বর
- বিকল্প মোবাইল
- ছবি
- পেশা
- Category
- Subcategory
- Skills
- Experience
- Description
- Pricing / Quotation
- Division
- District
- Upazila
- Thana
- Union
- Village / Area
- Map Location
- Service Area
- Availability
- Verification Status

### Worker Types

- Admin Created
- Self Registered
- Shop Linked
- Independent Worker

### Account Status

- Admin Created
- Pending Claim
- Claimed
- Verified
- Suspended

একই মোবাইল নম্বর আগে থাকলে নতুন account তৈরি না করে existing account-এর সঙ্গে profile link করতে হবে।

যাচাই না করা কর্মীকে Verified দেখানো যাবে না।

---

## ৬. Service Location Type

প্রতিটি Worker, Provider, Shop এবং Service Listing-এ সেবার স্থান নির্ধারণের অপশন থাকবে।

### A. Home Service

কর্মী গ্রাহকের বাসা, অফিস অথবা নির্ধারিত স্থানে গিয়ে কাজ করবেন।

প্রয়োজনীয় তথ্য:

- Service Area
- Thana / Upazila
- Union / Local Area
- Travel Radius
- Travel Charge
- Home Visit Availability

### B. Shop / Workplace Service

গ্রাহক দোকান, ওয়ার্কশপ বা নির্দিষ্ট প্রতিষ্ঠানে গিয়ে কাজ করাবেন।

প্রয়োজনীয় তথ্য:

- Shop Name
- Full Address
- Map Location
- Opening Hours
- Appointment Availability

### C. Both

কর্মী উভয় ধরনের সেবা দিতে পারবেন।

- Customer চাইলে দোকানে যাবেন।
- অথবা কর্মী Customer-এর বাসায় যাবেন।
- Home Service Charge আলাদা।
- Shop Service Charge আলাদা হতে পারবে।

### Customer Search Filters

- বাসায় এসে কাজ করবে।
- দোকানে গিয়ে কাজ করাব।
- উভয় ধরনের সার্ভিস।

### Booking Rules

Both নির্বাচিত হলে Booking-এর সময় Customer-কে Home Visit অথবা Shop Visit নির্বাচন করতে হবে।

Home Booking-এর ক্ষেত্রে Customer Address ও Location নিতে হবে।

Shop Booking-এর ক্ষেত্রে Shop / Branch নির্বাচন করতে হবে।

Travel Charge এবং Service Charge আলাদা দেখাতে হবে।

---

## ৭. Dynamic Service Category Builder

Category ও Subcategory Hardcode করা যাবে না।

Admin Dashboard থেকে নতুন Category, Subcategory ও Service তৈরি করা যাবে।

### Category Information

- Bengali Name
- English Name
- Description
- Slug
- Icon
- Image
- Marker Color
- Parent Category
- Sort Order
- Active / Inactive
- Applicable User Roles
- Shop Type
- Provider Eligibility
- Allowed Service Modes
- Booking Configuration
- Custom Fields

### Custom Field Types

- Text
- Number
- Dropdown
- Multiselect
- Checkbox
- Date
- Image
- Document
- Location

প্রতিটি Field Required অথবা Optional করা যাবে।

### Initial Service Categories

1. Construction
2. Electrical
3. Plumbing
4. Carpentry
5. Painting
6. AC & Refrigeration
7. Computer Service
8. Photocopy & Printing
9. Photo Studio
10. Digital Services
11. Mobile & Electronics
12. Cleaning Services
13. Transport
14. Household Services
15. Gardening
16. Beauty Services
17. Tutoring
18. Agriculture
19. Vehicle Mechanic
20. Other Services

Admin নতুন Category তৈরি করলে সেটি প্রয়োজন অনুযায়ী Customer App, Provider Profile, Shop Listing, Booking এবং Search-এ স্বয়ংক্রিয়ভাবে যুক্ত হবে।

সম্পর্কিত Booking বা Review থাকলে Category Hard Delete করা যাবে না; Archive করতে হবে।

---

## ৮. Customer App & Service Discovery

### Home Screen

- Search Bar
- Service Categories
- Popular Services
- **জনপ্রিয় এলাকা (Popular Areas):** ব্যবহারকারীর বর্তমান লোকেশন অনুযায়ী কাছাকাছি জনপ্রিয় এলাকা দেখাতে হবে। লোকেশন অনুমতি পাওয়া গেলে GPS/ডিভাইস লোকেশন ব্যবহার করে নিকটবর্তী এলাকা নির্ধারণ করতে হবে; অনুমতি না থাকলে বা GPS বন্ধ থাকলে ব্যবহারকারীর নির্বাচিত Manual Location অনুযায়ী দেখাতে হবে।
- Nearby Workers
- Nearby Shops
- Featured Providers
- Recent Bookings
- AI Assistant

### Search Filters

- Service Category
- Subcategory
- Division
- District
- Upazila
- Thana
- Union
- Village / Area
- Service Location Type
- Price Range
- Rating
- Verification Status
- Availability
- Distance

### Nearby Radius

- 1 KM
- 3 KM
- 5 KM
- 10 KM
- 20 KM
- 50 KM

### Provider Profile

- Name
- Photo
- Skills
- Experience
- Services
- Home / Shop / Both
- Service Area
- Location
- Availability
- Price / Quotation
- Reviews

শুধু বাস্তব Database Result দেখাতে হবে। Fake Rating বা Fake Availability তৈরি করা যাবে না।

---

## ৯. Google Maps Integration

Google Maps SDK/API ব্যবহার করে:

- Current Location
- Nearby Worker
- Nearby Shop
- Category-wise Markers
- Marker Clustering
- Distance Calculation
- Map/List Toggle
- Service Area
- Directions Link
- Map Area Search

Category অনুযায়ী Marker Icon ও Color নির্ধারণ করা যাবে।

Google Maps API Key Source Code বা Frontend Bundle-এ Hardcode করা যাবে না।

Maps API কাজ না করলেও Manual Search এবং List View সচল থাকবে।

Nearby Spatial Search-এর জন্য PostgreSQL + PostGIS ব্যবহার করা যেতে পারে।

---

## ১০. Provider & Shop Profile Management

### Provider Profile

- Name
- Profile Photo
- Skills
- Experience
- Service Category
- Service Location Type
- Service Area
- Availability
- Pricing Policy
- Verification Status

### Shop Profile

- Shop Name
- Shop Type
- Owner
- Mobile
- Address
- Map Location
- Opening Hours
- Services
- Branches
- Staff
- Photos

Shop Owner নিজের Shop ও অনুমোদিত Staff পরিচালনা করতে পারবেন।

---

## ১১. Booking & Quotation System

### Booking Process

1. Customer Service নির্বাচন করবেন।
2. Worker অথবা Shop নির্বাচন করবেন।
3. Home / Shop Service Mode নির্বাচন করবেন।
4. প্রয়োজনীয় Location প্রদান করবেন।
5. কাজের বিবরণ লিখবেন।
6. প্রয়োজন হলে ছবি যুক্ত করবেন।
7. Booking Request পাঠাবেন।
8. Provider Quotation পাঠাবেন।
9. Customer Quotation গ্রহণ বা প্রত্যাখ্যান করবেন।
10. Booking Confirm হবে।
11. কাজ শুরু ও সম্পন্ন হবে।

### Booking Status

- Draft
- Request Created
- Pending Provider Response
- Quotation Sent
- Accepted
- Confirmed
- In Progress
- Completed
- Cancelled
- Disputed

### Quotation Fields

- Labour Cost
- Materials Cost
- Travel Charge
- Discount
- Total Amount
- Validity
- Terms & Conditions

Customer-এর Acceptance ছাড়া Quotation Final হবে না।

প্রতিটি Status Change-এর History রাখতে হবে।

---

## ১২. Chat, Notification & Customer Care

### Communication

- Customer-Provider Chat
- Booking-linked Conversation
- In-app Notifications
- Booking Reminder
- Quotation Notification
- Status Change Notification

### Customer Care Centre

- Customer Complaint
- Support Ticket
- Ticket Number
- Name
- Mobile Number
- Complaint Details
- Attachment
- Assigned Responder
- Reply History
- Status History

OTP ছাড়াই Complaint গ্রহণ করা যেতে পারে, তবে spam protection, rate limiting ও নিরাপদ ticket access রাখতে হবে।

AI নিশ্চিত না হলে Human Support-এ Escalate করবে।

---

## ১৩. Gemini AI Assistant

Gemini API ব্যবহার করে AI Assistant তৈরি করতে হবে।

### AI Features

- বাংলা ও ইংরেজি বোঝা।
- Mixed Language Support।
- Customer-এর প্রয়োজন বুঝে প্রশ্ন করা।
- Service Category Suggestion।
- Location অনুযায়ী Worker/Shop Search।
- Booking Guidance।
- FAQ Support।
- Customer Care Escalation।

### AI Safety

- বাস্তব Database থেকে তথ্য নিতে হবে।
- Fake Worker তৈরি করা যাবে না।
- Fake Price বা Rating বলা যাবে না।
- Availability বানিয়ে বলা যাবে না।
- Customer-এর অনুমতি ছাড়া Final Booking নয়।
- Payment নিজে সম্পন্ন করবে না।
- অনিশ্চিত হলে Human Support-এ পাঠাবে।
- Gemini API Key Server-side Secret হিসেবে রাখতে হবে।
- Rate Limit, Usage Log ও Budget Control থাকবে।

---

## ১৪. Admin Dashboard

### Dashboard Overview

- Total Users
- Total Providers
- Total Workers
- Total Shops
- Pending Approvals
- Total Bookings
- Completed Bookings
- Cancelled Bookings
- Complaints
- Popular Services
- Location-wise Demand
- AI Usage
- System Health

### Admin Modules

1. User Management
2. Worker Management
3. Provider Management
4. Shop Management
5. Branch Management
6. Category Builder
7. Location Management
8. Booking Management
9. Quotation Management
10. Complaint Management
11. Verification Management
12. Reports & Analytics
13. AI Settings
14. System Settings
15. Audit Logs

সব গুরুত্বপূর্ণ Admin Action Audit Log-এ সংরক্ষণ করতে হবে।

---

## ১৫. Database Architecture

প্রস্তাবিত Database: PostgreSQL + PostGIS।

### Main Tables

- users
- user_sessions
- locations
- categories
- services
- service_custom_fields
- provider_profiles
- provider_skills
- provider_service_areas
- shops
- shop_branches
- shop_services
- bookings
- quotations
- booking_status_history
- conversations
- messages
- reviews
- complaint_tickets
- notifications
- ai_conversations
- ai_messages
- audit_logs
- file_assets

Database-এ Foreign Key, Unique Constraints, Indexes এবং প্রয়োজনীয় Soft Delete / Archive Strategy রাখতে হবে।

Password কখনো Plain Text-এ সংরক্ষণ করা যাবে না।

---

## ১৬. REST API Architecture

### Authentication

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- POST /api/auth/refresh
- GET /api/auth/me

### Location

- GET /api/locations/search
- GET /api/locations/divisions
- GET /api/locations/districts
- GET /api/locations/upazilas
- GET /api/locations/police-stations
- GET /api/locations/unions
- GET /api/locations/hierarchy

### Categories

- GET /api/categories
- GET /api/services
- POST /api/admin/categories
- PUT /api/admin/categories/:id
- POST /api/admin/categories/:id/archive

### Discovery

- GET /api/providers/nearby
- GET /api/shops/nearby
- GET /api/services/search

### Provider & Shop

- GET /api/providers
- POST /api/providers
- PUT /api/providers/:id
- GET /api/shops
- POST /api/shops
- PUT /api/shops/:id

### Booking

- POST /api/bookings
- GET /api/bookings
- GET /api/bookings/:id
- POST /api/bookings/:id/quotation
- POST /api/bookings/:id/status
- POST /api/bookings/:id/cancel

### AI

- POST /api/ai/chat
- POST /api/ai/service-search
- POST /api/ai/suggest-category

### Admin

- /api/admin/users
- /api/admin/workers
- /api/admin/shops
- /api/admin/categories
- /api/admin/locations
- /api/admin/bookings
- /api/admin/reports
- /api/admin/audit-logs

সব Admin API-তে Server-side Authorization বাধ্যতামূলক।

**কোনো OTP API Endpoint তৈরি করা যাবে না।**

---

## ১৭. Technology Stack

| Layer | Technology |
|---|---|
| Android App | React Native + TypeScript |
| Admin Dashboard | React + TypeScript |
| Backend | Node.js + TypeScript |
| API | REST API |
| Database | PostgreSQL + PostGIS |
| AI | Gemini API |
| Map | Google Maps SDK/API |
| Storage | S3-compatible private storage |
| Testing | Unit, Integration, API, E2E |
| Version Control | Git |

একটি নির্ধারিত Stack ব্যবহার করতে হবে। অপ্রয়োজনে Technology পরিবর্তন করা যাবে না।

---

## ১৮. Security & Privacy

- HTTPS বাধ্যতামূলক।
- Secure Password Hashing।
- Role-Based Access Control।
- API Authorization।
- Login Rate Limiting।
- Brute-force Protection।
- Secure Session Management।
- File Upload Validation।
- Private File Storage।
- Audit Logs।
- Database Backup।
- Restore Testing।
- Privacy Policy।
- Data Retention Policy।
- Admin Activity Monitoring।

Production ও Preview Database আলাদা রাখতে হবে।

---

## ১৯. Development Roadmap

| Phase | কাজ |
|---|---|
| Phase 0 | Project Foundation, Repository, Database, API |
| Phase 1 | No-OTP Authentication, Bangladesh Location, Thana/Union Search |
| Phase 2 | Dynamic Category Builder |
| Phase 3 | Worker, Provider, Shop Management |
| Phase 4 | Customer Search, Nearby, Google Maps |
| Phase 5 | Booking, Quotation, Chat, Notifications |
| Phase 6 | Gemini AI Assistant |
| Phase 7 | Admin Dashboard, Reports, Audit |
| Phase 8 | Security, Performance, Backup, Offline Improvements |

### First Development Milestone

প্রথমে বাস্তব Preview Environment-এ নিচের কাজগুলো সম্পন্ন করতে হবে:

1. Project Architecture
2. Database Schema
3. Registration/Login
4. Bangladesh Location Database
5. Thana & Union Search
6. Location Selector
7. Admin Worker Creation
8. Dynamic Category Builder Foundation
9. Home / Shop / Both Service Mode
10. API & Integration Tests

---

## ২০. Testing & Acceptance Criteria

- [ ] OTP-related কোনো UI/API/Mock Flow নেই।
- [ ] Mobile Number + Password Login কাজ করে।
- [ ] Duplicate Mobile Account প্রতিরোধ করা হয়।
- [ ] Password Secure Hash করা হয়।
- [ ] বাংলা ও ইংরেজি Thana Search কাজ করে।
- [ ] Union Search কাজ করে।
- [ ] GPS বন্ধ থাকলেও Manual Search কাজ করে।
- [ ] Home Service কার্যকর।
- [ ] Shop Service কার্যকর।
- [ ] Both Service কার্যকর।
- [ ] Booking-এ Service Mode নির্বাচন কাজ করে।
- [ ] Travel Charge সঠিকভাবে দেখায়।
- [ ] Admin Worker/Shop Create করতে পারেন।
- [ ] Duplicate Worker Profile প্রতিরোধ হয়।
- [ ] Dynamic Category Builder কাজ করে।
- [ ] Nearby Search বাস্তব Database Result দেখায়।
- [ ] Popular Areas ব্যবহারকারীর বর্তমান লোকেশন অনুযায়ী দেখায়; লোকেশন অনুমতি না থাকলে নির্বাচিত Manual Location অনুযায়ী দেখায়।
- [ ] Booking ও Quotation কার্যকর।
- [ ] AI Fake Information দেয় না।
- [ ] Unauthorized API Access Block হয়।
- [ ] Backup ও Restore Test সম্পন্ন হয়।

---

## ২১. Development Rules

1. প্রথমে Preview/Staging Environment-এ কাজ করতে হবে।
2. Production Database স্পষ্ট অনুমতি ছাড়া পরিবর্তন করা যাবে না।
3. File পরিবর্তনের আগে Backup নিতে হবে।
4. Database Migration-এর আগে Rollback Plan থাকতে হবে।
5. বাস্তব পরীক্ষা ছাড়া কোনো Feature Complete বলা যাবে না।
6. প্রতিটি কাজের Change Report দিতে হবে।
7. API Key ও Password Source Code-এ রাখা যাবে না।
8. Admin Permission Backend-এ যাচাই করতে হবে।
9. User Data Privacy বজায় রাখতে হবে।
10. প্রয়োজন ছাড়া Existing Working Feature নষ্ট করা যাবে না।

---

## ২২. Repository Structure

প্রস্তাবিত Project Structure:

```text
seba-bondhu-charu/
├── apps/
│   ├── mobile/
│   └── admin/
├── services/
│   └── api/
├── packages/
│   └── shared/
├── database/
│   ├── migrations/
│   └── seeds/
├── docs/
│   ├── MASTER_REQUIREMENTS_BN.md
│   ├── API_SPECIFICATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY_AND_TESTING.md
│   └── DEPLOYMENT_GUIDE.md
├── tests/
├── README.md
└── CHANGELOG.md
```

এটি প্রস্তাবিত কাঠামো। বাস্তব Repository যাচাই করে প্রয়োজন অনুযায়ী তৈরি করতে হবে।

---

## ২৩. Current Project Scope

বর্তমান Scope-এর মধ্যে:

- Android-first Marketplace Development
- Admin Dashboard
- Backend & Database
- Worker & Shop Management
- Home / Shop / Both Service
- Bangladesh Location System
- Dynamic Category Builder
- Booking & Quotation
- Gemini AI Assistant
- Security & Testing

বর্তমান Scope-এর বাইরে:

- Google Play Store Publishing
- Production Database Migration without approval
- OTP Verification

Google Play Store Publishing পরবর্তী সময়ে আলাদা পরিকল্পনায় করা হবে।

---

## ২৪. Master Development Command

এই README এবং SEBA BONDHU CHARU Master Requirements v1.0 অনুসরণ করে একটি সম্পূর্ণ কার্যকর Android-first Local Service Marketplace তৈরি করো।

প্রথমে Phase 0 এবং Phase 1 Preview Environment-এ বাস্তবায়ন করো।

Authentication হবে Mobile Number + Password; OTP সম্পূর্ণ নিষিদ্ধ।

বাংলাদেশের Division, District, Upazila, Police Station/Thana, Union, Municipality, City Corporation, Ward ও Local Area hierarchy তৈরি করো।

বাংলা, ইংরেজি, Alias, Partial ও Typo-tolerant Thana এবং Union Search নিশ্চিত করো।

Admin যেন Worker, Mistri, Provider ও Shop তৈরি, Deduplicate, Link এবং Verification Status পরিচালনা করতে পারেন।

প্রতিটি প্রযোজ্য Provider, Shop ও Service-এ Home Service, Shop Service অথবা Both নির্বাচন থাকবে।

Dynamic Category Builder, Customer Discovery, Google Maps, Booking, Quotation, Gemini AI, Admin Dashboard, Security, Testing ও Documentation ধাপে ধাপে বাস্তবায়ন করো।

কোনো Mock বা Demo Feature-কে বাস্তবভাবে সম্পন্ন বলে দাবি করবে না।

Preview-first workflow অনুসরণ করবে। Production Database বা Live Service-এ পরিবর্তন করার আগে ব্যবহারকারীর স্পষ্ট অনুমোদন নিতে হবে।

Google Play Store Publishing এই Development Scope-এর বাইরে থাকবে।

---

**Related Document:**
`SEBA_BONDHU_CHARU_Master_Requirements_Development_Plan_BN_v1.0.docx`

**Project Name:** SEBA BONDHU CHARU  
**বাংলা নাম:** সেবা বন্ধু চারু  
**Requirements Version:** 1.0
