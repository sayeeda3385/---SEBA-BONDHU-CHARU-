
# সেবা বন্ধু চারু | SEBA BONDHU CHARU

**বাংলাদেশের স্থানীয় সেবা, কাজের লোক, মিস্ত্রি, সার্ভিস প্রোভাইডার ও দোকান খুঁজে পাওয়ার ডিজিটাল মার্কেটপ্লেস।**

> Android-first Local Service Marketplace  
> Project Version: 1.0  
> Requirements Version: Master Requirements v1.0  
> Project Status: Preview deployed; ongoing quality assurance and maintenance. Production release is not approved.

---

**Developer guide:** [Architecture & Operations](docs/ARCHITECTURE.md) — canonical Preview branch, Render/Neon data flow, location rules, authentication safeguards and verification workflow.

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


---

## ২৫. Marketplace Profile, Direct Call, Quotation & Contact Management (নতুন বাধ্যতামূলক Requirements)

### ২৫.১ Service Discovery ও Profile Access
- Customer নিজের প্রয়োজন অনুযায়ী Service, Category, Subcategory, Location, Price Range, Availability ও Rating দিয়ে Search/Filter করতে পারবেন।
- Search Result থেকে সংশ্লিষ্ট Worker/Provider অথবা Shop Profile খুলতে পারবেন।
- Profile-এ কেবল Database-এ সংরক্ষিত বাস্তব তথ্য দেখাতে হবে; অনুপস্থিত তথ্য বানিয়ে দেখানো যাবে না।
- Provider/Worker এবং Shop Profile-এর Public/Private field policy Admin Settings থেকে নিয়ন্ত্রিত হবে।

### ২৫.২ Profile থেকে Direct Call
- Worker/Provider এবং Shop Profile-এ দৃশ্যমান **Call** বাটন থাকবে।
- বাটনটি সংশ্লিষ্ট Profile-এর অনুমোদিত Primary Contact Number ব্যবহার করে `tel:` link খুলবে; Android-এ ডিভাইসের Dialer-এ নম্বর প্রস্তুত থাকবে।
- বিকল্প নম্বর থাকলে Profile Owner/Admin নির্ধারণ করতে পারবেন কোন নম্বর Primary হবে।
- নম্বর না থাকলে বা Profile Suspended/Hidden হলে Call বাটন দেখানো যাবে না।
- Call বাটন চাপার Event/Click analytics রাখা যেতে পারে; ফোন কল সম্পন্ন হয়েছে এমন দাবি করা যাবে না।

### ২৫.৩ Profile থেকে Quotation Request ও Quotation তৈরি
- Shop/Provider/Worker Profile-এ **Quotation চাইুন** বাটন থাকবে।
- Customer Profile থেকেই কাজের বিবরণ, প্রয়োজনীয় Service, Quantity/পরিমাণ, ছবি/সংযুক্তি, ঠিকানা/Service Mode এবং যোগাযোগের তথ্য দিয়ে Quotation Request পাঠাতে পারবেন।
- সংশ্লিষ্ট Shop/Provider Dashboard-এ Request পৌঁছাবে; দায়িত্বপ্রাপ্ত ব্যক্তি Request দেখে Quotation Draft তৈরি, সম্পাদনা ও পাঠাতে পারবেন।
- Quotation-এ Unique Quote Number, Provider/Shop পরিচিতি, Customer পরিচিতি, Service/Item, Description, Quantity, Unit Price, Labour Cost, Material Cost, Travel/Visit Charge, Discount, Tax/Other Charge (প্রযোজ্য হলে), Grand Total, Valid Until, Terms & Conditions, Notes, Created By এবং Created At থাকবে।
- Quotation তৈরি ও পাঠানো আলাদা Action হবে; Draft Customer-এর কাছে পাঠানো হয়েছে বলে গণ্য হবে না।
- Customer-কে In-app Notification এবং উপলব্ধ অনুমোদিত Contact Channel-এ Quotation পাঠাতে হবে। পাঠানোর ফলাফল/Delivery Status সংরক্ষণ করতে হবে; বাহ্যিক SMS/Email/WhatsApp Integration না থাকলে সফল বাহ্যিক Delivery দাবি করা যাবে না।
- Customer Quotation View, Download PDF, Print, Accept অথবা Reject করতে পারবেন।
- Quotation Accepted/Rejected/Expired/Withdrawn হলে Status ও Timestamp সংরক্ষণ করতে হবে।
- Customer-এর Acceptance-এর আগে Quotation-কে Final Accepted হিসেবে দেখানো যাবে না।
- প্রতিটি Quotation-এর Revision/History রাখতে হবে; পাঠানো Quotation নীরবে overwrite করা যাবে না।
- Quotation PDF Server-side তৈরি হবে এবং অনুমোদিত Customer/Provider ছাড়া অন্য কেউ Access করতে পারবে না।

### ২৫.৪ Profile Photo ও Image Management
- Customer নিজের Profile Photo যোগ, পরিবর্তন ও অপসারণ করতে পারবেন।
- Worker/Provider নিজের Profile Photo যোগ/পরিবর্তন করতে পারবেন; Shop Owner দোকানের Logo/Cover/Shop Photos যোগ, পরিবর্তন ও অপসারণ করতে পারবেন।
- Shop-এর অনুমোদিত Owner/Staff দোকানের ছবি পরিচালনা করতে পারবেন; Worker/Provider-এর ছবি সংশ্লিষ্ট ব্যক্তি অথবা অনুমোদিত Admin পরিচালনা করবেন।
- Customer নিজের Profile-এ নিজের ছবি যুক্ত করতে পারবেন এবং Booking/Quotation Request-এর সঙ্গে প্রয়োজনীয় কাজের ছবি আলাদাভাবে Upload করতে পারবেন।
- Upload-এর আগে File Type, MIME Type, Size ও Image Content Validation করতে হবে; নিরাপদ Image Processing/Thumbnail তৈরি করতে হবে।
- ছবি Private/Object Storage-এ রাখতে হবে; Public Profile-এ দেখানোর জন্য controlled public URL বা signed URL ব্যবহার করতে হবে।
- Image ownership, uploader, entity type, entity ID, file path, size, MIME type, created_at এবং deleted/archive status Database-এ রাখতে হবে।
- অনুমতি ছাড়া অন্যের Profile Photo পরিবর্তন/মুছে ফেলা যাবে না। Soft Delete/Archive ও Audit Log বাধ্যতামূলক।

### ২৫.৫ Central Contact Page (Creator/Admin Managed)
- Customer App ও Web App-এ একটি **যোগাযোগ** পেজ থাকবে।
- পেজে Creator/Admin কর্তৃক প্রকাশিত Contact Person/Department, Display Name, Role/Designation, Mobile, Alternative Phone, Email, Office Address, Business Hours, Website এবং প্রযোজ্য Social/Support Link দেখানো যাবে।
- Creator/Admin Dashboard থেকে Contact Entry Add, Edit, Reorder, Activate/Deactivate এবং Delete/Archive করতে পারবেন।
- একাধিক Contact Person/Department এবং একাধিক যোগাযোগ মাধ্যম সমর্থন করতে হবে।
- কে কখন Contact Information তৈরি/পরিবর্তন/নিষ্ক্রিয় করেছেন তা Audit Log-এ রাখতে হবে।
- কেবল Creator/Admin-এর অনুমোদিত Role এই তথ্য পরিবর্তন করতে পারবে; Customer/Provider/Shop Owner এই Global Contact Page পরিবর্তন করতে পারবেন না।
- ব্যক্তিগত নম্বর/ইমেইল প্রকাশের আগে সংশ্লিষ্ট কর্তৃপক্ষের অনুমোদন ও Visibility Setting থাকতে হবে।

### ২৫.৬ Backend, Database & API Requirements
নতুন/সম্প্রসারিত Database Entity:
- `profile_media` / `file_assets`
- `contact_directory_entries`
- `quotation_requests`
- `quotations`
- `quotation_items`
- `quotation_revisions`
- `quotation_status_history`
- `notification_deliveries`
- প্রয়োজন অনুযায়ী `profile_contact_events`

প্রস্তাবিত API:
- `GET /api/marketplace/search`
- `GET /api/providers/:id`
- `GET /api/shops/:id`
- `POST /api/profiles/:type/:id/quotation-requests`
- `GET /api/quotation-requests`
- `POST /api/quotation-requests/:id/quotations`
- `PUT /api/quotations/:id` (শুধু Draft/অনুমোদিত Revision)
- `POST /api/quotations/:id/send`
- `GET /api/quotations/:id`
- `POST /api/quotations/:id/accept`
- `POST /api/quotations/:id/reject`
- `GET /api/quotations/:id/pdf`
- `POST /api/profiles/:type/:id/photos`
- `DELETE /api/profile-media/:id`
- `GET /api/contact-directory`
- `POST /api/admin/contact-directory`
- `PUT /api/admin/contact-directory/:id`
- `DELETE /api/admin/contact-directory/:id`

সব API-তে Server-side Authentication, Role Authorization, Ownership Check, Input Validation, Rate Limit এবং Audit Logging বাধ্যতামূলক। Profile Type/ID দিয়ে অন্যের তথ্য বা ছবি পরিবর্তন করার সুযোগ থাকা যাবে না।

### ২৫.৭ Acceptance Tests
- [ ] Customer Search করে Shop/Provider/Worker Profile খুলতে পারেন।
- [ ] Profile-এর Call বাটন সঠিক নম্বর দিয়ে Dialer খোলে।
- [ ] Profile থেকেই Quotation Request পাঠানো যায়।
- [ ] Shop/Provider Draft Quotation তৈরি ও সম্পাদনা করতে পারেন।
- [ ] Quotation Customer-কে পাঠানো এবং Delivery Status রেকর্ড করা হয়।
- [ ] Customer Quotation দেখতে, PDF Download, Print, Accept ও Reject করতে পারেন।
- [ ] Quotation-এর Unique Number, Items, হিসাব ও Revision History সঠিক থাকে।
- [ ] Customer, Worker/Provider ও Shop-এর অনুমোদিত Profile Photo Upload/Update কাজ করে।
- [ ] অননুমোদিত ব্যক্তি অন্যের ছবি/প্রোফাইল পরিবর্তন করতে পারেন না।
- [ ] Creator/Admin Contact Page-এর তথ্য Add/Edit/Deactivate/Delete করতে পারেন।
- [ ] Customer/Provider Global Contact Page পরিবর্তন করতে পারেন না।
- [ ] সব গুরুত্বপূর্ণ পরিবর্তন Audit Log-এ থাকে।
- [ ] File Storage ও Quotation PDF access permission দিয়ে সুরক্ষিত থাকে।


---

## ২৬. Persistent Database, Backup, Preview Deployment & Data Integrity (আগের চলমান নির্দেশনা)

### ২৬.১ Persistent Database
- Preview Environment-এর স্থায়ী Database হবে Neon PostgreSQL (PostgreSQL 17); Render Preview API Service-এর সঙ্গে নিরাপদভাবে সংযুক্ত থাকবে।
- Database connection কেবল Server-side Environment Secret `DATABASE_URL` থেকে নিতে হবে; কোনো credential Source Code, README, Client Bundle বা Log-এ প্রকাশ করা যাবে না।
- JSON/local filesystem-কে Production-like persistent data store হিসেবে ব্যবহার করা যাবে না। Render instance restart/redeploy হলেও User, Profile, Shop, Worker, Service, Booking, Quotation, Contact, Notification, Session policy অনুযায়ী প্রয়োজনীয় Data এবং Audit Log Database-এ অক্ষত থাকতে হবে।
- সব Create/Update/Delete/Status Change এবং Audit Log Database transaction-এর মাধ্যমে স্থায়ীভাবে Commit হওয়ার পরেই API সফল Response দেবে; asynchronous fire-and-forget write গ্রহণযোগ্য নয়।
- Concurrent request-এ lost update প্রতিরোধে transaction, row locking/optimistic revision বা সমমানের নিরাপদ কৌশল ব্যবহার করতে হবে।
- Migration Version, Checksum, Applied Time ও Migration Status সংরক্ষণ করতে হবে। Migration idempotent এবং rollback পরিকল্পনাসহ হতে হবে।
- Database অনুপস্থিত, connection failure, migration failure বা write failure হলে Preview API স্পষ্ট Error দেবে; নীরবে খালি Seed Data দিয়ে পুরোনো Data overwrite করা যাবে না।
- প্রথমবার Database initialize করার সময় বিদ্যমান Data থাকলে তা যাচাই ছাড়া overwrite/replace করা যাবে না।

### ২৬.২ Existing Data Import & Restart Verification
- আগের JSON/ফাইলভিত্তিক Data বা কোনো Backup পাওয়া গেলে আগে read-only inspection, record count, integrity check ও mapping report তৈরি করতে হবে।
- ব্যবহারকারীর অনুমোদিত Backup ছাড়া পুরোনো Creator/Admin/Customer Data আছে বলে দাবি করা যাবে না; অনুপস্থিত Data কল্পনা করে তৈরি করা যাবে না।
- Migration/Import-এর আগে Preview Database snapshot/backup নিতে হবে; import-এর পরে record count, unique mobile, references, sessions এবং audit history যাচাই করতে হবে।
- Render Preview Service restart/redeploy-এর আগে ও পরে Registration, Login, Profile, Shop/Worker, Booking, Quotation, Contact Page ও Audit Log-এর persistence পরীক্ষা করতে হবে।
- Test-এ নতুন Data তৈরি, restart, পুনরায় Login/Fetch এবং একই Data ফিরে পাওয়ার প্রমাণ রাখতে হবে।

### ২৬.৩ Backup & Independent Copy
- Neon Database-এর নিয়মিত Backup/Snapshot এবং প্রয়োজনমতো manual pre-migration backup রাখতে হবে।
- Database-এর বাইরে আলাদা Provider/Storage Location-এ independent encrypted backup copy রাখতে হবে; একই Database/একই branch-এ দ্বিতীয় table-কে independent backup বলা যাবে না।
- Backup metadata-তে timestamp, source database/branch, schema/migration version, record count এবং checksum রাখতে হবে।
- Restore Drill করে পৃথক Preview/temporary target-এ Backup restore করে যাচাই করতে হবে।
- Backup encryption, access restriction, retention schedule এবং restore procedure নথিভুক্ত করতে হবে।
- Backup তৈরি হয়েছে কিন্তু independent copy/restore পরীক্ষা হয়নি—এ অবস্থায় Backup System Complete বলা যাবে না।

### ২৬.৪ Preview-only Deployment Safety
- GitHub Feature Branch: `feature/neon-persistent-storage-preview`
- Render Preview Service: `seba-bondhu-charu-preview`
- Preview URL: `https://seba-bondhu-charu-preview.onrender.com`
- Neon Preview Project: `SEBA BONDHU CHARU Preview`
- Neon Preview Database: `seba_bondhu_preview`
- Preview Database/Service-ই কেবল এই কাজের Target। Production বা অন্য প্রকল্পের Service/Database পরিবর্তন করা যাবে না।
- Render Preview-এ Deploy করার আগে Build, Type Check, Unit Test, API/Integration Test এবং Migration Review করতে হবে।
- Render Preview Service-এর Environment Variable পরিবর্তন কেবল এই নির্দিষ্ট Preview Service-এ করা যাবে।
- Deploy-এর পরে Health Check, Logs, Authentication, CRUD, Database round-trip, Restart Persistence এবং Rollback readiness যাচাই করতে হবে।
- Production Deployment, Production Database Migration, DNS/Live cutover বা Production Secret পরিবর্তন ব্যবহারকারীর পৃথক স্পষ্ট অনুমতি ছাড়া নিষিদ্ধ।

### ২৬.৫ Persistence Acceptance Checklist
- [ ] Neon Preview PostgreSQL-এ API সফলভাবে Connect করে।
- [ ] Schema Migration status সঠিকভাবে সংরক্ষিত ও যাচাই করা হয়।
- [ ] Registration/Login restart-এর পরও কাজ করে।
- [ ] Profile, Shop, Worker ও Service data restart-এর পরও থাকে।
- [ ] Booking, Quotation, Quotation History ও Contact Directory restart-এর পরও থাকে।
- [ ] সব state mutation এবং Audit Log Database Commit-এর পরে API success দেয়।
- [ ] Concurrent write-এ Data হারায় বা overwrite হয় না।
- [ ] Database error হলে API fail-closed করে; empty seed দিয়ে existing data overwrite করে না।
- [ ] Backup তৈরি, independent copy এবং restore drill প্রমাণসহ সম্পন্ন।
- [ ] Render Preview redeploy/restart-এর পরে read-back test সফল।
- [ ] কোনো Production Service/Database পরিবর্তন হয়নি।

### ২৭.১ In-App Quotation Delivery, PDF Download ও Print — বাধ্যতামূলক বিস্তারিত Workflow

এই Workflow Shop Owner/অনুমোদিত Shop Staff, Service Provider এবং Worker/Mistri—সবার জন্য প্রযোজ্য; প্রত্যেকে কেবল নিজের/নিজ প্রতিষ্ঠানের অনুমোদিত Customer Request-এর Quotation তৈরি ও পাঠাতে পারবেন।

**A. Quotation তৈরি (Shop/Provider/Worker Panel)**
- Customer-এর Quotation Request বা সংশ্লিষ্ট Booking খুলে Quotation তৈরি করা যাবে; প্রয়োজন হলে অনুমোদিত Provider সরাসরি Customer Profile/Service Request থেকেও Quotation শুরু করতে পারবেন।
- Quotation-এ থাকবে: স্বয়ংক্রিয় Unique Quotation Number, Customer ও Provider পরিচিতি, সংশ্লিষ্ট Service/Booking, কাজের বিবরণ, Item/Description, Quantity, Unit Price, Labour Charge, Materials/Parts Charge, Home Visit/Travel Charge, অন্যান্য অনুমোদিত Charge, Discount, Tax (প্রযোজ্য হলে), Subtotal, Grand Total, Currency (BDT), Advance/Payment Terms, কাজ শুরুর/সম্পন্নের সম্ভাব্য সময়, শর্তাবলি, Quotation Valid Until, তৈরি/পাঠানোর সময় এবং Revision Number।
- Line Item ও সব Charge-এর হিসাব Server-side-এ পুনরায় গণনা/যাচাই করতে হবে; Client পাঠানো Total বিশ্বাস করা যাবে না।
- Draft Save, Edit, Preview এবং Send থাকবে। পাঠানোর আগে Draft সম্পাদনা করা যাবে; পাঠানো Quotation পরিবর্তন করলে পুরোনো Version মুছে না দিয়ে নতুন Revision তৈরি হবে।
- Quotation তৈরি/পাঠানোর ক্ষমতা কেবল সংশ্লিষ্ট Shop Owner/অনুমোদিত Staff বা সংশ্লিষ্ট Provider/Worker-এর থাকবে; অন্য প্রতিষ্ঠানের Customer/Quotation দেখা বা সম্পাদনা করা যাবে না।

**B. গ্রাহকের In-App Inbox ও Delivery**
- Provider/Shop/Worker Send করলে Quotation PDF এবং Structured Quotation Data—দুটিই Database-এ সংরক্ষিত হবে এবং Customer-এর In-App Notification/Quotation Inbox-এ পৌঁছাবে।
- Customer App-এ “আমার কোটেশন” তালিকায় নতুন/অপঠিত Quotation, Quotation Number, Shop/Provider নাম, তারিখ, Total, Validity এবং Status দেখা যাবে।
- Customer Notification খুলে একই App-এর Quotation Details Screen-এ সম্পূর্ণ Quotation দেখতে পারবেন; আলাদা WhatsApp/Email/External Link আবশ্যক হবে না।
- Customer Quotation খুলেছেন/দেখেছেন কি না, কখন দেখেছেন, Notification Read হয়েছে কি না এবং Delivery/Read Status—সব রেকর্ড হবে। Push Notification অতিরিক্ত সুবিধা; In-App Inbox-ই মূল Delivery Channel।
- Customer কেবল নিজের জন্য পাঠানো Quotation দেখতে পারবেন। অন্য Customer-এর Quotation ID অনুমান করে বা URL পরিবর্তন করে দেখা যাবে না।

**C. PDF Generate, Download ও Print (Customer App-এর ভেতর থেকে)**
- প্রতিটি Sent Quotation-এর জন্য Server-side-এ Print-ready A4 PDF তৈরি/সংরক্ষণ করতে হবে; PDF-এ বাংলা ও ইংরেজি উভয় লেখা, সঠিক Font Embedding, টেবিল, Amount, Total, Terms, Validity, Quotation Number, Provider/Shop পরিচয় ও প্রয়োজনীয় যোগাযোগের তথ্য থাকবে।
- Customer Quotation Details Screen থেকেই “PDF দেখুন”, “Download PDF” এবং “Print” ব্যবহার করতে পারবেন; Android-এ Download device-এর Downloads-এ সংরক্ষণ এবং Print Android Print Service/উপলভ্য Print Dialog খুলবে। Browser/Web App-এ Browser Print Dialog ব্যবহার করা যাবে।
- PDF URL অনুমানযোগ্য বা Public নয়; Authenticated, ownership-checked, expiring/signed বা সমমানের নিরাপদ Download Access ব্যবহার করতে হবে। প্রতিবার Download/Print Action-এর Audit Event রাখতে হবে।
- PDF তৈরি/ডাউনলোড ব্যর্থ হলে ব্যবহারকারীকে স্পষ্ট Error ও Retry দিতে হবে; নীরবে খালি/ভাঙা PDF দেওয়া যাবে না।
- Sent Quotation-এর PDF এবং Structured Data একই Revision-এর হতে হবে; Revision পরিবর্তনে আগের PDF/Version History অক্ষত রাখতে হবে।

**D. Customer Decision ও Status**
- Customer App থেকেই Accept বা Reject করতে পারবেন; Reject করলে ঐচ্ছিক কারণ/মন্তব্য দিতে পারবেন। Accept করার আগে Total, Terms ও Validity দেখাতে হবে।
- Customer Accept করলে Quotation status accepted হবে এবং সংশ্লিষ্ট Booking/Work Order-এ অনুমোদিত পরবর্তী ধাপ শুরু হবে; প্রয়োজনীয় Advance/Payment Terms পূরণ না হলে কাজ শুরু হয়েছে বলে দেখানো যাবে না।
- Provider Draft হলে draft; পাঠানোর পর sent; Customer দেখলে viewed; Customer Accept করলে accepted; Reject করলে rejected; মেয়াদ শেষ হলে expired—প্রয়োজনীয় Status History-সহ সংরক্ষণ করতে হবে। Status transition server-side validation দিয়ে নিয়ন্ত্রিত হবে।
- Provider Customer-এর Accept/Reject Result দেখতে পারবেন; Customer সংশ্লিষ্ট Quotation-এর সব Revision ও Status History দেখতে পারবেন।
- Sent/Accepted Quotation নীরবে Delete/Overwrite করা যাবে না; Cancel/Void/Revise করলে কারণ, Actor, Timestamp ও Audit Log রাখতে হবে।

**E. প্রয়োজনীয় Database, API ও Security**
- PostgreSQL-এ quotations, quotation_items, quotation_revisions, quotation_events/quotation_status_history, notifications এবং PDF file metadata/storage reference রাখতে হবে; বিদ্যমান Booking/Customer/Shop/Provider সম্পর্ক Foreign Key দিয়ে সুরক্ষিত করতে হবে।
- প্রস্তাবিত API: POST /api/bookings/:id/quotation (Draft তৈরি), PATCH /api/quotations/:id (Draft Edit), POST /api/quotations/:id/send, GET /api/customer/quotations, GET /api/quotations/:id, GET /api/quotations/:id/pdf, POST /api/quotations/:id/accept, POST /api/quotations/:id/reject। বিদ্যমান API convention অনুসারে Route নাম বদলানো যেতে পারে, তবে একই Authorization/Workflow বজায় রাখতে হবে।
- সব Route-এ Authentication, Server-side RBAC, Customer/Shop/Provider Ownership Check, Input Validation, Rate Limit এবং Audit Log বাধ্যতামূলক।
- Quotation Data, Revision, Notification ও Audit Event-এর গুরুত্বপূর্ণ পরিবর্তন Transaction-এ Commit হওয়ার পরেই Success Response দিতে হবে। PDF Object Storage-এ সফলভাবে সংরক্ষিত না হলে Quotation Sent হিসেবে চিহ্নিত করা যাবে না।
- PDF private object storage-এ থাকবে; Database-এ file key, MIME type, byte size, checksum, revision ID, created_at ও storage status থাকবে। Storage failure হলে Transaction/Status rollback বা নির্ভরযোগ্য retry/reconciliation করতে হবে।

**F. End-to-End Acceptance Test**
- [ ] Shop Owner Draft Quotation তৈরি, Edit, Preview ও Send করতে পারেন।
- [ ] অনুমোদিত Shop Staff নিজস্ব permission অনুযায়ী Quotation তৈরি/পাঠাতে পারেন।
- [ ] Provider/Worker নিজের Customer Request-এর Quotation তৈরি ও Send করতে পারেন।
- [ ] Send করার পর Customer-এর In-App Quotation Inbox-এ সঠিক Quotation ও Notification আসে।
- [ ] Customer একই App-এ Quotation Details ও সব Line Item/Total দেখতে পান।
- [ ] Customer App থেকে সঠিক Revision-এর PDF View ও Download করতে পারেন।
- [ ] Android ও Web-এ Print Action যথাক্রমে Print Service/Browser Print Dialog খোলে।
- [ ] Customer Accept/Reject করলে Provider Panel-এ সঙ্গে সঙ্গে সঠিক Status দেখা যায়।
- [ ] Revision, Validity, Read/Download/Print/Accept/Reject Event ও Audit History অক্ষত থাকে।
- [ ] Customer A অন্য Customer B-এর Quotation/PDF দেখতে পারেন না; অন্য Shop/Provider-ও অননুমোদিত Quotation দেখতে পারেন না।
- [ ] Render Preview Restart/Redeploy-এর পর Quotation, PDF Reference, Notification ও History অক্ষত থাকে।
- [ ] Automated API/Integration/E2E Tests এবং বাস্তব Preview Device Test সফল।

---

## ২৭. Consolidated Latest User Requirements — Implementation Priority

নিচের বিষয়গুলো Master Requirements-এর বাধ্যতামূলক অংশ; এগুলো শুধু UI Mock বা Static Directory হিসেবে তৈরি করা যাবে না:

1. **Customer Marketplace:** Customer প্রয়োজন অনুযায়ী সেবা Search/Filter করবেন, Shop/Worker/Provider Profile দেখবেন, যোগাযোগ, Quotation Request ও Booking করতে পারবেন।
2. **Direct Call:** সংশ্লিষ্ট Shop/Worker/Provider Profile থেকে Call বাটনে সরাসরি ডিভাইসের Dialer খুলবে।
3. **Quotation Workflow:** Profile থেকেই Request → Provider Draft → Send → Customer View → PDF Download/Print → Accept/Reject; সব History/Status Database-এ থাকবে।
4. **Profile Images:** Customer, Worker/Provider এবং Shop-এর নিজ নিজ/অনুমোদিত Profile Photo, Shop Logo/Cover/Gallery Upload ও Update করতে পারবেন।
5. **Creator/Admin Contact Page:** Creator/Admin নিজে Contact Person ও যোগাযোগের তথ্য Add/Edit/Reorder/Activate/Deactivate/Archive করতে পারবেন।
6. **Full Marketplace Platform:** বাস্তব Backend, PostgreSQL Database, REST API, Customer App, Provider/Shop Features ও Admin Dashboard।
7. **Authentication:** Mobile Number + Password; OTP, Mock OTP বা OTP Provider নয়। Duplicate Mobile Prevention, Secure Password Hashing, Rate Limiting এবং Unverified Phone Label বজায় থাকবে।
8. **Service Modes:** Home Service, Shop/Workplace Service অথবা Both; Service Area, Travel Charge, Shop Address/Hours এবং Booking Mode কার্যকর থাকবে।
9. **Administration & Governance:** Role-based permission server-side enforce হবে; Creator/Admin Contact Page ও System Configuration নিয়ন্ত্রণ করবেন; গুরুত্বপূর্ণ পরিবর্তনে Audit Log থাকবে।
10. **Preview-first Delivery:** Feature Branch ও Preview Environment-এ Build/Test/Deploy/Restart Verification; Production পরিবর্তন কেবল পৃথক স্পষ্ট অনুমতিতে।

**Completion Rule:** README-তে Requirement লেখা মানেই Feature Implemented নয়। প্রতিটি Feature-এর Code, Database Migration, API, UI, Authorization, Automated Test এবং Preview Verification সম্পন্ন না হওয়া পর্যন্ত সেটিকে Pending/In Progress হিসেবে রিপোর্ট করতে হবে।


---

## ২৮. বাস্তবায়ন ও Preview যাচাইয়ের সর্বশেষ অবস্থা

**সর্বশেষ যাচাই: ২০২৬-১১-২৯ (UTC)**  
**এই অংশটি বাস্তব অবস্থা; উপরের Requirements তালিকাকে সম্পন্ন হওয়ার প্রমাণ হিসেবে গণ্য করা যাবে না।**

| বিষয় | যাচাইকৃত অবস্থা |
|---|---|
| Render Preview Service | `seba-bondhu-charu-preview` সক্রিয়; URL: https://seba-bondhu-charu-preview.onrender.com |
| Render deploy branch | `phase-0-1-preview-foundation` |
| Render Auto Deploy | চালু; commit trigger |
| সর্বশেষ Render Live commit | `a2594aefa68786dfc59a9af2896d8f853ea52b20` |
| সর্বশেষ GitHub merge-এর পর deploy | এই যাচাইয়ে নতুন deployment পাওয়া যায়নি; তাই merged code Live হয়েছে বলা যাবে না |
| Neon Preview DB | `seba_bondhu_preview`; PostgreSQL 17 |
| Neon schema | `app_state`, `app_state_backups`, `schema_migrations` টেবিল দেখা গেছে |
| Neon data round-trip | যাচাই হয়নি; সর্বশেষ row count তিনটি টেবিলেই 0 |
| Persistent storage integration | সম্পন্ন বলে প্রমাণ নেই; বর্তমান source-এর JSON file store-কে PostgreSQL persistence হিসেবে গণ্য করা যাবে না |
| Quotation PDF | বর্তমান frontend print action browser print dialog/Save as PDF ব্যবহার করে; server-generated private PDF storage প্রমাণিত নয় |

### পরবর্তী বাধ্যতামূলক কাজ
1. Feature branch-এর পরিবর্তন ও target branch-এর বর্তমান HEAD যাচাই করে Render Preview-তে নতুন commit deploy করানো।
2. Build, server startup, health, authentication এবং quotation workflow পরীক্ষা; ব্যর্থ হলে log-সহ সংশোধন।
3. JSON file persistence থেকে Neon PostgreSQL-এ প্রকৃত migration/adapter বাস্তবায়ন, schema migration ও automated tests যোগ করা।
4. Registration/Login, Profile, Booking, Quotation ও Audit data write/read এবং Render restart-এর পর persistence পরীক্ষা।
5. Private PDF/object storage, notification, quotation revision এবং ownership/RBAC workflow বাস্তবায়ন ও পরীক্ষা।
6. Preview verification report-এ commit SHA, deploy ID, test result এবং database row/read-back evidence সংরক্ষণ।

**নিরাপত্তা সীমা:** এই কাজের লক্ষ্য শুধু Preview। Production service, database, secrets, DNS বা live cutover পরিবর্তন করা যাবে না। কোনো কাজ পরীক্ষা ছাড়া Complete হিসেবে চিহ্নিত করা যাবে না।


---

## ২৯. ২০২৬-১১-৩০ থেকে ২০২৬-১২-০৩ পর্যন্ত সংযোজিত Master Requirements

এই বিভাগটি ৩০ নভেম্বর–৩ ডিসেম্বরের অতিরিক্ত নির্দেশনা এবং ৩ ডিসেম্বরের Gap Audit-এ পাওয়া ঘাটতি একত্র করে। আগের Sections ১–২৮-এর সঙ্গে বিরোধ হলে নতুন ও অধিক নির্দিষ্ট শর্ত প্রাধান্য পাবে। Requirement লেখা মানেই Feature Implemented বা Tested নয়।

### ২৯.১ Registration ও Location Cascade

- Customer Registration এবং Admin-এর New Worker/Shop Form—দুটিতেই একই পূর্ণাঙ্গ Cascade থাকতে হবে: Division → District → Upazila/Thana/City Corporation (প্রযোজ্য Type অনুযায়ী) → Union/Municipality/Ward → Village → Detailed Address।
- Parent নির্বাচন না করা পর্যন্ত Child Dropdown ফাঁকা/নিষ্ক্রিয় থাকবে; Parent পরিবর্তনে অসামঞ্জস্যপূর্ণ Child Selection reset হবে।
- Upazila, Police Station/Thana, City Corporation, Union, Municipality ও Ward-কে এক Entity বা অস্পষ্ট “Area” Dropdown-এ একত্র করা যাবে না।
- Customer Registration-এ Post Office Selector বাধ্যতামূলক নয়; ব্যবহারকারীর চাহিদা ছাড়া যোগ করা যাবে না।
- Location Management-এ Parent ও Child—পুরোনো সব Location খুঁজতে Search থাকবে। বাংলা/ইংরেজি নাম, Code, Type ও Parent Context দিয়ে খোঁজা যাবে।
- Admin প্রতিটি Location Entry-এর সব প্রাসঙ্গিক Field Edit করতে পারবেন; Parent-Child সম্পর্ক, Duplicate Validation ও Referenced Location-এর নিরাপত্তা বজায় রাখতে হবে।
- উদাহরণ: South Hulaine / Ayakubdandi / Habilasdwip / Ward 1 / Patiya / Chattogram। “Noyahat” Station Name আলাদা প্রাসঙ্গিক Field-এ দেখাতে হবে; ভুল Hierarchy Level-এ বসানো যাবে না।

### ২৯.২ Admin CRUD ও Pending Review

- Admin Dashboard থেকে Customer, Worker, Provider ও Shop-এর পূর্ণ Profile View/Edit করতে হবে; অনুমোদিত সব Profile, Location, Service, Image ও Status Field সম্পাদনা করা যাবে।
- Admin-created ও Self-registered—উভয় ধরনের Worker/Provider/Shop-এর জন্য একই Review Workflow থাকতে হবে।
- “যাচাই অপেক্ষমাণ” প্রতিটি Record Pending Review Inbox-এ দৃশ্যমান হবে। শুধু Status Label দেখানোকে Review Workflow বলা যাবে না।
- Inbox-এ Entity পরিচিতি, Profile তথ্য, Submission Time, Status, Assigned Reviewer ও Review History থাকবে।
- Pending Item স্বয়ংক্রিয়ভাবে সক্রিয় Admin-কে Assign হবে; Super Admin নির্দিষ্ট Reviewer Assign/পরিবর্তন করতে পারবেন।
- Reviewer Approve, Reject বা More Information Required করতে পারবেন; কারণ, Actor, Timestamp ও Status History সংরক্ষণ করতে হবে।
- Admin Control Center আধুনিক, সুসংগঠিত ও Mobile-first হবে; UI পরিবর্তনে বিদ্যমান কার্যকারিতা বাদ দেওয়া যাবে না।
- প্রতিটি Customer/Provider/Shop/Worker-এর স্থায়ী Unique ID থাকতে হবে; ID পুনর্ব্যবহার নয়। একই Mobile Number থাকা পৃথক ব্যক্তি/প্রতিষ্ঠানকে যাচাই ছাড়া Merge করা যাবে না; Identity Conflict হলে Admin Review আবশ্যক।
- Profile Card-এ সঠিক Unique ID ও Role দেখাতে হবে; ভুল Role বা অন্য Profile-এর ID দেখানো যাবে না।

### ২৯.৩ Multiple Contact Numbers

- Customer, Worker, Provider ও Shop Profile-এ একাধিক Contact Number যোগ করা যাবে; UI-তে “+ নম্বর যোগ করুন” Action থাকবে।
- প্রতিটি নম্বরের Type: Personal, Alternate, Office অথবা WhatsApp।
- একটি Primary Contact নির্বাচন করা যাবে; প্রতিটি নম্বর Add/Edit/Delete/Set Primary করা যাবে।
- একই Profile-এ Duplicate Number যোগ করা যাবে না।
- Call Action সংশ্লিষ্ট নম্বরের Dialer খুলবে; WhatsApp Action কেবল WhatsApp-উপযোগী নম্বরের জন্য থাকবে।
- Login-এর Account Mobile Number অপরিবর্তিত থাকবে; অতিরিক্ত Contact Number Login Number নীরবে পরিবর্তন করবে না।
- OTP/Phone Verification চালু করা যাবে না; যাচাই না হওয়া নম্বর Unverified দেখাতে হবে।
- Backend Schema, API, Validation, UI ও Audit Log-এ Contact Type, Primary Flag, Owner এবং Change History সমর্থন করতে হবে।

### ২৯.৪ Interactive Map ও Provider Location

- পূর্ণাঙ্গ Interactive Map-এর জন্য OpenStreetMap Tiles ও Leaflet ব্যবহার করতে হবে; Static Map বা Iframe পূর্ণ Map Feature নয়।
- Zoom, Pan, Fullscreen, OSM Attribution, Worker/Provider/Shop Marker, Map/List Toggle এবং Category-wise Marker থাকতে হবে।
- Marker ও Result List Sync হবে; Marker নির্বাচন করলে Profile/কার্ড এবং List Item নির্বাচন করলে সংশ্লিষ্ট Marker Highlight হবে।
- GPS অনুমতি থাকলে Customer-এর Current Location ব্যবহার করা যাবে। Provider GPS বন্ধ থাকলেও Address থেকে Geocoding করে Map Location নির্ধারণের চেষ্টা করতে হবে।
- Geocoding ব্যর্থ হলে ভুল Location বা Default 0,0 দেখানো যাবে না; Location অনির্ধারিত দেখিয়ে Manual Correction দিতে হবে।
- GPS বন্ধ থাকলেও Manual Location Search ও List View সচল থাকবে।
- Preview Device-এ Zoom/Pan/Fullscreen/Attribution, Marker Sync, GPS-off Provider Address এবং 0,0 নিষেধাজ্ঞা পরীক্ষা করতে হবে।

### ২৯.৫ Profile ও Category Image Upload

- Android File Manager/Gallery থেকে ছবি নির্বাচন এবং Camera দিয়ে ছবি তোলার—দুই সুবিধাই Profile ও Category Image Upload-এ থাকতে হবে।
- File Picker বন্ধ হওয়া, ছবি নির্বাচন করেও Save না হওয়া, ভুল URI/MIME Type বা Permission সমস্যায় স্পষ্ট Error ও Retry দিতে হবে।
- Android বাস্তব ডিভাইসে File Manager এবং Camera—দুই পথ পরীক্ষা করতে হবে; Desktop Test যথেষ্ট নয়।
- Category Builder-এ Category Image Upload/Replace/Preview/Remove ও Validation থাকবে। AC & Refrigeration-সহ Category Image প্রদর্শন করতে হবে।
- Unauthorized User অন্যের ছবি পরিবর্তন করতে পারবেন না; File Size, MIME Type, Access Control ও Storage Failure Handle করতে হবে।

### ২৯.৬ Quotation-এর স্বতন্ত্র Line Items

- Quotation-এ একাধিক Line Item যোগ/অপসারণের জন্য “লাইন যোগ করুন” ও Remove Action থাকবে।
- প্রতিটি Item-এর Description/Name, Quantity, Unit, Unit Price ও Line Total আলাদাভাবে সংরক্ষণ ও দেখাতে হবে।
- Labour, Materials/Parts, Travel এবং অন্যান্য Charge পৃথক থাকবে; Item Amount-কে Materials Total বা Terms Text-এ মিশিয়ে Line Item-এর বিকল্প করা যাবে না।
- Subtotal, Discount, Tax (প্রযোজ্য হলে), Travel Charge ও Grand Total Server-side-এ হিসাব/যাচাই করতে হবে।
- In-App Details, PDF Preview/Download ও Print Output-এ একই Revision-এর সব Item পৃথক Row-তে দেখাতে হবে।
- Item Add/Remove/Edit, Draft Save, Send, Accept/Reject ও Revision History Preview Test-এ যাচাই করতে হবে।

### ২৯.৭ Persistent Login Session

- Login-এর পর নিরাপদ Server-managed Session Cookie ব্যবহার করতে হবে; Cookie-তে HttpOnly, HTTPS-এ Secure, উপযুক্ত SameSite ও সীমিত Expiry Policy থাকবে।
- Refresh, Tab পুনরায় খোলা এবং Preview Server Restart/Redeploy-এর পর বৈধ Session Policy অনুযায়ী Login বজায় থাকবে।
- Session ID Rotation, Logout/Revocation, Expiry, CSRF Protection (প্রযোজ্য ক্ষেত্রে), Cookie Scope ও Server-side Session Validation পরীক্ষা করতে হবে।
- OTP নিষিদ্ধ; Mobile + Password, Duplicate Mobile Prevention ও Unverified Phone Label অপরিবর্তিত থাকবে।

### ২৯.৮ Runtime Error ও Full Software QA

- শুধু একটি Button ঠিক করাকে QA Complete বলা যাবে না। সব Page/Route/Modal/Form/Action-এ Runtime Error, Undefined Variable/Setter, Null Handling, API Error ও Broken Navigation পরীক্ষা করতে হবে।
- React Component-এর State Setter/Variable/Callback ব্যবহারের আগে সঠিকভাবে Declare/Import/Define থাকতে হবে।
- API Route-এ Request Body-এর প্রতিটি Field সঠিকভাবে Parse/Destructure/Validate করতে হবে; Undeclared Variable থেকে ReferenceError চলবে না।
- TypeScript Check, Lint (configured থাকলে), Unit Test, API/Integration Test, Production Build ও বাস্তব Preview Browser/Android Device Test আলাদা Evidence-সহ সম্পন্ন করতে হবে।
- Nullable User/Session, Message Role Union, Location Type, Form Reset ও Async API Failure Type-safe হতে হবে।
- Error গোপন করে ভুল Success State দেখানো যাবে না; Regression Test-এ পুরোনো Feature অক্ষত আছে কি না পরীক্ষা করতে হবে।

### ২৯.৯ Preview-only Release Safety

- Canonical Repository: sayeeda3385/---SEBA-BONDHU-CHARU-।
- Target Preview Branch: fix/preview-map-category-booking-security-audit-2026-12-01।
- Canonical Preview URL: https://seba-bondhu-charu-preview.onrender.com।
- Preview কাজের সময় Production, Production Database, PRINT CHARU এবং অন্য Preview Environment অপরিবর্তিত থাকবে।
- GitHub Commit থাকা মানেই Render Deploy হয়েছে নয়। প্রতিটি Release-এ Source Commit SHA, GitHub Actions Result, Render Deploy ID/Status ও Live Commit মিলিয়ে যাচাই করতে হবে।
- TypeScript/Build/Test ব্যর্থ হলে Render Deploy Live হলেও Release Fully Verified নয়।
- Database Migration, Destructive Data Change, Secret/Environment Variable Change বা Production Action-এর আগে পৃথক অনুমোদন ও Backup/Recovery Plan আবশ্যক।

---

## ৩০. ২০২৬-১২-০৩ Software Gap Audit — Evidence ও অসম্পূর্ণতা

**Audit Scope:** Canonical Repository-এর Preview Branch এবং সংশ্লিষ্ট GitHub Actions/Render তথ্য। এটি পূর্ণাঙ্গ Device-level End-to-End Test নয়।

### ৩০.১ Preview ও CI Evidence

| বিষয় | ২০২৬-১২-০৩ তারিখে পাওয়া অবস্থা |
|---|---|
| Repository | sayeeda3385/---SEBA-BONDHU-CHARU- |
| Preview Branch | fix/preview-map-category-booking-security-audit-2026-12-01 |
| সর্বশেষ যাচাইকৃত Preview Commit | 7b9d8167a5124e689649499edd70d2ec22769a19 |
| Preview URL | https://seba-bondhu-charu-preview.onrender.com |
| Render Deploy ID | dep-dc86ufkipgvc73a8f6l0 |
| Render Deploy Status | live |
| GitHub Actions Run | 46950506749 |
| TypeScript Check | Failed; ২০টি TypeScript Error রিপোর্ট হয়েছে |
| Unit Tests | TypeScript Step ব্যর্থ হওয়ায় পরবর্তী ধাপ চালানো হয়নি |
| Production Build | TypeScript Step ব্যর্থ হওয়ায় CI-তে চালানো হয়নি |
| Render Logs | Audit-এর সময় Log Retrieval-এ 503; Live UI-এর সব Flow সফল—এমন প্রমাণ নেই |
| Full Android/Browser E2E | সম্পন্ন হয়নি |

### ৩০.২ Source-level Blockers ও যাচাই-প্রয়োজনীয় Gap

1. server.ts-এর Admin /api/admin/workers Route-এ policeStationName, municipalityId, wardName ও localAreaName-সহ Request Body Variable সঠিকভাবে Destructure/Declare না করায় TypeScript Error এবং Worker/Shop Create Flow-এ Runtime ReferenceError-এর ঝুঁকি পাওয়া গেছে।
2. src/components/AdminDashboard.tsx-এ setWrkSelectedPostOffice(null)-এর মতো Undefined Setter Reference ও Post Office Type Mismatch পাওয়া গেছে।
3. src/components/UserPanel.tsx-এ Post Office Type Mismatch পাওয়া গেছে।
4. src/components/BookingWorkspace.tsx-এ currentUser Null হতে পারে—এমন Type Safety Error পাওয়া গেছে।
5. src/components/GeminiAssistant.tsx-এ Chat Message Role Type Mismatch পাওয়া গেছে।
6. BookingWorkspace.tsx-এ অতিরিক্ত Quotation Amount পৃথক Line Item হিসেবে না থেকে Materials Amount ও Terms Text-এ মিশে যাওয়ার Gap পাওয়া গেছে।
7. ServiceMapView.tsx-এ OSM Iframe দেখা গেছে; পূর্ণ Leaflet Interactive Map, Marker/List Sync, Fullscreen ও Provider Address Geocoding পূরণের প্রমাণ নেই।
8. src/server/store.ts-এর persistenceQueue Promise Chain-এ একটি Write Reject হলে পরবর্তী Write আটকে যাওয়ার সম্ভাব্য Error-Recovery Gap রয়েছে; এটি নিশ্চিত Runtime Failure নয়, পরীক্ষা প্রয়োজন।
9. Customer/Admin Profile Edit-এ সব Location Cascade ও সব Profile Field Edit-এর পূর্ণ Workflow প্রমাণিত নয়।
10. Multiple Contact Number-এর পূর্ণ Array/Type/Primary/Edit/Delete Workflow-এর বদলে সীমিত Primary/Alternate Phone Structure রয়েছে।
11. Android File Manager/Camera দিয়ে Profile Image Picker সফল—এমন Device-level প্রমাণ নেই।
12. Pending Review Inbox-এ সব Pending Provider/Shop/Worker Record দৃশ্যমান এবং Reviewer Workflow End-to-End কাজ করছে—এটি Live Data দিয়ে যাচাই হয়নি।
13. সব Page/Button-এর Runtime Scan ও Device-level Regression Test সম্পন্ন হয়নি।

### ৩০.৩ ইতিমধ্যে করা Preview Branch পরিবর্তন

| Commit | পরিবর্তন | সীমাবদ্ধতা |
|---|---|---|
| 13256adcb9a1cd03ad064dfb174cffda75221fb2 | ProviderDetailModal.tsx-এ চারটি Undefined Location Reset Setter Call সরানো হয়েছে | সব Runtime Error সমাধানের প্রমাণ নয় |
| 7b9d8167a5124e689649499edd70d2ec22769a19 | Active Preview Branch Push-এ Preview Quality Checks চালানোর Workflow Trigger যোগ করা হয়েছে | Render Preview এই Commit থেকে Live; GitHub Actions TypeScript Check Failed |
| 35349ac31ba3e0c3774d14ab3907cee5754abac7 | AdminDashboard Location Parent Search উন্নত করা হয়েছে | Parent Type/Name/Code/Context Search-এর Code Change; পূর্ণ Cascade/Edit Workflow-এর প্রমাণ নয় |

### ৩০.৪ অগ্রাধিকারভিত্তিক পরবর্তী কাজ

1. **P0 — TypeScript Blocker:** server.ts, AdminDashboard.tsx, UserPanel.tsx, BookingWorkspace.tsx ও GeminiAssistant.tsx-এর সব TypeScript Error ঠিক করা।
2. **P0 — CI:** Type Check → Unit Tests → Production Build → API/Integration Tests ধারাবাহিকভাবে চালিয়ে Evidence রাখা।
3. **P0 — Admin Worker/Shop Create:** সব Location Field Parse/Validate এবং Admin Create/Edit Flow পরীক্ষা।
4. **P0 — Session Persistence:** HttpOnly Cookie Session, Refresh ও Preview Restart/Redeploy-এর পর Authentication যাচাই।
5. **P1 — Pending Review ও Admin CRUD:** Inbox, Auto Reviewer Assignment, Super Admin Manual Assignment, Approve/Reject/Return এবং পূর্ণ Profile Edit পরীক্ষা।
6. **P1 — Location Cascade:** Customer Registration ও Admin Form-এ একই Cascade, Parent Search ও Location CRUD।
7. **P1 — Map:** Leaflet/OSM Interactive Map, Address Geocoding, Marker/List Sync, Fullscreen ও GPS-off Test।
8. **P1 — Quotation:** পৃথক Line Item এবং PDF/Print-এ Item Row, Revision ও Customer Decision Test।
9. **P1 — Multiple Contact:** Type, Primary, Duplicate Prevention, Edit/Delete, Call ও WhatsApp।
10. **P1 — Mobile Image Upload:** Android File Manager/Gallery ও Camera—দুই পথ বাস্তব ডিভাইসে পরীক্ষা।
11. **P2 — Persistence Reliability:** Neon Write Queue Error Recovery, Concurrent Write ও Restart Persistence Test।
12. **P2 — Full Regression:** Customer, Provider, Worker, Shop, Admin, Super Admin, Booking, Quotation, Contact, Map ও AI Assistant-এর প্রধান Button/Route/Modal পরীক্ষা।

### ৩০.৫ Release Completion Gate

- [ ] প্রতিটি Requirement-এর Code/Database/API/UI/Authorization/Test Evidence আছে।
- [ ] TypeScript Check সফল।
- [ ] Unit Tests সফল।
- [ ] Production Build সফল।
- [ ] API/Integration Tests সফল।
- [ ] Pending Review ও Admin CRUD বাস্তব Preview Data দিয়ে সফল।
- [ ] Customer ও Admin Location Cascade সফল।
- [ ] Session Refresh ও Preview Restart Persistence সফল।
- [ ] Map ও Android Image Picker বাস্তব ডিভাইসে সফল।
- [ ] Quotation পৃথক Line Item-সহ PDF/Print-এ সঠিক।
- [ ] Multiple Contact Number CRUD ও Call/WhatsApp সফল।
- [ ] Render Preview Live Commit SHA অনুমোদিত Preview Commit-এর সঙ্গে মেলে।
- [ ] Production ও PRINT CHARU অপরিবর্তিত।
- [ ] অসম্পূর্ণতা স্পষ্টভাবে Pending হিসেবে রিপোর্ট করা হয়েছে।

**Release Status Rule:** ২০২৬-১২-০৩ Audit অনুযায়ী Render Preview Deploy live হলেও TypeScript Check Failed এবং Unit Test/Production Build CI-তে চালানো হয়নি। তাই এই পর্যায়ে সফটওয়্যার Fully Verified বা Release Complete নয়।

---

## ৩১. AI Service Search ও Map Location Correction — ২০২৬-১২-০৩

- CNG/সিএনজি/Driver/ড্রাইভার/চালক শব্দকে Service Search Intent হিসেবে শনাক্ত করতে হবে; সক্রিয় Category Slug-এ সরাসরি “CNG” না থাকলেও Provider Name, Skills, Bio ও সংশ্লিষ্ট Category Text-এ মিল খুঁজতে হবে।
- সেবা বোঝা গেলে এলাকা উল্লেখ না থাকলেও প্রথমে পুরো অনুমোদিত Provider Directory-তে যাচাইকৃত ফল খুঁজতে হবে; এলাকা না থাকাকে স্বয়ংক্রিয়ভাবে Search Blocker করা যাবে না। এলাকা দিলে সেই Location Scope প্রয়োগ হবে।
- Gemini Model-এর Intent Extraction fallback deterministic intent-কে মুছে দিতে পারবে না; fallback-এ শনাক্ত Category/Transport Intent ও Location অকারণে বাদ দেওয়া যাবে না।
- AI Search Result-এর Provider Card নির্বাচন করলে Marketplace Discover Map View খুলবে, নির্বাচিত Provider-এর Marker/Location Focus হবে এবং Profile/Booking Map Panel থেকে খোলা যাবে।
- Map-এ OpenStreetMap Tiles ও Leaflet Interactive Map, Provider Markers, List↔Marker Sync, Zoom/Pan, Fullscreen ও Attribution থাকতে হবে। Leaflet CDN/Tile Load ব্যর্থ হলে স্পষ্ট fallback/error দেখাতে হবে।
- Provider-এর GPS Coordinate না থাকলে তার Saved Bangladesh Location Hierarchy থেকে Area-level Coordinate resolve করা যাবে; সেটিকে আনুমানিক এলাকা হিসেবে Label করতে হবে, Exact GPS হিসেবে নয়।
- পুরোনো ভুল Default Dhaka Coordinate (23.8103, 90.4125) কোনো ভিন্ন জেলার Provider-কে ভুলভাবে দেখালে Provider-এর Saved Location Hierarchy-এর Area Coordinate অগ্রাধিকার পাবে।
- Provider-এর কোনো নির্ভরযোগ্য Coordinate/Location পাওয়া না গেলে 0,0, Dhaka বা অনুমান করা Driver Location দেখানো যাবে না; Map-এ Coordinate Missing বলে জানাতে হবে এবং Admin/Provider-কে Location Correction করতে হবে।
- নতুন Provider Create-এ অনির্বাচিত/অকার্যকর Location-এর বদলে db.locations[0] বা Dhaka/Chattogram hardcoded Coordinate বসানো যাবে না। Valid selected Location থাকলে তার Area Coordinate ব্যবহার হবে; না থাকলে Coordinate Unknown থাকবে।
- AI-কে কেবল বাস্তব Database-এ থাকা Verified Provider দেখাতে হবে। CNG Driver না থাকলে কোনো কাল্পনিক Driver/Pin তৈরি করা যাবে না; কোন এলাকায়/কোন তথ্য দিয়ে অনুসন্ধান বিস্তৃত করা যায় তা স্পষ্টভাবে জানাতে হবে।
- [ ] “CNG driver” ও “সিএনজি চালক” বাংলা/ইংরেজি/Banglish অনুসন্ধান Category/Skills/Name থেকে শনাক্ত হয়।
- [ ] এলাকা ছাড়া CNG অনুসন্ধানে verified Directory Search হয়; এলাকা থাকলে Location Scope সঠিক হয়।
- [ ] AI Result নির্বাচন করলে Discover Map খোলে এবং সঠিক Provider Marker Focus হয়।
- [ ] একাধিক Provider থাকলে সব Valid Marker ও List Item Sync হয়।
- [ ] GPS বন্ধ থাকলেও saved location hierarchy থেকে Area-level Marker আসে।
- [ ] Legacy Dhaka default coordinate ভুল জেলার Provider-কে Dhaka-তে দেখায় না।
- [ ] Invalid/Unknown Coordinate হলে ভুল Marker না দেখিয়ে Missing Location সতর্কতা দেখায়।
- [ ] Leaflet/OSM Tile, Zoom, Pan, Fullscreen, Attribution ও Mobile Map পরীক্ষা সফল।
- [ ] কোনো Verified CNG Driver Database-এ না থাকলে AI স্পষ্টভাবে “পাওয়া যায়নি” জানায়; Fake Result নয়।

---

## ৩২. Master Requirements Update — ২০২৬-১১-১৫ থেকে ২০২৬-১২-০৪

এই অংশে ২০২৬-১১-১৫ থেকে ২০২৬-১২-০৪ পর্যন্ত কথোপকথন/প্রকল্প-রেকর্ড থেকে উদ্ধারযোগ্য SEBA BONDHU CHARU চাহিদা, সাম্প্রতিক সিদ্ধান্ত এবং বাস্তবায়ন-অবস্থা একত্র করা হলো। আগের Master Requirements-এর কোনো শর্ত বাতিল নয়; এই অংশটি সংযোজন হিসেবে গণ্য হবে।

### ৩২.১ ঐতিহাসিক রেকর্ডের নির্ভুলতা

- ২০২৬-১১-১৫ থেকে ২০২৬-১১-২৯ সময়ের সম্পূর্ণ তারিখভিত্তিক কথোপকথন/চাহিদা-তালিকা বর্তমানে উদ্ধারযোগ্য নয়। এই সময়ের জন্য অনুমানভিত্তিক কোনো চাহিদাকে ব্যবহারকারীর নিশ্চিত পুরোনো নির্দেশ হিসেবে চিহ্নিত করা যাবে না।
- ২০২৬-১১-৩০ থেকে ২০২৬-১২-০৪ পর্যন্ত নিচে উল্লেখিত বিষয়গুলো সাম্প্রতিক প্রকল্প-রেকর্ডে পাওয়া চাহিদা/সিদ্ধান্তের সারাংশ।
- ২০২৬-১১-১৫-এর আগের PRINT CHARU বা অন্য CHARU AI Agent প্রকল্পের শর্ত SEBA BONDHU CHARU-এর Requirements হিসেবে কপি করা যাবে না।
- কোনো ফিচার README-তে Requirement হিসেবে লেখা থাকলেই সেটি Implemented বা Tested বলে গণ্য হবে না। প্রতিটি ফিচারের অবস্থা Code / CI / Render Live / Device Tested—এই পৃথক প্রমাণে নির্ধারণ করতে হবে।

### ৩২.২ ২০২৬-১১-৩০ — Marketplace, Location, Map ও Booking Requirements

- বাংলাদেশভিত্তিক Home Service ও Shop Service Marketplace: গ্রাহক সেবা ও এলাকা অনুযায়ী Worker/Shop/Provider খুঁজবেন; Provider Profile-এ ছবি, Call, Quote, Service Mode, Skills, Price ও Schedule থাকবে।
- Customer Registration এবং Admin-এর Worker/Shop Create/Edit Form-এ একই ধারাবাহিক Location Cascade বাধ্যতামূলক: Division → District → Upazila/Thana/City Corporation → Union/Municipality/Ward → Village → Detailed Address। Parent নির্বাচন না হওয়া পর্যন্ত Child Selector ফাঁকা/Disabled থাকবে; Parent পরিবর্তনে অসামঞ্জস্যপূর্ণ Child Value Reset হবে।
- অপ্রয়োজনীয় Combined Area Selector বা Customer Registration-এ অনুরোধবিহীন Post Office Field যোগ করা যাবে না। Saved Location Hierarchy-র প্রতিটি Field সঠিকভাবে Parse, Validate, Save ও Edit করতে হবে।
- Location Search-এ Parent এবং Child Location Name/Type/Code দিয়ে খোঁজার সুবিধা এবং পুরোনো Location-এর সব Field Edit করতে হবে।
- Map হবে পূর্ণ Interactive OpenStreetMap/Leaflet ভিত্তিক; Zoom, Pan, Fullscreen, Attribution, Provider Marker, Worker/Shop পার্থক্য, Result List↔Marker Sync, GPS ও Saved Address-based Geocoding সমর্থন করতে হবে।
- Provider GPS বন্ধ বা Coordinate অনুপস্থিত থাকলে নির্ভরযোগ্য Saved Address/Location Hierarchy থেকে Area-level অবস্থান নির্ধারণের চেষ্টা করতে হবে এবং আনুমানিক অবস্থানকে Exact GPS হিসেবে দেখানো যাবে না। Geocoding ব্যর্থ হলে 0,0 বা ভুল Default Coordinate নয়; Location Missing/Correction দেখাতে হবে।
- Booking, Quotation ও Work Progress পরস্পর সংযুক্ত থাকবে। Quotation-এ একাধিক স্বতন্ত্র Line Item যোগ/অপসারণ, প্রতিটি Item-এর পরিমাণ/একক/দর/মোট, Subtotal ও Grand Total, Revision, PDF Download ও Print থাকতে হবে।
- AC & Refrigeration-সহ Category-তে Icon-এর পরিবর্তে/সঙ্গে Category Image Upload, Preview, Replace ও Remove সুবিধা থাকতে হবে।

### ৩২.৩ ২০২৬-১২-০১ — Preview Release ও Data Safety

- কাজের একমাত্র লক্ষ্য Repository: `sayeeda3385/---SEBA-BONDHU-CHARU-`; নির্ধারিত Preview Branch: `fix/preview-map-category-booking-security-audit-2026-12-01`।
- Preview URL: https://seba-bondhu-charu-preview.onrender.com।
- Production, Production Database, PRINT CHARU এবং অন্য Preview Environment-এ কোনো পরিবর্তন করা যাবে না।
- Preview-তে বিদ্যমান User, Provider, Worker, Shop, Booking, Quotation, Location ও অন্যান্য Data অক্ষত রাখতে হবে। Destructive Migration/Restore/Seed/Reset-এর আগে স্পষ্ট অনুমোদন ও Recovery Backup আবশ্যক।
- GitHub Commit, CI Success, Render Deploy Live এবং Browser/Android Device Acceptance—চারটি আলাদা Release Evidence হিসেবে রিপোর্ট করতে হবে।

### ৩২.৪ ২০২৬-১২-০২ — Admin Control ও Workflow Requirements

- Module Management: কোন Module চালু/বন্ধ থাকবে এবং কোন Role কী Permission পাবে—UI ও Server/API উভয় স্তরে Enforce করতে হবে।
- Notification Centre: নতুন Booking, Message, Complaint, Review ও প্রয়োজনীয় Workflow Event-এর Notification/Inbox।
- Backup & Restore: Super Admin-নিয়ন্ত্রিত নিরাপদ Export/Backup/Restore; Restore-এর আগে Safety Backup; Format/Version/Required Collection/Unique ID/Role/Super Admin/Location/Provider/AI Config/Permission Validation; Restore-এর পরে পুরোনো Session বাতিল করে পুনরায় Login।
- Branch Editor: JSON না লিখে Form-এ Branch/Staff/Address/Hours/Location/Coordinates যোগ ও সম্পাদনা; Server-side Validation ও সীমা প্রয়োগ।
- AI Management: Gemini Configuration, Key Configured Status (Secret প্রকাশ নয়), Model/Fallback, Usage/Budget, Enable/Disable, Creator Knowledge Base ও Test। Super Admin-only পরিবর্তন Server-side-এও রক্ষা করতে হবে।
- Booking Workflow: Booking গ্রহণ/প্রত্যাখ্যান, Quotation, Work Progress, Status ও Notification।
- Pending Review Inbox-এ Pending Provider/Shop/Worker সঠিকভাবে দৃশ্যমান হবে। Reviewer Assignment, Approve/Reject/Return/Verification এবং Review History থাকবে।
- Admin/Creator-এর অনুমোদিত Role অনুযায়ী Customer, Worker, Person, Shop ও Provider-এর সম্পূর্ণ Profile Edit/Status Management করতে হবে; Unauthorized User অন্যের Profile পরিবর্তন করতে পারবেন না।
- Creator/Super Admin-এর জন্য আধুনিক, Mobile-friendly Admin Control Center এবং স্পষ্ট Action Button—View/Edit/Activate/Deactivate/Archive/Restore।
- Provider/Worker/Shop-এর Unique Visible ID, Duplicate Mobile Prevention এবং Location ID Validation বজায় রাখতে হবে।
- Notification, Review ও Booking-এর গুরুত্বপূর্ণ Action Audit Log-এ Actor, Target, Action, Timestamp ও Result-সহ সংরক্ষণ করতে হবে।

### ৩২.৫ ২০২৬-১২-০৩ — Support, AI Search ও Quality Requirements

- “যোগাযোগ ও সহায়তা” পেজ থেকে ব্যবহারকারী Creator/Software Support-এর সঙ্গে সরাসরি Phone Call ও WhatsApp-এ যোগাযোগ করতে পারবেন; Creator-এর ছবি, পরিচিতি ও প্রয়োজনীয় যোগাযোগের তথ্য প্রদর্শিত হবে।
- Support Page-এ Technical Issue/Update Request জমা, Ticket Lookup এবং Reply Workflow থাকলে তা নিরাপদে Role-protected করতে হবে।
- AI Assistant-এর পরিচয় হবে “সেবা বন্ধু (চারু) সহকারী”; বাংলা/ইংরেজি প্রশ্ন বোঝা, প্রাসঙ্গিক Knowledge Base ব্যবহার, বাস্তব Provider Directory Search এবং Service/Location Intent শনাক্ত করতে হবে।
- CNG/সিএনজি/Driver/চালকসহ বাংলা, ইংরেজি ও Banglish Service Query-তে Category/Name/Skills/Bio-তে অনুসন্ধান করতে হবে। এলাকা না দিলে উপযুক্ত বিস্তৃত Directory Search; এলাকা দিলে Location Scope প্রয়োগ হবে।
- AI কেবল বাস্তব Database-এর তথ্য দেখাবে; Provider না থাকলে স্পষ্টভাবে “পাওয়া যায়নি” জানাবে, কোনো কাল্পনিক Provider/Driver/Map Pin তৈরি করবে না।
- AI Search Result থেকে Provider নির্বাচন করলে সংশ্লিষ্ট Provider Profile ও Map Marker Focus করতে হবে।
- Gemini Key অনুপস্থিত হলে নির্দিষ্ট Configuration Error/Setup Guidance দেখাতে হবে; Secret Key কখনো Client/UI/Log-এ প্রকাশ করা যাবে না।
- Fuzzy FAQ Match দিয়ে প্রশ্নের সঙ্গে সম্পর্কহীন canned Answer সরাসরি ফেরত দেওয়া যাবে না; প্রাসঙ্গিক FAQ/Knowledge-কে AI Context হিসেবে ব্যবহার করতে হবে।
- সব Page, Route, Modal, Form, Button, API, Session, Role Permission, Data Persistence ও Regression Test-এর জন্য Evidence-সহ QA করতে হবে। শুধু Build Success-কে Full QA বলা যাবে না।

### ৩২.৬ ২০২৬-১২-০৪ — Landing Page, App Home ও Brand Logo Image Management

**ধারণাগত পার্থক্য**
- Public Landing Page Banner: Login-এর আগে Public Landing Page-এ প্রদর্শিত বড় Banner Image।
- Logged-in App Homepage Banner: Login-এর পরে App Home Screen-এ প্রদর্শিত বড় Banner Image।
- App Brand Logo: অ্যাপের পরিচিতিমূলক Logo; Banner Image থেকে স্বতন্ত্র Asset/Setting।
- Public Landing Page ও Logged-in Homepage-এ একই Banner Image প্রদর্শনের সিদ্ধান্ত থাকবে; তবে দুই স্থানে পৃথক Control/Action থাকবে। উভয় Control একই Shared Banner Setting-এ Save করবে, ফলে যেকোনো এক জায়গা থেকে পরিবর্তন করলে দুই পেজেই একই নতুন ছবি দেখা যাবে।
- App Brand Logo সম্পূর্ণ পৃথক Setting/Asset হবে; Banner পরিবর্তনে Logo বদলাবে না এবং Logo পরিবর্তনে Banner বদলাবে না।

**প্রয়োজনীয় UI Control**
- Public Landing Page Image Control: Current Preview, Choose/Change Image, Camera, Save এবং Reset/Default Action।
- Logged-in Homepage Image Control: Current Preview, Choose/Change Image, Camera, Save এবং Reset/Default Action।
- App Brand Logo Control: Edit/Change, Choose from Gallery/File Manager, Camera, Preview, Save এবং Delete/Restore Default Action।
- প্রতিটি Control-এর Label, Preview ও Success/Error Message স্পষ্ট বাংলা ভাষায় থাকবে; Mobile Screen-এ Button/Preview কাটা যাবে না।
- Creator/Super Admin ছাড়া অন্য Role এই Global Brand Asset পরিবর্তন করতে পারবেন না; Server-side Authorization বাধ্যতামূলক।

**Image Upload ও Processing**
- Supported Original Formats: JPG/JPEG, PNG, WEBP এবং HEIC।
- Original Image-এর সর্বোচ্চ Upload Size: ১২ MB। এর বেশি হলে Upload-এর আগে স্পষ্ট Validation Message দিতে হবে।
- File Manager/Gallery Picker এবং Camera Capture—দুই পথই Mobile-এ সমর্থিত হতে হবে।
- Banner Image Upload-এর আগে স্বয়ংক্রিয়ভাবে Screen-fit Banner Output তৈরি করতে হবে; Target Maximum Width ১৬০০px, Aspect Ratio/Composition বজায় রেখে উপযুক্ত Crop/Resize ও Compression করতে হবে।
- Original ও Processed Image-এর Format/MIME Type যাচাই, Decode Failure, Unsupported HEIC Decoder, Permission Denial, Empty File, Network/Storage Error এবং Retry Handle করতে হবে।
- Logo-এর জন্য Banner-এর ১৬০০px Crop Rule অন্ধভাবে প্রয়োগ করা যাবে না; Logo-এর Aspect Ratio/Transparency বজায় রেখে আলাদা Optimized Output তৈরি করতে হবে।
- Save সম্পন্ন না হওয়া পর্যন্ত পুরোনো Live Image/Logo অক্ষত থাকবে; সফল Save-এর পর Public Landing ও Logged-in Homepage-এর Shared Banner একই নতুন Asset ব্যবহার করবে।
- Delete করলে App Logo-এর ক্ষেত্রে নিরাপদ Default Logo/Placeholder Restore হবে; Broken Image বা ফাঁকা Branding রাখা যাবে না।
- Asset Update-এর পরে Cache/Preview Refresh এবং Public/Authenticated View-এ একই Version প্রদর্শন নিশ্চিত করতে হবে।
- Upload Security: MIME/Extension/Actual Decode Validation, Size Limit, Authorization, Safe Storage Path এবং Untrusted File Handling আবশ্যক।

**বাস্তব Acceptance Test**
- [ ] Landing Page Control থেকে ছবি Save করলে Public Landing ও Logged-in Homepage—দুই জায়গাতেই একই ছবি দেখা যায়।
- [ ] Homepage Control থেকে ছবি Save করলেও Public Landing ও Logged-in Homepage—দুই জায়গাতেই একই ছবি দেখা যায়।
- [ ] App Logo Edit/Save করলে শুধু Logo বদলায়; Banner অপরিবর্তিত থাকে।
- [ ] App Logo Delete করলে Default Logo/Placeholder নিরাপদে ফিরে আসে।
- [ ] Android File Manager/Gallery থেকে JPG, PNG, WEBP এবং সমর্থিত HEIC নির্বাচন ও Save সফল।
- [ ] Android Camera দিয়ে ছবি তুলে Preview ও Save সফল।
- [ ] ১২ MB-এর বেশি File Reject হয়; ১২ MB বা কম বৈধ File Processing হয়।
- [ ] Banner ১৬০০px Target-এ Fit/Crop/Resize হয় এবং Mobile/Desktop-এ বিকৃত বা কাটা না গিয়ে সঠিকভাবে প্রদর্শিত হয়।
- [ ] Invalid MIME, Corrupt File, Permission Denial, HEIC Decode Failure ও Storage Failure-এ স্পষ্ট Error/Retry দেখা যায়।
- [ ] Unauthorized Role Image/Logo পরিবর্তন করতে পারে না।
- [ ] Save/Reload/Logout/Login-এর পর একই Saved Asset থাকে; Cache পুরোনো Asset দেখায় না।

### ৩২.৭ ২০২৬-১২-০৪ Image Controls-এর বাস্তবায়ন রেকর্ড

- Source Change: `src/components/AdminDashboard.tsx`-এ Landing Page ও Logged-in Homepage-এর জন্য পৃথক Label/Picker Panel যুক্ত হয়েছে; উভয়টি একই `sysConfig.heroImageUrl` Shared Setting ব্যবহার করে।
- App Brand Logo-এর পৃথক Control `sysConfig.appLogoUrl` ব্যবহার করে; Edit/Save/Delete/Default Reset Workflow পৃথক রাখা হয়েছে।
- Creator Portrait Picker-ও আলাদা Label/Control হিসেবে রাখা হয়েছে।
- Commit: `deb97c207ff3a47fee5e6cb14831a1929ed6ff3a`
- Commit Message: `Add separate landing, homepage and app logo image controls`
- Render Deploy ID: `dep-dc92ns0m7kps73fehu90`
- Render Deploy Status: `live` (২০২৬-১২-০৪, 02:57:49 UTC-তে Finished)।
- GitHub Actions Run: `47255453892` — Success; TypeScript, Unit Tests ও Production Build সফল।
- Preview URL: https://seba-bondhu-charu-preview.onrender.com।
- এই Source/CI/Render Evidence দিয়ে Controls যুক্ত ও Preview Deploy Live প্রমাণিত; কিন্তু Android-এর বাস্তব File Manager/Camera/HEIC Device Acceptance Test সম্পন্ন হয়েছে—এমন প্রমাণ নয়। সেই পরীক্ষাগুলো Release QA Checklist-এ Pending থাকবে।

### ৩২.৮ Historical Requirement Register — তারিখভিত্তিক সারাংশ

| সময়/তারিখ | উদ্ধারযোগ্য চাহিদা/সিদ্ধান্ত | প্রমাণের সীমা |
|---|---|---|
| ২০২৬-১১-১৫–২০২৬-১১-২৯ | পূর্ণ SEBA-নির্দিষ্ট তারিখভিত্তিক রেকর্ড উদ্ধার হয়নি | অনুমান করে Requirement Backdate করা যাবে না |
| ২০২৬-১১-৩০ | Marketplace, Location Cascade, Map, Booking/Quotation, Persistent Data ও Preview Safety-এর চাহিদা | বিস্তারিত Acceptance Criteria এই README-র পূর্ববর্তী Sections ও §৩২.২-এ সংরক্ষিত |
| ২০২৬-১২-০১ | নির্দিষ্ট Preview Repository/Branch-এ কাজ; Production ও PRINT CHARU অপরিবর্তিত রাখা | প্রতিটি Release-এ Commit/CI/Render Evidence আলাদা যাচাই করতে হবে |
| ২০২৬-১২-০২ | Module Management, Notification Centre, Backup & Restore, Branch Editor, AI Management, Booking Workflow, Pending Review ও Profile CRUD | Live Data ও Role-based End-to-End Acceptance প্রয়োজন |
| ২০২৬-১২-০৩ | Creator Contact/Support, AI Service Search, Map Location Accuracy এবং Gap Audit | Source-level/CI Evidence ও Device Acceptance আলাদা |
| ২০২৬-১২-০৪ | Landing/Home Banner ও App Logo-এর পৃথক Control, Gallery/File Manager, Camera, Format/Size/Resize Requirements | Commit/CI/Render Live নিশ্চিত; Android Device Acceptance Pending |

### ৩২.৯ Release Status & Pending Acceptance

- Image Controls-এর Source Commit, GitHub Actions Success এবং Render Deploy Live—যাচাইকৃত।
- Android Camera, Gallery/File Manager, HEIC Decode, ১২ MB Boundary, Image Crop/Resize Quality, Cache Refresh ও বিভিন্ন Screen Size-এ বাস্তব প্রদর্শন Device-level Test না হওয়া পর্যন্ত Pending থাকবে।
- Pending Review, Admin CRUD, Location Cascade, Interactive Map, Session Persistence, Quotation PDF/Print, Multiple Contact Number, Support Ticket ও AI Directory Search—প্রতিটি Workflow-এর Live Preview/Role-based Test Evidence আলাদাভাবে সংগ্রহ করতে হবে।
- ২০২৬-১২-০৩ Gap Audit-এ চিহ্নিত TypeScript/Runtime/Map/Persistence/Mobile QA Gap পরবর্তী CI ও Source Evidence দিয়ে সমাধান প্রমাণিত না হওয়া পর্যন্ত Open/Pending হিসেবে বিবেচিত হবে; পুরোনো Audit Status-কে নতুন সফল CI-এর সঙ্গে গুলিয়ে ফেলা যাবে না।
- Final Release Complete ঘোষণা করার আগে এই README-র প্রতিটি Acceptance Checklist-এর Pass/Fail/Pending Status, Test Date, Commit SHA এবং সংশ্লিষ্ট Evidence আপডেট করতে হবে।


---

## Registration & Profile Linking + Creator Private Notes Addendum (2026-12-05)

### ১. পরিচয় ও ID-এর পার্থক্য
- User ID হলো Login Account-এর স্থায়ী পরিচয়; Mobile Number + Password দিয়ে Login হবে। OTP সম্পূর্ণ নিষিদ্ধ থাকবে।
- Provider ID হলো Worker/Person/Shop/Service Profile-এর স্থায়ী পরিচয়; এটি User ID থেকে আলাদা।
- Admin/Creator Profile তৈরি করলেই Login Account তৈরি হয়েছে—এমন ধরে নেওয়া যাবে না। Profile শুরুতে unclaimed/pending_claim অবস্থায় থাকতে পারে।
- Profile Claim বা Ownership Transfer-এর সময় Provider ID অপরিবর্তিত ও কখনো পুনর্ব্যবহারযোগ্য নয়।

### ২. Registration & Profile Linking Workflow
1. Admin/Creator Worker/Person/Shop Profile তৈরি করবেন; Provider ID স্থায়ী থাকবে।
2. সংশ্লিষ্ট ব্যক্তি Mobile Number + Password দিয়ে Self Registration করবেন; একই normalized Mobile Number-এ দ্বিতীয় Login Account তৈরি করা যাবে না।
3. Registration-এর পরে একই normalized Mobile Number-সহ unclaimed Profile খুঁজতে হবে।
4. সম্ভাব্য Profile পাওয়া গেলে Claim Request দেখাতে হবে; শুধু নম্বর মিলে গেলেই Auto-Link নয়।
5. একাধিক Profile মিলে গেলে Manual Review ছাড়া কোনোটি Link করা যাবে না।
6. OTP দিয়ে Phone যাচাই হয় না; তাই শুধু নম্বর Ownership প্রমাণ নয়। Admin/Creator-এর যাচাই ও অনুমোদন আবশ্যক।
7. অনুমোদনের পরে বিদ্যমান Profile-এর userId নতুন Login Account-এ Link হবে; Provider ID, ছবি, ঠিকানা, Category, Skills, Booking, Quotation, Review, Rating, Map Coordinates ও Audit History অক্ষত থাকবে। Duplicate Profile তৈরি করা যাবে না।
8. Claim Pending/Approved/Rejected/Reopened/Ownership Transferred অবস্থা, সময়, সিদ্ধান্তদাতা ও কারণ সংরক্ষণ করতে হবে।
9. একই User একাধিক অনুমোদিত Shop/Worker Profile পরিচালনা করতে পারবেন; Provider ID আলাদা থাকবে।
10. Shared Phone, একাধিক শাখা, নম্বর পরিবর্তন/পুনর্ব্যবহার বা মালিকানা বিরোধে Auto Claim নিষিদ্ধ; Manual Review আবশ্যক।

### ৩. Duplicate Prevention & Ownership Security
- Registration, Admin-created account এবং Claim approval—সব পথে normalized phone uniqueness concurrency-safe হতে হবে।
- Existing Account থাকলে নতুন Account নয়; Login/Recovery এবং Claim Flow দেখাতে হবে।
- Client-supplied role/userId/ownerId/verified/approval status বিশ্বাস করা যাবে না; Server-side RBAC বাধ্যতামূলক।
- User নিজে Admin/Super Admin Role নিতে পারবেন না।
- Claim/Ownership Change Audit Log-এ থাকবে; Password, Session Token বা Private Note Content Log করা যাবে না।
- ব্যর্থ Claim-এর সমাধানে পুরোনো Profile বা সম্পর্কিত Data Delete/Duplicate করা যাবে না।

### ৪. Creator-এর একান্ত ব্যক্তিগত Notes / Documents
সফটওয়্যারে Creator-এর জন্য আলাদা **আমার ব্যক্তিগত নোট (Private Notes)** Workspace থাকবে—Shared Admin Notes, Notice বা Public File Manager থেকে সম্পূর্ণ আলাদা।

**ব্যবহার:** একাধিক Note তৈরি, দেখা, সার্চ, সম্পাদনা, লেখা সংযোজন/বিয়োজন, Save/Update এবং Delete; সর্বশেষ Update সময়; Delete Confirmation; বাংলা/ইংরেজি ও Mobile-friendly Editor।

**গোপনীয়তা:** প্রতিটি Note নির্দিষ্ট Creator Account-এর immutable ownerUserId-এর সঙ্গে যুক্ত থাকবে। কেবল সেই Owner Account Read/Create/Update/Delete করতে পারবে। অন্য Admin, অন্য Super Admin/Creator, Customer, Provider, Worker, Shop Owner, Staff বা Public User—কেউ দেখতে পারবে না। UI থেকে লুকানো যথেষ্ট নয়; প্রতিটি API Request-এ Server-side Owner Check এবং IDOR/BOLA Protection বাধ্যতামূলক।

Note Content Public/Marketplace Search, AI Context, Notification, Shared Dashboard API, Export, Application/Analytics/Audit Log-এ প্রকাশ করা যাবে না। Database/Backup-এ Content Encryption-at-Rest এবং TLS in transit বাধ্যতামূলক; Key কেবল Server Secret Store-এ থাকবে। Key অনুপস্থিত হলে Plaintext Fallback নয়। Delete করলে কেবল Owner-এর নির্বাচিত Note মুছবে; অন্য Data প্রভাবিত হবে না। Account Suspended/Deleted হলে অন্য Account-এ নীরবে Note Transfer নয়।

### ৫. Acceptance Tests
| ID | Test | Expected |
|---|---|---|
| RPL-001 | Duplicate normalized phone registration | Rejected |
| RPL-002 | Existing unclaimed profile match | Claim request; no auto-link |
| RPL-003 | Multiple matches/shared phone | Manual review |
| RPL-004 | Approved claim | Existing Provider ID/history preserved |
| RPL-005 | Unverified phone | Not ownership proof |
| RPL-006 | One account manages multiple profiles | Separate stable Provider IDs |
| PNOTE-001 | Owner CRUD | All operations work |
| PNOTE-002 | Different Admin/Super Admin | Denied |
| PNOTE-003 | Customer/provider/shop user | Denied |
| PNOTE-004 | IDOR via changed note ID | Denied; no content leak |
| PNOTE-005 | AI/search/log/notification leakage | No private content exposed |
| PNOTE-006 | Mobile save/reload | Saved content persists |
| PNOTE-007 | Encryption key absent | Fail closed; no plaintext write |
| PNOTE-008 | Owner deletes one note | Only selected owned note deleted |

### ৬. Implementation Status
README-তে Requirement থাকা মানেই বাস্তবায়ন PASS নয়। Preview-তে Server-side Authorization, Encryption, Persistence, Cross-role Isolation, IDOR, Mobile UI ও Reload/Restart পরীক্ষা করে Evidence-সহ PASS/FAIL/PARTIAL/NOT TESTED জানাতে হবে। Main/Production/PRINT CHARU অপরিবর্তিত থাকবে।

বিস্তারিত: [docs/REGISTRATION_PROFILE_LINKING_PRIVATE_NOTES_ADDENDUM_v1.0_BN.md](docs/REGISTRATION_PROFILE_LINKING_PRIVATE_NOTES_ADDENDUM_v1.0_BN.md)
