# সেবা বন্ধু চারু | SEBA BONDHU CHARU

> **Canonical Consolidated Master README — 2026-12-01**
>
> এই ফাইলটি Repository-এর ছয়টি Branch-এর Root README.md তুলনা করে প্রস্তুত করা একক Master Demand/README। তুলনায় পাওয়া ছয়টি সংস্করণের সব স্বতন্ত্র Requirement/বিষয়বস্তু এই Preview Branch-এর Canonical README-তে অন্তর্ভুক্ত আছে; পুনরাবৃত্ত বিষয় একাধিকবার না রেখে একত্র করা হয়েছে।
>
> **তুলনা করা Branch:** `main`, `feature/neon-persistent-storage-preview`, `phase-0-1-preview-foundation`, `fix/session-cookie-preview-2026-11-29`, `fix/preview-map-category-booking-security-audit-2026-12-01`, `sayeeda3385-patch-1`.
>
> **Source of Truth (এই পর্যায়ে):** `phase-0-1-preview-foundation/README.md`. অন্য পাঁচটি Branch-এর README এই মুহূর্তে পরিবর্তন করা হয়নি। এই Consolidation Commit শুধু Preview Branch-এ; এটি কোনো Application Feature Implementation বা Production Deployment নয়।
>
> **Preservation Note:** আগের Requirements, Marketplace Profile/Direct Call/Quotation, Persistent Database/Backup, In-App Quotation PDF/Print, Preview Status, 28–30 November Addendum এবং 165টি Consolidated Acceptance Requirement অক্ষত রাখা হয়েছে। 29 November-এর Deployment/Database Status অংশটি তারিখযুক্ত ঐতিহাসিক যাচাই; বর্তমান অবস্থা হিসেবে ধরে নেওয়া যাবে না। 180-item Audit Register-এর প্রতিটি মূল আইটেমের এক-এক করে Mapping এখনও আলাদা যাচাইসাপেক্ষ।
>
> **Safety:** OTP সম্পূর্ণ নিষিদ্ধ। Preview-first workflow বজায় থাকবে। Main Branch, Production Database, Production Secrets, Production Render Service, DNS বা Live Deployment এই পরিবর্তনে স্পর্শ করা হয়নি।

---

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

## ২৯. ২০২৬-১১-২৮ থেকে ২০২৬-১১-৩০ তারিখের সমন্বিত Master Demand Addendum

**উদ্দেশ্য:** ২৮, ২৯ ও ৩০ নভেম্বরের কথোপকথনে উত্থাপিত নতুন চাহিদা, রিপোর্ট করা সমস্যা, অডিট-ফাইন্ডিং এবং Preview যাচাইয়ের শর্তগুলো মূল Master Demand-এর সঙ্গে যুক্ত করা। শুধু চাহিদা লেখা হয়েছে বলে কোনো বিষয়কে Implemented/Completed ধরা যাবে না। প্রতিটি আইটেমের অবস্থা Code + API + Database + Permission + Test + Preview Evidence দিয়ে প্রমাণ করতে হবে।

### ২৯.১ Homepage, Map ও Location Discovery
1. Homepage-এর “ম্যাপ দেখুন” বাটনে ক্লিক করলে স্বয়ংসম্পূর্ণ, ব্যবহারযোগ্য Map View খুলতে হবে; শুধু বিচ্ছিন্ন/অসম্পূর্ণ Map frame নয়।
2. Map-এ বাস্তব Worker, Provider ও Shop-এর সঠিক অবস্থান এবং সঠিক Marker দেখাতে হবে।
3. Map-এ Zoom In/Out, Pan/Drag এবং প্রয়োজনীয় Map Navigation কাজ করতে হবে।
4. Map Marker ও পাশের Worker/Shop List একই Database Result ও Filter-এর সঙ্গে Sync থাকবে।
5. Marker নির্বাচন করলে সংশ্লিষ্ট Worker/Shop-এর সঠিক Profile/Details খুলবে।
6. Category অনুযায়ী Marker Icon/Color/Legend এবং প্রয়োজনীয় Filter থাকবে।
7. Map/List Toggle, Map Area Search এবং Location/Category Filter একসঙ্গে সঠিকভাবে কাজ করবে।
8. একাধিক Provider/Shop/Worker থাকলে সব প্রাসঙ্গিক ফলাফল Map-এ দেখাতে হবে; একটি নির্বাচিত Provider-এর Location দেখিয়ে সম্পূর্ণ Map দাবি করা যাবে না।
9. GPS Permission না থাকলে Manual Location Search এবং নির্বাচিত Location অনুযায়ী ফলাফল দেখাতে হবে।
10. Map Provider/API ব্যর্থ হলে পরিষ্কার Error/Retry এবং কার্যকর List View দিতে হবে।
11. Demo/Seed Location-কে বাস্তব যাচাইকৃত Location হিসেবে দেখানো যাবে না; Demo Data হলে স্পষ্টভাবে Demo হিসেবে চিহ্নিত করতে হবে।
12. Map-এর Location, Address, Coordinates ও Service Area বাস্তব Database Record-এর সঙ্গে সম্পর্কিত হতে হবে; অনুমানভিত্তিক Marker নয়।

### ২৯.২ Category, Subcategory, Service, Worker ও Shop Management
13. Admin অনুমোদিত Role থেকে Category, Subcategory, Service, Worker, Provider ও Shop-এর সব প্রাসঙ্গিক Field Add/Edit করতে পারবেন।
14. Category/Subcategory-এর বাংলা ও ইংরেজি নাম, Description, Icon, Image, Parent, Sort Order, Active/Inactive এবং Custom Field পরিচালনা করা যাবে।
15. Worker/Provider-এর নাম, মোবাইল, ছবি, পেশা, দক্ষতা, অভিজ্ঞতা, Service Area, Location, Availability, Price/Quotation ও Verification Status সম্পাদনা করা যাবে।
16. Shop-এর নাম, ধরন, Owner, যোগাযোগ, Address, Map Location, Opening Hours, Service, Branch, Staff এবং Gallery পরিচালনা করা যাবে।
17. Category, Worker, Provider ও Shop-এর জন্য ছবি/Logo/Cover/Gallery Upload, Replace এবং Remove/Archive ব্যবস্থা থাকতে হবে।
18. প্রতিটি Entity-তে Active/Inactive Status থাকবে; Inactive হলে Customer Search/Booking-এ নতুনভাবে দেখানো যাবে না, তবে পুরোনো Booking/History অক্ষত থাকবে।
19. Hard Delete-এর পরিবর্তে সংশ্লিষ্ট Booking/Quotation/Review/History থাকলে Archive/Soft Delete ব্যবহার করতে হবে।
20. Archive করা Record অনুমোদিত Admin পুনরায় Restore করতে পারবেন; Restore করলে আগের সম্পর্ক ও History অক্ষত থাকবে।
21. একই মোবাইল নম্বর/একই ব্যক্তি/একই Shop-এর Duplicate Record প্রতিরোধ করতে হবে; বিদ্যমান Record-এর সঙ্গে নিরাপদ Link/Merge Workflow থাকতে হবে।
22. Admin-created, Self-registered, Shop-linked এবং Independent Worker-এর পরিচয়/উৎস আলাদা করে সংরক্ষণ করতে হবে।
23. Verification না হওয়া ব্যক্তি/Shop-কে Verified Badge দেওয়া যাবে না; Verification Actor, সময় ও Evidence Log রাখতে হবে।
24. নতুন Category তৈরি/সম্পাদনা করলে সংশ্লিষ্ট Customer App, Search, Provider Profile, Shop Listing এবং Booking Form-এ তা সঠিকভাবে প্রতিফলিত হতে হবে।

### ২৯.৩ Booking, Quotation ও Work Progress
25. “আমার বুকিং” পেজে Booking, Quotation এবং Work Progress আলাদা Sub-page/Tab হিসেবে পাওয়া যাবে।
26. Quotation তৈরির সময় একাধিক Item/Description/Line Row যোগ, Edit, Remove এবং Reorder করার Button/Control থাকতে হবে।
27. Line Item Row বাড়ালে প্রতিটি Row-এর Description, Quantity, Unit, Unit Price, Labour/Material/Other Charge ও Line Total আলাদাভাবে সংরক্ষণ করতে হবে।
28. Quotation-এ Subtotal, Labour, Materials/Parts, Travel/Home Visit Charge, Discount, Tax (প্রযোজ্য হলে), Advance এবং Grand Total দেখাতে হবে।
29. প্রতিটি Line Item পরিবর্তনের সঙ্গে Total স্বয়ংক্রিয়ভাবে পুনর্গণনা হবে; Client পাঠানো Total Server-side-এ পুনরায় যাচাই করতে হবে।
30. Quotation Draft Save, Edit, Preview, Send এবং Revision History থাকতে হবে।
31. Sent Quotation নীরবে Overwrite/Delete করা যাবে না; সংশোধন করলে নতুন Revision তৈরি হবে এবং পুরোনো Version অক্ষত থাকবে।
32. Customer In-App Quotation Inbox-এ Quotation Number, Provider/Shop, তারিখ, Total, Validity ও Status দেখতে পারবেন।
33. Customer একই App-এ Quotation Details, সব Line Item, PDF View, Download এবং Print করতে পারবেন।
34. PDF-এ বাংলা/ইংরেজি Font, সঠিক Table/Amount/Total/Terms/Validity/Provider Details থাকতে হবে; PDF URL Private ও Ownership-checked হতে হবে।
35. Customer Accept/Reject করতে পারবেন; Reject-এর কারণ ঐচ্ছিকভাবে দেওয়া যাবে।
36. Customer Accept/Reject, Provider Send, Customer View, PDF Download/Print, Revision এবং Status Change-এর Timestamp/Actor/Audit History রাখতে হবে।
37. Booking/Quotation Status পরিবর্তন Server-side State Transition Rules দিয়ে নিয়ন্ত্রিত হবে।
38. Quotation Accept হলেই Advance/Payment শর্ত পূরণ হয়েছে ধরে নেওয়া যাবে না; প্রয়োজনীয় শর্ত পূরণ না হলে কাজ শুরু হয়েছে বলে দেখানো যাবে না।
39. Booking, Quotation এবং Work Progress-এর Customer/Provider/Shop/Worker View একই Server-side Record থেকে Sync হতে হবে।
40. অন্য Customer, অন্য Shop বা অন্য Provider-এর Booking/Quotation/PDF অনুমতি ছাড়া দেখা বা পরিবর্তন করা যাবে না।

### ২৯.৪ Provider, Shop, Worker, Admin ও Contact Management
41. Admin Dashboard থেকে Worker/Provider/Shop/Category/Location/Booking/Quotation/Complaint পরিচালনার পূর্ণ CRUD/Archive/Restore Workflow থাকতে হবে।
42. Admin যে কোনো Worker/Shop/Category/Location Record-এর প্রয়োজনীয় Field সম্পাদনা করতে পারবেন; প্রতিটি পরিবর্তন Audit Log-এ থাকবে।
43. Shop Owner কেবল নিজের Shop/Branch এবং অনুমোদিত Staff পরিচালনা করবেন।
44. Staff-এর Permission সীমিত ও Server-side-এ যাচাই করা হবে; Frontend Button লুকানো Authorization নয়।
45. Creator/Admin Contact Page-এর Contact Person, Mobile, Email, Address ও অন্যান্য যোগাযোগের তথ্য Add/Edit/Reorder/Activate/Deactivate/Archive করতে পারবেন।
46. Customer, Worker/Provider এবং Shop-এর Profile Photo/Logo/Cover/Gallery আলাদাভাবে Upload ও Update করতে হবে।
47. Profile থেকে Direct Call বাটন সংশ্লিষ্ট Mobile Number দিয়ে Device Dialer খুলবে।
48. Profile/Directory-তে শুধু বাস্তব Database Record দেখাতে হবে; Fake Rating, Fake Availability বা বানানো Provider নয়।

### ২৯.৫ Customer Care, Complaint ও AI Escalation
49. Customer Care Centre-কে সাধারণ Contact & Support পেজ থেকে পৃথক কার্যকর Module হিসেবে রাখতে হবে।
50. Customer Login ছাড়াই Name ও Mobile Number দিয়ে Complaint/Message জমা দিতে পারবেন; OTP বাধ্যতামূলক নয়।
51. Public Complaint Submission-এ Spam Protection, Rate Limit, Input Validation এবং নিরাপদ Ticket Access থাকতে হবে।
52. প্রতিটি Ticket-এ Unique Ticket Number, Customer Name, Mobile, Complaint, Attachment, Created Date/Time, Assigned Responder, Reply History এবং Status History থাকবে।
53. Customer নিজের Mobile/Ticket-এর মাধ্যমে নিরাপদে Complaint Status ও উত্তর দেখতে পারবেন; অন্যের Ticket দেখা যাবে না।
54. Admin/Shop Owner অনুমোদিত Scope অনুযায়ী Ticket, Answer, History এবং Status দেখতে পারবেন।
55. প্রতিটি উত্তর কে দিয়েছেন, কখন দিয়েছেন, কোন Role/Identity থেকে দিয়েছেন—তা সংরক্ষণ করতে হবে।
56. AI কেবল নির্ভরযোগ্য Knowledge Base/FAQ/Manual/Policy/Support Ticket তথ্যের ভিত্তিতে উত্তর দেবে।
57. AI নিশ্চিত না হলে অনুমান করে উত্তর না দিয়ে Human Support/Chief Product Intelligence Agent-এর কাছে Escalate করবে।
58. Escalation-এর সময় Ticket Context, Customer-এর তথ্য, পূর্ববর্তী AI Reply এবং Escalation Reason সংরক্ষণ করতে হবে।
59. AI উত্তর, Human Reply, Assignment, Escalation এবং Status Change-এর সম্পূর্ণ History রাখতে হবে।
60. Customer Care-এ বাংলা/ইংরেজি/মিশ্র ভাষা বুঝতে হবে এবং Customer-এর ভাষা অনুযায়ী উত্তর দিতে হবে।

### ২৯.৬ Authentication, Session, Refresh ও Logout
61. Authentication হবে Mobile Number + Password; OTP, Mock OTP, SMS OTP, Email OTP, OTP Provider বা OTP API তৈরি/ব্যবহার করা যাবে না।
62. Mobile Number Unique হতে হবে; Duplicate Registration প্রতিরোধ করতে হবে।
63. Password secure hashing-এ রাখতে হবে; Plain Text Password কখনো নয়।
64. Login, Refresh, Logout এবং Session Restore Browser Refresh, Tab Reload এবং স্বাভাবিক Navigation-এ নির্ভরযোগ্যভাবে কাজ করতে হবে।
65. বৈধ Session থাকা অবস্থায় শুধু Browser Refresh করলে ব্যবহারকারীকে অকারণে Logout করা যাবে না।
66. Refresh Token/Cookie-এর Secure, HttpOnly, SameSite, Path, Expiry এবং Rotation Policy সঠিক হতে হবে।
67. Logout করলে Server-side Session/Refresh Token বাতিল হবে; Logout-এর পরে Protected API Access বন্ধ হবে।
68. Expired/Invalid Session হলে পরিষ্কারভাবে Login-এ পাঠাতে হবে; Infinite Refresh Loop বা নীরব Failure নয়।
69. Frontend Auth State এবং Server Session State-এর অসামঞ্জস্য হলে নিরাপদ Recovery Flow থাকতে হবে।
70. OTP ছাড়া যাচাই না হওয়া নম্বরকে Unverified দেখাতে হবে; Verified হিসেবে দেখানো যাবে না।

### ২৯.৭ File, Image, Gallery ও Upload Management
71. Customer, Worker, Provider, Shop, Category এবং Complaint-এর জন্য প্রযোজ্য File/Image Upload কার্যকর করতে হবে।
72. Upload-এর আগে File Type, MIME Type, Size, Extension এবং Content Validation করতে হবে।
73. Unauthorized File Access, Path Traversal, Executable Upload এবং Public Guessable URL প্রতিরোধ করতে হবে।
74. Upload ব্যর্থ হলে স্পষ্ট Error/Retry দেখাতে হবে; ভাঙা বা খালি File Success নয়।
75. Image Preview, Replace, Remove/Archive এবং Gallery Ordering থাকতে হবে।
76. Uploaded File-এর Owner/Entity, Storage Key, MIME Type, Size, Checksum, Created Time ও Access Policy সংরক্ষণ করতে হবে।
77. Render-এর Ephemeral Local Filesystem-এ স্থায়ী Customer Upload রাখা যাবে না; Persistent Object Storage প্রয়োজন।
78. Profile/Shop/Category/Complaint-এর ছবি সংশ্লিষ্ট Record-এর সঙ্গে নিরাপদভাবে Link থাকতে হবে।

### ২৯.৮ Database, Persistence, Backup ও Data Integrity
79. Preview-তে বাস্তব PostgreSQL Connection সক্রিয় না থাকলে সেটিকে Persistent Database Integration বলা যাবে না।
80. DATABASE_URL অনুপস্থিত থাকলে Local JSON Fallback চালু আছে কি না স্পষ্টভাবে Report করতে হবে; ভুল করে JSON Mode-এ চলা ঠেকাতে Fail-safe Configuration থাকতে হবে।
81. Database Read/Write Round-trip প্রমাণ করতে হবে—API Write, Database Row/State Read-back এবং Restart-এর পর পুনরায় Read।
82. Render Restart/Redeploy-এর পর User, Profile, Shop, Worker, Booking, Quotation, Complaint, Contact এবং Audit Data অক্ষত থাকতে হবে।
83. Whole-state JSONB overwrite বা Last-Writer-Wins-এর কারণে Concurrent Update হারানোর ঝুঁকি পরীক্ষা ও প্রতিরোধ করতে হবে।
84. Concurrent Write-এ Lost Update/Overwrite/Partial State প্রতিরোধে Transaction, Locking বা উপযুক্ত Atomic Update ব্যবহার করতে হবে।
85. Startup-এ Auto-seed/Auto-location write যেন Existing User Data overwrite বা Duplicate তৈরি না করে।
86. Optional/Missing Field, Legacy Data এবং Schema Version পরিবর্তনে Backward Compatibility বজায় রাখতে হবে।
87. Migration-এর আগে Backup, Migration Plan, Rollback Plan এবং Preview Verification আবশ্যক।
88. Backup-এর Independent Copy এবং Restore Drill প্রমাণসহ পরীক্ষা করতে হবে।
89. Database Failure হলে API Fail-closed করবে; Empty Seed দিয়ে Existing Data overwrite করা যাবে না।
90. Data Mutation Success Response কেবল Database Commit সফল হওয়ার পরে দিতে হবে।
91. Audit Log, Booking, Quotation, Payment/Complaint History এবং User Ownership Data অক্ষত ও Queryable থাকতে হবে।
92. Database Migration Readiness শুধু Migration File থাকার ভিত্তিতে PASS নয়; বাস্তব Migration Execution ও Schema Verification প্রয়োজন।

### ২৯.৯ API, Security ও Authorization
93. সব Protected API-তে Authentication ও Server-side RBAC বাধ্যতামূলক।
94. Customer কেবল নিজের Profile, Booking, Quotation, Complaint ও File দেখতে/পরিবর্তন করতে পারবেন।
95. Provider/Worker কেবল নিজের বা অনুমোদিত Service Request/Booking/Quotation দেখতে পারবেন।
96. Shop Owner/Staff কেবল নিজের Shop/Branch-এর অনুমোদিত Data পরিচালনা করবেন।
97. Admin/Creator-এর Permission আলাদা ও সুস্পষ্ট হবে; সাধারণ User নিজে Role Escalate করতে পারবেন না।
98. ID Guessing, URL পরিবর্তন, Request Body Role Injection, Cross-tenant Access এবং Insecure Direct Object Reference পরীক্ষা করতে হবে।
99. সব Input Server-side Validate/Sanitize করতে হবে; Rate Limit ও Abuse Protection রাখতে হবে।
100. Secret/API Key Source Code, GitHub Repository বা Frontend Bundle-এ রাখা যাবে না; Secret অনুমোদিত Environment Secret Store-এ থাকবে।
101. CORS, Cookie, CSRF, Session, Security Headers, Error Handling এবং Logging নিরাপদভাবে কনফিগার করতে হবে।
102. Sensitive Data Log/Client Response-এ প্রকাশ করা যাবে না।
103. Admin/Creator-এর গুরুত্বপূর্ণ Action, Permission Change, Archive/Restore, Verification, Data Update এবং Login/Security Event Audit Log-এ রাখতে হবে।

### ২৯.১০ UI, Mobile Responsiveness ও Accessibility
104. Mobile-এ সব প্রধান Page/Panel Full-width এবং ব্যবহারযোগ্য হতে হবে; Horizontal Overflow বা কাটা Button/Text নয়।
105. Mobile Homepage-এ Notice/Announcement Marquee বা সমমানের Notice Strip সম্পূর্ণ প্রস্থে সঠিকভাবে দেখাতে হবে।
106. Booking, Quotation, Profile, Gallery, Map ও Admin Form ছোট স্ক্রিনে ব্যবহারযোগ্য হতে হবে।
107. Quotation-এর বহু Line Item-এর জন্য Add Row, Remove Row, Reorder এবং Total Calculation Control স্পষ্টভাবে দৃশ্যমান হতে হবে।
108. সব Form-এ Label, Required/Optional State, Validation Error এবং Save/Cancel/Retry Feedback থাকতে হবে।
109. Loading, Empty, Error, Offline এবং Success State আলাদাভাবে ডিজাইন করতে হবে।
110. বাংলা Font/Unicode, বাংলা ও ইংরেজি Search এবং দীর্ঘ Text/Address সঠিকভাবে প্রদর্শন করতে হবে।
111. Buttons, Modal, Dropdown, Tab, Map Toggle এবং Navigation বাস্তবে কাজ করতে হবে; Decorative/Inert Control নয়।
112. Keyboard Navigation, যথাযথ Contrast, Accessible Label এবং Touch Target বিবেচনা করতে হবে।

### ২৯.১১ AI Assistant ও Service Search
113. AI Assistant বাংলা, ইংরেজি ও Mixed Language বুঝবে এবং প্রয়োজন হলে একবারে একটি স্পষ্ট Clarifying Question করবে।
114. AI Service Suggestion বাস্তব Category/Service/Provider/Shop/Worker Database-এর ওপর ভিত্তি করে হবে।
115. AI Location অনুযায়ী Service Search করতে পারবে; GPS না থাকলে Manual Location ব্যবহার করবে।
116. AI কোনো Fake Worker, Shop, Price, Rating, Availability বা Booking Confirmation তৈরি করতে পারবে না।
117. AI-এর Confidence কম হলে অনুমান না করে Customer Care Ticket/Escalation তৈরি করবে।
118. AI-এর ব্যবহার, Error, Escalation, Provider Call এবং গুরুত্বপূর্ণ Action Log/Monitoring-এ থাকবে।
119. Gemini/অন্যান্য AI Provider-এর Secret Server-side থাকবে; Provider অনুপলব্ধ হলে graceful fallback ও স্পষ্ট Status দেখাতে হবে।
120. AI Customer-এর অনুমতি ছাড়া Booking Finalize, Payment বা গুরুত্বপূর্ণ Action সম্পন্ন করবে না।

### ২৯.১২ GitHub, Branch ও Source-of-Truth Management
121. Repository হবে sayeeda3385/---SEBA-BONDHU-CHARU-; অন্য নামের/পুরোনো Repository-তে ভুল করে পরিবর্তন করা যাবে না।
122. Render Preview-এর সংযুক্ত Branch phase-0-1-preview-foundation অক্ষত রাখতে হবে।
123. Main Master Demand-এর পরিবর্তন প্রথমে Preview Branch-এ হবে; main-এ অনুমতি ছাড়া Push/Merge নয়।
124. প্রতিটি Branch-এর Root README-তে একই Master Demand সংস্করণ রাখার লক্ষ্য থাকবে; Sync করার আগে Branch Difference ও Commit History পরীক্ষা করতে হবে।
125. README-এর আলাদা সংস্করণ থাকলে Authoritative Version স্পষ্ট করতে হবে; নীরবে ভিন্ন README দিয়ে পুরোনো চাহিদা হারানো যাবে না।
126. GitHub Update-এর আগে বর্তমান File SHA, Content Backup এবং Target Branch Head যাচাই করতে হবে।
127. Patch/Branch/PR-এর Source Commit, Changed Files, Ahead/Behind এবং Conflict Review ছাড়া Merge/Cherry-pick নয়।
128. Force Push, Branch Delete, Production Merge বা Unreviewed PR Merge নিষিদ্ধ; পৃথক স্পষ্ট অনুমতি প্রয়োজন।
129. Commit Message-এ কাজের উদ্দেশ্য ও Scope পরিষ্কারভাবে লিখতে হবে।
130. GitHub Sync-এর পরে File Content, Commit SHA, Branch Head এবং Render Auto Deploy Trigger যাচাই করতে হবে।

### ২৯.১৩ Render Preview, Build, Deployment ও Operations
131. এই পর্যায়ের সব বাস্তবায়ন seba-bondhu-charu-preview.onrender.com Preview Service-এ সীমাবদ্ধ থাকবে।
132. Render Project/Service-এর বিদ্যমান নাম পরিবর্তন করা যাবে না।
133. Render Preview Service-এর বর্তমান Repository/Branch/Auto Deploy Configuration অযথা পরিবর্তন করা যাবে না।
134. Deploy-এর আগে Dependency Install, Type Check/Lint, Build, Unit Test, API/Integration Test এবং Migration Review চালাতে হবে।
135. Deploy-এর পরে Health Check, Server Startup, Logs, Authentication, CRUD, Map, Booking, Quotation, Upload এবং Database Round-trip পরীক্ষা করতে হবে।
136. Render Restart/Redeploy-এর পর Auth Restore এবং Persistent Data Read-back পরীক্ষা করতে হবে।
137. Build/Deploy Failed হলে Error Log সংগ্রহ করে Root Cause ঠিক করতে হবে; সফল Deploy না হলে কাজ Complete নয়।
138. Render Free Plan/Sleep/Cold Start/Resource Limit থাকলে বাস্তব সীমাবদ্ধতা জানাতে হবে; Availability নিশ্চিত বলে দাবি করা যাবে না।
139. Render Ephemeral Filesystem-এ স্থায়ী Upload/Data রাখা যাবে না; Persistent Database ও Object Storage ব্যবহার করতে হবে।
140. Production Database, Production Secrets, Production Deploy, DNS/Live Cutover বা অন্য Production Service পরিবর্তন করা যাবে না।

### ২৯.১৪ Testing, Audit ও Acceptance Evidence
141. প্রতিটি Requirement-এর জন্য Unique ID, Category, Priority, Current Status, Test Case এবং Evidence Reference রাখতে হবে।
142. Status কেবল PASS, FAIL, PARTIAL অথবা NOT TESTED হবে; শুধু Code লেখা বা UI দেখা দিয়ে PASS নয়।
143. Build, Type Check, Unit, API, Integration, Security, E2E এবং Mobile/Browser Test আলাদা করে Report করতে হবে।
144. Map Test-এ Zoom/Pan, Marker Accuracy, Marker/List Sync, Category Filter, Manual Location ও Fallback পরীক্ষা করতে হবে।
145. Booking/Quotation Test-এ একাধিক Line Item, Calculation, Revision, PDF, Download/Print, Accept/Reject ও Ownership Isolation পরীক্ষা করতে হবে।
146. Authentication Test-এ Refresh, Session Restore, Logout, Expiry, Invalid Cookie, Duplicate Mobile এবং No-OTP Policy পরীক্ষা করতে হবে।
147. Persistence Test-এ API Write/Read, Database Row Evidence, Concurrent Update এবং Restart/Redeploy Persistence পরীক্ষা করতে হবে।
148. File Upload Test-এ Valid/Invalid Type, Size Limit, Unauthorized Access, Replace, Archive এবং Persistence পরীক্ষা করতে হবে।
149. Customer Care Test-এ Public Complaint, Spam/Rate Limit, Ticket Lookup, AI Confidence, Escalation এবং Human Reply History পরীক্ষা করতে হবে।
150. Security Test-এ Customer-to-Customer, Shop-to-Shop, Provider-to-Provider এবং Role Escalation/IDOR Access পরীক্ষা করতে হবে।
151. প্রতিটি Test Report-এ Test Date, Environment, Branch, Commit SHA, Deploy ID, Steps, Expected/Actual Result এবং Evidence থাকতে হবে।
152. অসম্পূর্ণ/ব্যর্থ Test লুকানো যাবে না; Known Issue ও Next Action লিখতে হবে।

### ২৯.১৫ কাজের অগ্রাধিকার ও নিরাপদ Change Control
153. প্রথমে Preview Source ও বর্তমান GitHub Branch-এর Backup/Commit SHA সংরক্ষণ করতে হবে।
154. Existing Requirement মুছে না দিয়ে Addendum/Revision হিসেবে নতুন চাহিদা যুক্ত করতে হবে।
155. একই বিষয়ের Duplicate Requirement একত্র করা যাবে, তবে কোনো শর্ত বা Acceptance Criteria বাদ দেওয়া যাবে না।
156. Reported Bug, New Feature Request, Audit Finding এবং Unverified Concern আলাদা Label করতে হবে।
157. প্রতিটি পরিবর্তনের আগে Scope, Affected Files, Database Impact, API Impact, Security Impact এবং Rollback Plan লিখতে হবে।
158. Database Migration/Schema Change-এর আগে Backup ও Rollback Plan আবশ্যক।
159. Preview Test সফল হওয়ার আগে Production-এ কোনো পরিবর্তন নয়।
160. Production বা Main Branch-এ কোনো Merge/Deploy কেবল পৃথক স্পষ্ট অনুমতির পরে করা যাবে।
161. User Data Delete/Reset/Overwrite করা যাবে না; Archive/Restore এবং Backup/Recovery Strategy থাকতে হবে।
162. কোনো কাজ সম্পন্ন বলার আগে GitHub Commit, Build/Test, Render Deploy এবং বাস্তব Preview Evidence মিলিয়ে দেখতে হবে।
163. একই কাজ একাধিক Branch-এ আলাদা করে প্রয়োগের আগে Branch Divergence/Conflict পরীক্ষা করতে হবে।
164. README/Master Demand-এ Requirement লেখা মানে সেটি বাস্তবায়িত হয়েছে—এমন দাবি করা যাবে না।
165. প্রতিটি কাজের শেষে কী পরিবর্তন হয়েছে, কোন Branch/Commit-এ হয়েছে, কী Test হয়েছে, কী বাকি এবং Production-এ কী অপরিবর্তিত আছে—বাংলায় রিপোর্ট দিতে হবে।

### ২৯.১৬ পূর্ববর্তী ১৮০-আইটেম Audit Register-এর ব্যবহার ও শ্রেণিবিন্যাস
২৮–৩০ নভেম্বরের কথোপকথনে প্রস্তুত ১৮০-আইটেম Register-কে এই Master Demand-এর Audit Baseline হিসেবে বিবেচনা করতে হবে। উপরের ১৬৫টি Consolidated Acceptance Requirement-এ পুনরাবৃত্ত বিষয় একত্র করা হয়েছে; এগুলো আগের ১৮০টি আইটেমের সঙ্গে এক-এক করে একই নম্বরের তালিকা নয়। পূর্ণ মূল ১৮০-আইটেম তালিকার প্রতিটি আইটেম পুনরুদ্ধার/ম্যাপ না হওয়া পর্যন্ত “১৮০/১৮০ README-তে হুবহু যুক্ত” দাবি করা যাবে না।

প্রতিটি মূল Audit Item-কে নিম্নলিখিত শ্রেণিতে চিহ্নিত করতে হবে:
- **BUG REPORTED:** ব্যবহারকারী বাস্তবে সমস্যা দেখেছেন/জানিয়েছেন; স্বাধীনভাবে Reproduce না হওয়া পর্যন্ত রিপোর্টেড Bug।
- **FEATURE REQUEST:** নতুন আচরণ/সুবিধা তৈরির চাহিদা।
- **AUDIT FINDING:** Source/Database/Deployment পরিদর্শনে পাওয়া কারিগরি ঝুঁকি বা ঘাটতি।
- **NOT VERIFIED:** পর্যাপ্ত প্রমাণ ছাড়া নিশ্চিত করা যায়নি।
- **PASS / FAIL / PARTIAL / NOT TESTED:** বাস্তব Test Evidence অনুযায়ী Implementation Status।

### ২৯.১৭ বর্তমান পরিবর্তনের নিরাপত্তা সীমা
- এই Master Demand Update শুধু phase-0-1-preview-foundation Branch-এর Documentation-এ প্রযোজ্য।
- main, Production Database, Production Secrets, Production Render Service, DNS বা Live Deployment পরিবর্তন করা যাবে না।
- OTP/Mock OTP/SMS OTP/Email OTP/OTP Provider/OTP API সম্পূর্ণ নিষিদ্ধই থাকবে।
- Existing README Requirements মুছে ফেলা যাবে না; এই Addendum শুধু নতুন সংযোজন।
- README পরিবর্তনের আগে মূল ফাইলের Backup রাখতে হবে।
- Documentation Commit হলেই Application Build/Deploy/Feature Implementation সম্পন্ন হয়েছে—এমন দাবি করা যাবে না।


---

## ৩০. Modern Upgrade Addendum v1.0 (2026-12-01)

নতুন Modern Upgrade পরিকল্পনাটি Master Demand-এর সঙ্গে তুলনা করে আলাদা বিস্তারিত Addendum হিসেবে যুক্ত করা হয়েছে:

**Document:** [docs/MODERN_UPGRADE_ADDENDUM_v1.0_BN.md](docs/MODERN_UPGRADE_ADDENDUM_v1.0_BN.md)

এই Addendum-এ নতুন/সম্প্রসারিত Requirement ID **MU-001 থেকে MU-039** পর্যন্ত সংরক্ষিত হয়েছে। এর মধ্যে Modern Homepage, Distance Sorting, Map/List Synchronization, Provider Schedule/Portfolio, Booking Calendar ও Time Slot, Concurrent Booking Protection, Reschedule Approval, Customer Completion Confirmation, Favorite, Emergency Service, Review Moderation, AI Voice Input, PWA, Realtime ও Notification Reliability অন্তর্ভুক্ত।

### ৩০.১ Existing Technology Stack অপরিবর্তিত রাখার বাধ্যতামূলক সিদ্ধান্ত

ব্যবহারকারীর স্পষ্ট নির্দেশ: **Supabase-এ স্থানান্তর করতে হবে না; বর্তমান প্রযুক্তি ও ডেটা যেখানে আছে সেখান থেকেই চলবে।**

- Supabase Auth, Supabase PostgreSQL, Supabase Storage বা Supabase Migration এই পরিকল্পনার অংশ নয়।
- বর্তমান Repository, Backend, Database, Authentication, Storage, API, AI Provider, Map Provider ও Render Preview setup যাচাই করে বিদ্যমান ব্যবস্থাই বজায় রাখতে হবে।
- Parent Master-এ নির্দিষ্ট Neon PostgreSQL + PostGIS, S3-compatible private storage, REST API, Gemini AI, Google Maps ও Render Preview-এর শর্ত প্রযোজ্য থাকবে, যতটুকু বর্তমান প্রকল্পে বাস্তবায়িত/নির্বাচিত।
- কোনো Technology Provider, Database, Auth, Storage, Hosting বা Environment পরিবর্তনের আগে পৃথক technical assessment ও ব্যবহারকারীর স্পষ্ট অনুমোদন বাধ্যতামূলক।
- OTP সম্পূর্ণ নিষিদ্ধ থাকবে; Mobile Number + Password authentication policy অপরিবর্তিত।
- Addendum যুক্ত হওয়া মানে Feature Implementation/Build/Deployment সম্পন্ন হওয়া নয়।

### ৩০.২ Implementation Safety

এই Addendum-এর বাস্তবায়নও Preview-first, backup-first ও test-evidence-based হবে। Main Branch, Production Database, Production Secrets, Production Render Service, DNS বা Live Deployment-এ পরিবর্তন করা যাবে না। প্রতিটি MU Requirement-এর PASS/FAIL/PARTIAL/NOT TESTED status ও evidence আলাদা করে রিপোর্ট করতে হবে।


---

## ৩১. Registration & Profile Linking + Creator Private Notes Addendum (2026-12-05)

এই Addendum-এ Admin/Creator কর্তৃক আগে থেকে তৈরি Provider/Worker/Shop Profile এবং পরবর্তীতে সংশ্লিষ্ট ব্যক্তির Self Registration-এর মধ্যে নিরাপদ সংযোগের নিয়ম, Duplicate Prevention এবং Creator-এর একান্ত ব্যক্তিগত নোটের Requirement নির্ধারণ করা হলো। আগের কোনো Requirement বাতিল বা প্রতিস্থাপন করা হচ্ছে না।

### ৩১.১ পরিচয় ও ID-এর পার্থক্য
- **User ID** হলো Login Account-এর স্থায়ী পরিচয়; Mobile Number + Password দিয়ে Login হবে। OTP সম্পূর্ণ নিষিদ্ধ থাকবে।
- **Provider ID** হলো Worker/Person/Shop/Service Profile-এর স্থায়ী পরিচয়। এটি Login User ID থেকে আলাদা।
- Admin/Creator কোনো Profile তৈরি করলেই তার জন্য স্বয়ংক্রিয় Login Account তৈরি হয়েছে—এমন ধরে নেওয়া যাবে না। Profile-টি শুরুতে unclaimed/pending_claim অবস্থায় থাকতে পারে এবং কোনো Login User-এর সঙ্গে Link নাও থাকতে পারে।
- Profile তৈরি, Claim বা Ownership Transfer-এর সময় Provider ID কখনো পরিবর্তন বা পুনর্ব্যবহার করা যাবে না।

### ৩১.২ Registration & Profile Linking Workflow
1. Admin/Creator প্রয়োজনীয় Worker/Person/Shop Profile তৈরি করবেন; Profile-এর নিজস্ব Provider ID থাকবে।
2. সংশ্লিষ্ট ব্যক্তি Mobile Number + Password দিয়ে Self Registration করবেন। একই normalized Mobile Number-এ দ্বিতীয় Login Account তৈরি করা যাবে না।
3. Registration-এর পরে সিস্টেম একই normalized Mobile Number-এর সঙ্গে মিলে এমন unclaimed Profile খুঁজবে।
4. সম্ভাব্য Profile পাওয়া গেলে ব্যবহারকারীকে Claim Request দেখাতে হবে; শুধু নম্বর মিলে গেলেই স্বয়ংক্রিয়ভাবে Link করা যাবে না।
5. একাধিক Profile মিলে গেলে কোনোটি অনুমান করে Link করা যাবে না; Admin/Creator Review Queue-তে পাঠাতে হবে।
6. Phone Number OTP দিয়ে যাচাই করা হয় না; তাই শুধু নম্বর মিলে গেলেই Ownership প্রমাণ হয় না। Claim-এর আগে Admin/Creator-এর যাচাই ও অনুমোদন আবশ্যক।
7. অনুমোদনের পরে বিদ্যমান Profile-এর userId নতুন Login Account-এর ID-তে Link হবে; Provider ID, ছবি, ঠিকানা, Category, Skills, Booking, Quotation, Review, Rating, Map Coordinates, Verification ও Audit History অক্ষত থাকবে। নতুন Duplicate Profile তৈরি করা যাবে না।
8. Claim Pending, Approved, Rejected, Reopened এবং Ownership Transferred—প্রতিটি অবস্থার সময়, সিদ্ধান্তদাতা ও কারণ সংরক্ষণ করতে হবে।
9. একই User Account একাধিক অনুমোদিত Shop/Worker Profile পরিচালনা করতে পারবে; প্রতিটি Profile-এর Provider ID আলাদা ও স্থায়ী থাকবে।
10. Shared Phone, একই নম্বরের একাধিক শাখা, নম্বর পরিবর্তন/পুনর্ব্যবহার বা বিরোধপূর্ণ মালিকানা থাকলে Auto Claim নিষিদ্ধ; Manual Review আবশ্যক।

### ৩১.৩ Duplicate Prevention ও Ownership Safeguards
- Mobile Number normalize করে Database-level unique constraint বা concurrency-safe uniqueness check প্রয়োগ করতে হবে।
- Registration, Admin-created account এবং Claim approval—সব পথেই duplicate check কার্যকর হতে হবে।
- Existing Account থাকলে নতুন Account নয়; নিরাপদ Login/Recovery এবং Profile Claim flow দেখাতে হবে।
- Profile ID ও User ID কখনো একই পরিচয় হিসেবে ব্যবহার করা যাবে না।
- Client request থেকে পাঠানো role, userId, ownerId, verified বা approval status বিশ্বাস করা যাবে না; Server-side authenticated identity ও RBAC দিয়ে নির্ধারণ করতে হবে।
- Customer/Provider নিজে নিজের Role Admin/Super Admin করতে পারবেন না।
- Claim/Ownership Change-এর আগে ও পরে Audit Log রাখতে হবে; Password, Session Token বা Private Note Content Audit Log-এ লেখা যাবে না।
- কোনো Claim/Link ব্যর্থ হলে আগের Profile/Booking/Quotation/Review/Data মুছে বা Duplicate করে সমাধান করা যাবে না।

### ৩১.৪ Creator-এর একান্ত ব্যক্তিগত Notes / Documents
সফটওয়্যারে Creator-এর জন্য আলাদা **আমার ব্যক্তিগত নোট (Private Notes)** Workspace যুক্ত করতে হবে। এটি সাধারণ Notice, Shared Documents, Admin Notes বা Public File Manager-এর অংশ হবে না।

**ব্যবহারযোগ্যতা**
- নতুন Note/Document তৈরি, শিরোনাম ও বিষয়বস্তু লেখা।
- Note দেখা, সম্পাদনা, সংযোজন, অংশ বাদ দেওয়া, Save/Update ও Delete।
- একাধিক Note তৈরি, তালিকা/সার্চ এবং সর্বশেষ Update-এর সময় দেখা।
- Save-এর আগে/পরে স্পষ্ট অবস্থা, Unsaved Changes সতর্কতা ও Delete Confirmation।
- মোবাইল-উপযোগী Editor; বাংলা ও ইংরেজি লেখা সমর্থন।

**একান্ত গোপনীয়তা ও অনুমতি**
- প্রতিটি Note নির্দিষ্ট Creator Account-এর immutable ownerUserId-এর সঙ্গে যুক্ত থাকবে।
- কেবল সেই Owner Creator Account Note List/Content Read, Create, Update ও Delete করতে পারবে। অন্য Admin, অন্য Super Admin/Creator, Customer, Provider, Worker, Shop Owner, Staff বা Public User—কেউ দেখতে বা পরিবর্তন করতে পারবে না।
- শুধু UI থেকে লুকানো যথেষ্ট নয়: প্রতিটি API Request-এ Server-side Authentication এবং Owner ID যাচাই বাধ্যতামূলক। ID অনুমান, Request Body পরিবর্তন বা Direct API Call দিয়েও অন্যের Note পড়া যাবে না।
- Note Content Public Search, Marketplace Search, AI Assistant Context, Notification, Shared Admin Dashboard, Export বা অন্য User API Response-এ প্রকাশ করা যাবে না।
- Note Content Application Log, Analytics Event বা Audit Log-এ রাখা যাবে না। Audit Log-এ কেবল Note ID, Action, Owner ও Timestamp-এর মতো ন্যূনতম Metadata রাখা যেতে পারে।
- Database/Backup-এ Note Content Encryption-at-Rest এবং TLS-সহ নিরাপদ পরিবহন নিশ্চিত করতে হবে; Encryption Key Source Code/GitHub-এ নয়, Server Secret Store-এ থাকবে। Key অনুপস্থিত থাকলে Plaintext Fallback করা যাবে না।
- Note Delete করলে সংশ্লিষ্ট Owner-এর Note মুছে যাবে; অন্য কোনো User-এর Note বা Marketplace Data প্রভাবিত হবে না।
- Creator Account Suspended/Deleted হলে অন্য Account-এ নীরবে Note Transfer করা যাবে না।

### ৩১.৫ Acceptance Tests
| ID | Acceptance Test | Expected Result |
|---|---|---|
| RPL-001 | একই normalized Mobile Number দিয়ে দ্বিতীয় Registration | Duplicate Account প্রত্যাখ্যাত |
| RPL-002 | আগে তৈরি Unclaimed Profile-এর একই নম্বর দিয়ে Registration | Claim Suggestion; Auto-Link নয় |
| RPL-003 | একাধিক সম্ভাব্য Profile | Manual Review; ভুল Profile Link নয় |
| RPL-004 | Claim Approval | Existing Provider ID ও সব সম্পর্কিত Data অক্ষত রেখে User ID Link |
| RPL-005 | Shared/Unverified Phone | শুধু নম্বরের ভিত্তিতে Ownership Approval নয় |
| RPL-006 | একই User-এর একাধিক অনুমোদিত Profile | পৃথক Provider ID-সহ সব Profile পরিচালনা সম্ভব |
| PNOTE-001 | Owner Note Create/Read/Update/Delete | Owner-এর জন্য সব CRUD কাজ করে |
| PNOTE-002 | অন্য Admin/Super Admin দিয়ে Note API Access | HTTP 403/404; কোনো Content প্রকাশ নয় |
| PNOTE-003 | Customer/Provider/Shop User দিয়ে Note API Access | HTTP 401/403; কোনো Content প্রকাশ নয় |
| PNOTE-004 | Note ID বদলে Direct API/IDOR চেষ্টা | Access Denied; অন্য Note অক্ষত |
| PNOTE-005 | AI/Search/Notification/Logs-এ Note Content খোঁজা | কোনো Private Content Leak নয় |
| PNOTE-006 | Mobile Editor, Save, Reload | Saved Content অক্ষত ও সম্পাদনাযোগ্য |
| PNOTE-007 | Encryption Secret অনুপস্থিত | নিরাপদ Error; Plaintext Save নয় |
| PNOTE-008 | Owner Delete | শুধু Owner-এর নির্বাচিত Note Delete |

### ৩১.৬ বাস্তবায়ন ও যাচাইয়ের সীমা
এই Requirement Documentation-এ যুক্ত হওয়া মানেই Registration Linking বা Private Notes UI/API বাস্তবায়িত হয়েছে—এমন নয়। বাস্তবায়নের পরে Server-side authorization, Database persistence, Encryption, IDOR, Cross-role isolation, Mobile UI এবং Reload/Restart persistence পরীক্ষা করে Evidence-সহ PASS/FAIL/PARTIAL/NOT TESTED জানাতে হবে। Preview-first নিয়ম বজায় থাকবে; Main/Production/PRINT CHARU পরিবর্তন করা যাবে না।

**বিস্তারিত Specification:** [docs/REGISTRATION_PROFILE_LINKING_PRIVATE_NOTES_ADDENDUM_v1.0_BN.md](docs/REGISTRATION_PROFILE_LINKING_PRIVATE_NOTES_ADDENDUM_v1.0_BN.md)


---

## ৩২. ৩০ নভেম্বর–৬ ডিসেম্বর ২০২৬: সমন্বিত নতুন ও স্পষ্টীকৃত মাস্টার রিকোয়ারমেন্ট

এই অধ্যায়ে ৩০ নভেম্বর থেকে ৬ ডিসেম্বর ২০২৬ পর্যন্ত Creator-এর দেওয়া নির্দেশনা, সংশোধন, ডেটা-সংক্রান্ত চাহিদা, UI/UX সমস্যা এবং Preview প্রকাশের শর্তগুলো পূর্ববর্তী ১–৩১ অধ্যায়ের সঙ্গে মিলিয়ে একত্র করা হয়েছে। আগের কোনো Requirement বাতিল না করে এই অধ্যায় সেগুলোকে আরও নির্দিষ্ট ও পরীক্ষাযোগ্য করে। একই বিষয়ে পুরোনো ও নতুন নির্দেশনার মধ্যে পার্থক্য থাকলে নতুন তারিখের স্পষ্ট নির্দেশনা প্রাধান্য পাবে; তবে OTP নিষিদ্ধ, Preview-first, Neon ব্যবহার এবং Production/PRINT CHARU অপরিবর্তিত রাখার মতো স্থায়ী সীমাবদ্ধতা বহাল থাকবে।

**গুরুত্বপূর্ণ:** নিচের সংখ্যা (২৭ ক্যাটাগরি, ২৭ প্রোফাইল, ৫৭১ অন্যান্য রেকর্ড, ৭৮ এন্ট্রি, ১৬ স্থানান্তর, ৪১৭ ও ৯৫ Pending) হলো Creator-এর দেওয়া Audit Scope/রেফারেন্স সংখ্যা। বাস্তব ডেটাবেসে বর্তমান সংখ্যা যাচাই না করে এগুলোকে বর্তমান Live Count বলা যাবে না। প্রতিটি Audit-এ সময়, Query/Filter, Unique ID এবং Before/After Count সংরক্ষণ করতে হবে।

### ৩২.১ Repository, Branch ও Change-Control নীতি

- Canonical Repository: `sayeeda3385/---SEBA-BONDHU-CHARU-`। একই নামে বা কাছাকাছি নামে অন্য Repository-কে অনুমান করে Source of Truth ধরা যাবে না।
- বর্তমান Preview কাজের লক্ষ্য Branch: `phase-0-1-preview-foundation`; Preview deployment-এর সঙ্গে সংযুক্ত Branch/Commit বাস্তবে যাচাই করতে হবে।
- **নতুন Branch-এর নিয়ম:** “প্রয়োজন হলে নতুন ব্রাঞ্চ তৈরি করে কাজ শেষ করে সাথে সাথে মার্জ এর কাজ সম্পন্ন করবে কিন্তু অপ্রয়োজনীয় কোন নতুন ব্রাঞ্চ তৈরি করা যাবে না”।
- অর্থাৎ, বিদ্যমান Preview Branch-এ নিরাপদে কাজ করা গেলে নতুন Branch তৈরি করা যাবে না। আলাদা কাজ সমান্তরালভাবে করা, ঝুঁকিপূর্ণ পরিবর্তন বিচ্ছিন্ন রাখা, অথবা Review/Testing-এর প্রয়োজন থাকলেই কেবল নতুন Branch তৈরি করা যাবে।
- নতুন Branch তৈরি করলে সেটিকে নির্দিষ্ট কাজ/উদ্দেশ্যসহ নাম দিতে হবে; কাজ সম্পন্ন, Review ও প্রয়োজনীয় Test পাস হওয়ার পর অযথা ফেলে না রেখে উপযুক্ত লক্ষ্য Branch-এ Merge/PR সম্পন্ন করতে হবে। Merge conflict হলে অন্ধভাবে Resolve বা Force Push নয়—দুই পাশের পরিবর্তন পর্যালোচনা করে সমাধান করতে হবে।
- Merge সম্পন্ন হওয়ার পর লক্ষ্য Branch-এর সর্বশেষ Commit, পরিবর্তিত File, Build/Test ফলাফল এবং Merge Status যাচাই করতে হবে। কাজ অসম্পূর্ণ বা Test ব্যর্থ হলে “সম্পন্ন” বলা যাবে না।
- অপ্রয়োজনীয় Branch, Duplicate Branch বা কেবল Branch সংখ্যা বাড়ানোর জন্য Branch তৈরি করা নিষিদ্ধ। কোনো Branch Delete করতে হলে সেটি আর প্রয়োজন নেই এবং কোনো অমার্জড কাজ নেই—এটি যাচাই করে অনুমোদিত Change-Control অনুসরণ করতে হবে।
- Main/Production Branch, Production Database/Service এবং PRINT CHARU Repository-তে এই Preview কাজের অংশ হিসেবে কোনো পরিবর্তন করা যাবে না। Creator-এর পৃথক স্পষ্ট অনুমোদন ছাড়া Production-এ Merge/Deploy নয়।
- README, Source Code, Database Schema, Deployment Configuration ও Test Evidence পরস্পরের সঙ্গে সামঞ্জস্যপূর্ণ রাখতে হবে। Documentation আপডেট মানেই Feature Implemented নয়।

### ৩২.২ বিদ্যমান ডেটা সংরক্ষণ: ২৭ ক্যাটাগরি, ২৭ প্রোফাইল ও ৫৭১ অন্যান্য রেকর্ড

- আগে হাতে/বিশেষভাবে যুক্ত করা ২৭টি Service Category এবং ২৭টি Provider/Shop/Person Profile-কে Protected Audit Set হিসেবে বিবেচনা করতে হবে।
- Preview Publish, Branch Merge, Migration, Seed, Import, Deduplication, Category Reassignment বা Data Cleanup-এর আগে ওই ২৭+২৭ রেকর্ডের Unique ID, নাম, ধরন, Category, Address, Latitude/Longitude, Status এবং সম্পর্কিত Reference-এর Snapshot/Export নিতে হবে।
- Publish/Update-এর পরে একই Unique ID দিয়ে Before/After মিলিয়ে নিশ্চিত করতে হবে—কোনো রেকর্ড Delete, Duplicate, Reset, Overwrite বা ভুল Category-তে স্থানান্তর হয়নি।
- ২৭টি Category ও ২৭টি Profile পুনরায় Seed করে Duplicate তৈরি করা যাবে না। Seed/Import অবশ্যই Idempotent হতে হবে; Unique ID/Stable Key/নিরাপদ Natural Key দিয়ে Existing Record শনাক্ত করতে হবে।
- উল্লিখিত ২৭+২৭ সেট বাদে বাকি ৫৭১টি রেকর্ড আলাদাভাবে Audit করতে হবে। Profile Type, Category, Subcategory, Service, Address Hierarchy, GPS Coordinates, Duplicate Status, Owner/Creator, Verification/Review Status এবং Data Source যাচাই করতে হবে।
- ৫৭১ সংখ্যাটিকে যাচাই ছাড়া মোট ডেটাবেস রেকর্ডের সংখ্যা বলা যাবে না; ২৭+২৭ সেটের সঙ্গে Overlap আছে কি না এবং Record/Category/Profile গণনার একক কী—তা Audit Report-এ স্পষ্ট করতে হবে।
- কোনো Data Cleanup-এ Delete-এর বদলে প্রয়োজনমতো Correct, Merge/Link, Archive বা Review Queue ব্যবহার করতে হবে। Audit Trail ছাড়া স্থায়ীভাবে ডেটা মুছে ফেলা যাবে না।
- Backup/Restore ও Preview Publish-এর আগে এবং পরে Record Count, Unique ID Set এবং সম্পর্কিত Foreign-Key/Reference Integrity পরীক্ষা বাধ্যতামূলক।

### ৩২.৩ ৭৮টি এন্ট্রি ও ১৬টি ভুল Category সংশোধন

- Creator-এর নির্দেশনায় উল্লেখিত ৭৮টি নতুন/পূর্ববর্তী এন্ট্রিকে একত্রে Audit করে সঠিক Profile Type এবং Service Category অনুযায়ী সাজাতে হবে।
- “অন্যান্য সেবা” Category-তে থাকা নির্দিষ্ট ১৬টি এন্ট্রি যাচাই করে প্রতিটির প্রকৃত সেবা অনুযায়ী যথাযথ বিদ্যমান Category/Subcategory-তে স্থানান্তর করতে হবে।
- প্রয়োজনীয় Category না থাকলে Category Builder দিয়ে নতুন Category/Subcategory তৈরি করতে হবে; একই অর্থের Duplicate Category তৈরি করা যাবে না।
- প্রতিটি স্থানান্তরের আগে/পরে Entry ID, পুরোনো Category, নতুন Category, সংশোধনের কারণ ও সময় সংরক্ষণ করতে হবে। Profile-এর Booking, Review, Favourite, Service, Owner এবং অন্য সম্পর্কিত Data অক্ষত রাখতে হবে।
- “৭৮টি” এবং “১৬টি” সেটের মধ্যে Overlap, Duplicate বা বাতিল Entry থাকলে তা আলাদা করে দেখাতে হবে; শুধু সংখ্যা মেলানোর জন্য কৃত্রিম Record তৈরি করা যাবে না।

### ৩২.৪ সেবা/প্রতিষ্ঠান ডেটা সংগ্রহ ও সম্প্রসারণ

- পূর্বে নির্দেশিত উত্তরা এলাকা এবং বাংলাদেশের সকল সেনানিবাসের আশেপাশের এলাকায় সেবা প্রদানকারী ব্যক্তি, Worker, প্রতিষ্ঠান, দোকান ও অন্যান্য প্রয়োজনীয় Service Provider খুঁজে Category অনুযায়ী যুক্ত করার কাজ সমর্থন করতে হবে।
- একটি এলাকায় যথেষ্ট ফল না পাওয়া গেলে পরবর্তী এলাকা/অঞ্চলে অনুসন্ধান সম্প্রসারণ করতে হবে; অনুসন্ধান কেবল একটি এলাকার মধ্যে আটকে থাকবে না।
- প্রয়োজনীয় Category আগে না থাকলে যাচাইযোগ্য Service Type অনুযায়ী নতুন Category/Subcategory তৈরি করে Entry সাজাতে হবে।
- Publicly available Online Directory/প্রতিষ্ঠানের প্রকাশিত তথ্য থেকে পাওয়া তথ্য যুক্ত করা যেতে পারে; Creator-এর নির্দেশনা অনুযায়ী প্রাথমিক তালিকাভুক্তির জন্য মালিকানা বা লাইসেন্স যাচাই বাধ্যতামূলক নয়। তবে তথ্যকে “সরকারি/লাইসেন্স যাচাইকৃত” বলে দেখানো যাবে না, যদি তা সত্যিই যাচাই না করা হয়।
- প্রতিটি Entry-তে যতটুকু নির্ভরযোগ্যভাবে পাওয়া যায়—নাম, Service Type, Phone, পূর্ণ ঠিকানা/Area, Source/Reference এবং Latitude/Longitude—সংরক্ষণ করতে হবে।
- একই প্রতিষ্ঠান/ব্যক্তির একাধিক Listing পাওয়া গেলে নতুন Duplicate তৈরি না করে Existing Profile-এর সঙ্গে Match/Review/Link করতে হবে।
- অনিশ্চিত তথ্য, বিশেষ করে সুনির্দিষ্ট অবস্থান, বানিয়ে পূরণ করা যাবে না; Location Missing বা Needs Review দেখাতে হবে।
- তথ্য সংগ্রহের Source ও সংগ্রহের সময় Audit/Provenance-এ রাখা উচিত; ভুল বা পুরোনো তথ্য সংশোধনের ব্যবস্থা থাকতে হবে।

### ৩২.৫ GPS, Address Geocoding ও OpenStreetMap-এর নির্দিষ্ট নিয়ম

এই অংশ Section 29.1-এর Map/Location নিয়মকে আরও নির্দিষ্ট করে; উভয় অংশ একসঙ্গে প্রযোজ্য।

- **GPS ON:** ব্যবহারকারী স্পষ্টভাবে বর্তমান GPS Location ব্যবহার করলে Browser/Device-এর অনুমতিপ্রাপ্ত Current Latitude/Longitude নিতে হবে। Permission Denied, Timeout বা Unavailable হলে পুরোনো/ডিফল্ট স্থানাঙ্ককে Current GPS বলে দেখানো যাবে না।
- **GPS OFF:** Provider/Shop-এর সংরক্ষিত ঠিকানা ও Location Hierarchy থেকে Geocoding করে অবস্থান নির্ধারণ করতে হবে। ঠিকানা সংশোধন হলে সংশোধিত ঠিকানা দিয়ে পুনরায় Geocode করতে হবে।
- Address পরিবর্তনের পরে পুরোনো Saved GPS Coordinates স্বয়ংক্রিয়ভাবে নতুন ঠিকানার ওপর প্রাধান্য পাবে না। Coordinate-এর সঙ্গে Source, Updated At এবং প্রয়োজনে Address Version/Geocode Status রাখতে হবে, যাতে পুরোনো Coordinate শনাক্ত ও Re-Geocode করা যায়।
- OpenStreetMap/Nominatim বা অনুমোদিত Geocoding Source ব্যবহার করলে তার Usage Policy, Rate Limit, Attribution ও Error Handling মানতে হবে। Geocoding ব্যর্থ হলে ভুয়া Coordinate তৈরি করা যাবে না।
- Latitude/Longitude অবশ্যই বৈধ Range-এ হতে হবে; (0,0), Null, Empty, Invalid বা Default Dhaka/Patiya/অন্য কোনো অনুমানভিত্তিক Coordinate-কে বাস্তব অবস্থান হিসেবে ব্যবহার করা নিষিদ্ধ।
- ঠিকানা থেকে একাধিক সম্ভাব্য স্থান পাওয়া গেলে নির্ভরযোগ্য Match নিশ্চিত না হওয়া পর্যন্ত “Location Missing”/“অবস্থান যাচাই প্রয়োজন” দেখাতে হবে; ভুল Pin দেখানোর চেয়ে Missing দেখানো গ্রহণযোগ্য।
- Creator-এর পূর্বে যুক্ত করা ২৭টি Profile এবং ভবিষ্যতের সব GPS/Address-ভিত্তিক Profile—দুটির ক্ষেত্রেই একই নিয়ম প্রযোজ্য।
- একই Profile-এর নির্ভরযোগ্য Coordinate Home Page, “সেবা খুঁজুন”, Nearby Provider, Map, List, Profile Details ও Distance Sorting—সব জায়গায় একই হতে হবে। এক পেজে GPS এবং অন্য পেজে পুরোনো Address Coordinate ব্যবহার করা যাবে না।
- Distance Sorting কেবল বৈধ ও নির্ভরযোগ্য Coordinate-সহ Entry-তে চালাতে হবে। Location Missing Entry-কে মিথ্যা দূরত্ব দিয়ে কাছাকাছি দেখানো যাবে না।
- User GPS ও Provider Business Location আলাদা ধারণা হিসেবে সংরক্ষণ করতে হবে; ব্যবহারকারীর বর্তমান অবস্থান Provider-এর স্থায়ী ঠিকানা হিসেবে Save করা যাবে না।
- Address/Coordinate Update হলে Map Marker, List, Search Index ও Cache যথাযথভাবে Refresh/Invalidate করতে হবে; stale cache দিয়ে ভুল অবস্থান দেখানো যাবে না।

### ৩২.৬ সকল Role-এর জন্য সর্বোচ্চ ৫টি Mobile Number

- Creator, Admin, Customer, Worker, Person/Individual Provider এবং Company/Shop/Institution—প্রতিটি Account/Profile-এ সর্বোচ্চ ৫টি Mobile Number রাখা যাবে।
- একটি Primary Number নির্ধারণ করতে হবে; বাকি নম্বরগুলো Alternate/Contact Number হিসেবে সংরক্ষণ করতে হবে।
- অনুমোদিত Role/Permission অনুযায়ী Number Add, Edit, Remove, Primary Change ও Display/Hide করা যাবে।
- সর্বোচ্চ ৫টির বেশি Number Save করা যাবে না। Duplicate/একই normalized Number, Invalid Number ও Role/Ownership Conflict যাচাই করতে হবে।
- Login Identifier হিসেবে নির্ধারিত Primary/Login Number-এর নিয়ম Section 31 ও Authentication Requirement অনুযায়ী চলবে; অতিরিক্ত Contact Number যোগ করলেই নতুন Login Account তৈরি হবে না।
- Public Profile-এ কোন নম্বর দৃশ্যমান হবে তা Privacy/Consent Setting দ্বারা নিয়ন্ত্রিত হবে। Private Number অনুমতি ছাড়া প্রকাশ করা যাবে না।
- Number Update Database-এ Persist হবে এবং Save → Reload → Login Again পরীক্ষায় অক্ষত থাকতে হবে। প্রয়োজনীয় Audit Trail রাখতে হবে।

### ৩২.৭ Pending Review Inbox ও ৪১৭/৯৫ Pending Audit

- “নতুন প্রতিষ্ঠান ও সেবা দাতা যাচাই” তালিকায় Creator-এর উল্লেখ করা ৪১৭টি Pending এবং “Pending Review Inbox”-এ উল্লেখ করা ৯৫টি Pending—দুই সংখ্যার প্রকৃত উৎস, Query, Filter, Status এবং Overlap পরীক্ষা করতে হবে।
- এই সংখ্যা দুটি একই Record Set-এর অংশ, আলাদা Queue, নাকি Duplicate Count—তা Database Query ও Unique ID দিয়ে নির্ধারণ করতে হবে। যাচাই ছাড়া যোগ করে ৫১২ Pending বলা যাবে না।
- Pending Queue-তে Profile Type (Worker/Person/Shop/Company/Institution), Category, Submitter, Submission Time, Assigned Reviewer, Review Status এবং Last Updated দেখাতে হবে।
- Worker এবং Shop/Institution Review আলাদা করে Filter/Assign করা যাবে। Creator/Admin নির্দিষ্ট Reviewer বা Super Admin-কে Review দায়িত্ব দিতে পারবেন—Role Permission অনুযায়ী।
- Reviewer Approve, Reject, Request Changes বা Escalate করতে পারবেন। Reject/Request Changes-এর ক্ষেত্রে কারণ, Reviewer ID এবং Timestamp সংরক্ষণ করতে হবে।
- একই Submission একাধিক Queue-তে Duplicate হিসেবে গণনা করা যাবে না; একটি canonical Submission/Profile ID বজায় রাখতে হবে।
- Approved Profile-এর Status ও Public Visibility নির্দিষ্ট Workflow অনুযায়ী হবে; শুধু UI থেকে Approve দেখিয়ে Database Status অপরিবর্তিত রাখা যাবে না।
- Pending Count Dashboard, Inbox ও Institution Verification Page-এ একই Filter/Status Definition ব্যবহার করে গণনা করতে হবে।
- পুরোনো ৪১৭/৯৫ Pending Record-এর Backlog Audit করতে হবে; বৈধ Pending, Duplicate, Already Approved, Rejected, Orphaned বা ভুল Status—প্রতিটি আলাদা করে শ্রেণিবদ্ধ করতে হবে। Creator-এর অনুমতি ছাড়া bulk approve/reject/delete নয়।

### ৩২.৮ Creator Control Panel ও Admin Mobile UI

- Creator/Admin Dashboard-এর প্রধান Control Panel-এর শিরোনাম হবে **“Creator Control Panel”**।
- Creator Control Panel-এর প্রধান Visual Theme হবে Green/সবুজ-ভিত্তিক, পরিষ্কার, আধুনিক ও পেশাদার। পূর্বে চিহ্নিত Dark Navy/Gold Theme-কে এই নির্দিষ্ট Control Panel-এর Default হিসেবে ব্যবহার করা যাবে না।
- Desktop, Tablet ও Android Mobile—সব Screen Size-এ Responsive Layout, ব্যবহারযোগ্য Navigation, স্পষ্ট Action Button, Readable Table/Card, Form Validation, Loading/Empty/Error State থাকতে হবে।
- Mobile-এ Horizontal Overflow, কাটা পড়া Button, একে অপরের ওপর উঠে যাওয়া Field, অকার্যকর Dropdown/Modal বা অস্পষ্ট Save Action থাকা যাবে না।
- Dashboard-এ Role/Permission অনুযায়ী Module Management, Notification Centre, Backup & Restore, Branch Editor, AI Management, Booking Workflow, Review Inbox, User/Profile Management এবং প্রয়োজনীয় System Health/Activity Summary প্রবেশযোগ্য হতে হবে।
- Mobile Admin Control Center-এ গুরুত্বপূর্ণ কাজ অল্প ধাপে করা যাবে; Desktop-এর সব Table মোবাইলে জোর করে একইভাবে দেখানোর বদলে উপযুক্ত Card/Responsive Table ব্যবহার করতে হবে।
- UI Theme বা Layout পরিবর্তন কোনোভাবেই Role Permission, Data Access বা Security Control দুর্বল করতে পারবে না।

### ৩২.৯ Android Camera ও File Manager দিয়ে Profile Photo

- Android Mobile-এ Creator, Admin, Customer, Worker, Person/Individual Provider এবং Shop/Company Profile-এর Photo যুক্ত/পরিবর্তনের জন্য Camera Capture এবং Device File Manager/Gallery থেকে File Select—দুই পদ্ধতিই থাকতে হবে।
- Browser/OS Permission অনুযায়ী Camera ও File Picker চালু হবে; Permission না থাকলে পরিষ্কার নির্দেশনা ও বিকল্প Upload Path দিতে হবে।
- ছবি Preview, Crop/Adjust (যেখানে সমর্থিত), Save, Replace ও Remove করার ব্যবস্থা থাকবে।
- Upload-এর File Type, Size, Dimensions এবং Security Validation Server-side-এ করতে হবে; অনিরাপদ File গ্রহণ করা যাবে না।
- ছবি Database/অনুমোদিত Persistent Object Storage-এ এমনভাবে সংরক্ষণ করতে হবে যাতে নতুন Login, Page Reload, Server Restart বা নতুন Deployment-এর পরও Photo হারিয়ে না যায়।
- Temporary Render Filesystem-এ একমাত্র কপি রেখে Profile Photo সংরক্ষণ করা যাবে না।
- Photo Update-এর পর সংশ্লিষ্ট Card, Profile Details, Creator/Admin View ও অন্যান্য অনুমোদিত View-এ একই নতুন Photo দেখাতে হবে।

### ৩২.১০ Homepage-এ Nearby এবং Total Provider/Shop Count

- Homepage-এ কাছাকাছি পাওয়া Provider/Shop-এর সংখ্যা এবং সফটওয়্যারে থাকা সর্বমোট Provider/Shop-এর সংখ্যা পৃথকভাবে দেখাতে হবে।
- Nearby Count ব্যবহারকারীর বর্তমান GPS ON থাকলে Current GPS এবং GPS OFF থাকলে ব্যবহারকারীর নির্বাচিত/সংরক্ষিত Search Location অনুযায়ী গণনা হবে।
- Total Count নির্ধারিত Active/Visible Status ও Profile Type অনুযায়ী গণনা হবে; Pending, Rejected, Duplicate, Deleted বা Hidden Profile ভুলভাবে Public Total-এ যোগ করা যাবে না।
- Nearby Radius/Distance Rule UI-তে স্পষ্ট হতে হবে এবং Map, List ও Homepage-এ একই Filter Logic ব্যবহার করতে হবে।
- Count-এর পাশে প্রয়োজনে “কাছাকাছি” ও “সর্বমোট” লেবেল স্পষ্টভাবে দেখাতে হবে; Loading/Error/No Result অবস্থাও পরিচালনা করতে হবে।
- Count কেবল Frontend-এ Hardcode করা যাবে না; Server/Database-এর প্রকৃত Record থেকে হিসাব হবে।

### ৩২.১১ Creator পরিচিতি ও সরাসরি যোগাযোগ

- Contact & Support Page-এ Creator-এর ছবি, **“সফটওয়্যার স্থপতি ও ক্রিয়েটর”** পরিচিতি এবং Creator-এর অনুমোদিত Contact Information প্রদর্শনের ব্যবস্থা থাকবে।
- ব্যবহারকারী সরাসরি Call এবং WhatsApp-এর মাধ্যমে যোগাযোগ করতে পারবেন; Mobile-এ সঠিক `tel:` ও WhatsApp Deep Link/URL ব্যবহার করতে হবে।
- Creator-এর Photo, Designation, Phone/WhatsApp Link Admin/Creator-controlled Setting থেকে Update করা যাবে; Source Code-এ স্থায়ীভাবে Hardcode করা যাবে না।
- Customer Care/Technical Support Request এবং Creator-এর সরাসরি Contact—দুটি পৃথক কিন্তু সহজে খুঁজে পাওয়া যায় এমন ব্যবস্থা হবে।
- কোনো ব্যক্তিগত Contact Information প্রকাশের আগে Creator-এর অনুমোদিত তথ্যই ব্যবহার করতে হবে; অনুমান করে নম্বর/লিংক তৈরি করা যাবে না।

### ৩২.১২ Floating ও Movable AI Assistant এবং Documentation Knowledge

- AI Assistant-কে Floating Widget হিসেবে Home ও প্রয়োজনীয় Application Page-এ দেখানো যাবে; এটি ব্যবহারকারীর কাজ বা গুরুত্বপূর্ণ Button ঢেকে রাখবে না।
- ব্যবহারকারী Assistant-টিকে Drag/Move করে Screen-এর সুবিধাজনক স্থানে নিতে পারবেন; Mobile Touch ও Desktop Pointer উভয় Input সমর্থন করতে হবে।
- Assistant Open/Close, Minimize/Expand, Chat History/Context, Loading/Error এবং Keyboard/Screen Reader Accessibility যথাযথভাবে কাজ করবে।
- AI-এর Knowledge Base-এ অনুমোদিত Master Requirements, README, Software Documentation, Help/FAQ, Module Guide ও প্রকাশিত Workflow অন্তর্ভুক্ত করার ব্যবস্থা থাকতে হবে।
- Documentation পরিবর্তিত হলে Knowledge Base Refresh/Re-index করার নিয়ন্ত্রিত ব্যবস্থা থাকতে হবে; পুরোনো তথ্যকে সর্বশেষ বলে দেখানো যাবে না।
- AI Assistant বাস্তব Database/Service Data না দেখে Provider, Booking, Pending Count বা Location বানিয়ে বলতে পারবে না। উত্তর অনিশ্চিত হলে তা জানাবে এবং প্রয়োজনে Human Support-এ পাঠাবে।
- Creator-এর Private Notes/Private Documents (Section 31.4) কোনোভাবেই AI Knowledge Base বা সাধারণ AI Context-এ অন্তর্ভুক্ত করা যাবে না।
- AI কোনো Booking Confirm, Payment, Approval, Data Delete, Role Change বা Production Action Creator/অনুমোদিত User-এর স্পষ্ট অনুমোদন ছাড়া সম্পন্ন করতে পারবে না।

### ৩২.১৩ Customer-Added Listing ও পরবর্তী Owner Registration-এর Merge/Claim

- Customer আগে কোনো Provider/Shop/Person/Institution-এর Listing যুক্ত করলে এবং পরে প্রকৃত Owner/Provider নিজে Registration করলে নতুন Duplicate Profile তৈরি না করে Existing Listing Claim/Link করার নিরাপদ Workflow দিতে হবে।
- Claim Candidate শনাক্তকরণে Name, Normalized Phone, Address, Category ও অন্যান্য তথ্য সহায়ক হতে পারে; কেবল নাম বা ফোনের মিলকে Ownership Proof ধরা যাবে না।
- সম্ভাব্য একাধিক Profile থাকলে Manual Review/Creator Approval প্রয়োজন হবে; ভুল Profile Auto-Merge করা যাবে না।
- Approved Claim-এ Existing Profile-এর Stable Profile ID, Reviews, Bookings, Quotations, Photos, Category, Location ও History সংরক্ষণ করতে হবে; User Account ID/Owner Link আলাদাভাবে যুক্ত হবে।
- Merge-এর আগে ও পরে Field Conflict দেখাতে হবে; কোন তথ্য Existing Listing, Customer Contribution বা Owner Submission থেকে এসেছে তা Audit-এ রাখতে হবে।
- Merge/Claim ব্যর্থ হলে Original Profile বা সম্পর্কিত Data Delete/Overwrite করা যাবে না। Rollback/Recovery Path থাকতে হবে।
- এই অংশ Section 31-এর Registration/Profile Linking নিয়মের সম্প্রসারণ; দুই অধ্যায়ের Security, Role Isolation ও Audit Requirement একসঙ্গে প্রযোজ্য।

### ৩২.১৪ Profile ID, Admin Edit ও Persistence Verification

- Customer, Person, Worker, Provider, Shop/Company এবং Institution-সহ প্রতিটি Profile Card-এ অনুমোদিত Unique Profile ID দৃশ্যমান বা সহজে খুঁজে পাওয়ার মতো হতে হবে।
- Profile ID স্থায়ী, globally unique এবং পুনর্ব্যবহার-অযোগ্য হবে; Display Name/Phone/Address পরিবর্তন হলে Profile ID বদলাবে না।
- Profile ID ও Login User ID পৃথক পরিচয়; এক User-এর একাধিক অনুমোদিত Profile থাকতে পারে, এবং একটি Profile-এর সঙ্গে Owner/User Link পরিবর্তন হলেও Profile ID অক্ষত থাকবে।
- অনুমোদিত Admin/Creator Customer, Person, Worker ও Shop/Company Profile-এর প্রয়োজনীয় Field Edit করতে পারবেন। Role/Permission অনুযায়ী কোন Field কে পরিবর্তন করতে পারবেন তা Server-side-এ যাচাই করতে হবে।
- Edit → Save → Page Reload → পুনরায় Login/Session Restart পরীক্ষায় প্রতিটি পরিবর্তন Database থেকে পুনরায় Load হয়ে থাকতে হবে; শুধু Frontend State-এ থাকা পরিবর্তন গ্রহণযোগ্য নয়।
- Edit-এর আগে/পরে Unique ID, Changed Fields, Actor এবং Timestamp Audit-এ রাখতে হবে; Sensitive Data Log-এ প্রকাশ করা যাবে না।

### ৩২.১৫ Mobile Form, Navigation ও Session-এর Acceptance

- Registration, Login, Profile Edit, Category Builder, Provider/Shop Submission, Review Assignment, Booking এবং Admin Forms Android Mobile-এ বাস্তব Device/Browser-এ পরীক্ষা করতে হবে।
- Dropdown/Select-এর Option Undefined/Null হলে UI Crash করা যাবে না; Category Builder-এ `Cannot read properties of undefined (reading 'join')` ধরনের Runtime Error প্রতিরোধে Input/Array Normalization ও Safe Empty State থাকতে হবে।
- প্রতিটি Form-এ Required/Optional Field, Validation Error, Save/Cancel, Loading এবং Success/Failure Feedback স্পষ্ট হবে।
- Save করার পর Page Refresh, App Reopen ও Session Restore-এ সঠিক Data ফিরে আসতে হবে। Session Expired হলে নিরাপদ Login/Recovery Flow দেখাতে হবে; অনিরাপদভাবে User-কে অন্য Account-এ পাঠানো যাবে না।
- Logout, Session Expiry, Browser Refresh ও Server Restart-এর পরে Authentication ও Data Persistence আলাদাভাবে পরীক্ষা করতে হবে।
- UI-তে কোনো Error হলে ব্যবহারকারীকে Retry/Support পথ দিতে হবে; Stack Trace/Secret/Database Detail Public UI-তে দেখানো যাবে না।

### ৩২.১৬ Preview Publish ও Data-Safety Gate

- Preview Publish/Deploy-এর আগে সংশ্লিষ্ট Git Commit, Branch, Build Configuration, Environment Variables (Secret Value প্রকাশ না করে Presence/Name), Database Connection Target এবং Migration Status যাচাই করতে হবে।
- Preview Service-কে Preview Neon Database-এই সংযুক্ত থাকতে হবে; Production Database URL/Secret Preview-তে বা Preview Data Production-এ মিশে যাওয়া যাবে না।
- Preview Publish-এর আগে Database Backup/Snapshot এবং ২৭ Category + ২৭ Profile + ৫৭১ অন্যান্য রেকর্ডের Audit Snapshot নিতে হবে।
- Publish-এর পরে Login, Role Permission, Category, Provider/Shop Profile, Search, GPS, Map/List, Booking, Review Inbox, Image Persistence, Notification, AI এবং Dashboard Smoke/Regression Test করতে হবে।
- ২৭+২৭ Protected Set-এর Unique ID ও Record Count Before/After মিলতে হবে; অনাকাঙ্ক্ষিত পরিবর্তন পাওয়া গেলে Publish সফল বলে গণ্য করা যাবে না এবং Recovery Plan চালু করতে হবে।
- Render Build/Deploy Success একা Software Ready/Feature Complete হওয়ার প্রমাণ নয়। Runtime Health, Database Connectivity, Migration, Core Workflow এবং User-facing UI পরীক্ষা করতে হবে।
- Production/Live প্রকাশের জন্য পৃথক অনুমোদন, Backup, Migration Review, Data Preservation Plan ও Rollback Plan বাধ্যতামূলক।

### ৩২.১৭ Requirement Traceability ও Test Evidence

- এই অধ্যায়ের প্রতিটি Requirement-কে Issue/Task/Test ID দিয়ে Source Code, Database Migration, UI/API এবং Test Evidence-এর সঙ্গে Traceable করতে হবে।
- প্রতিটি কাজের অবস্থা **PASS / FAIL / PARTIAL / NOT TESTED** হিসেবে জানাতে হবে; “কোড লেখা হয়েছে” বা “Build হয়েছে” মানেই PASS নয়।
- Data Audit-এর ক্ষেত্রে Query/Filter, Snapshot Time, Unique ID, Before/After Count এবং Exception List সংরক্ষণ করতে হবে।
- UI Test-এর ক্ষেত্রে Android বাস্তব Device/Viewport, Desktop/Tablet, Form Submission, Reload এবং Error State অন্তর্ভুক্ত করতে হবে।
- GPS Test-এ GPS ON, GPS OFF, Permission Denied, Timeout, Corrected Address, Stale Coordinate, Invalid Coordinate, Location Missing এবং একই Profile-এর Home/Search/Map/List consistency পরীক্ষা করতে হবে।
- Branch/Merge Test-এ Source/Target Branch, Commit SHA, Changed Files, Conflict Resolution, Build/Test Result এবং Merge Commit সংরক্ষণ করতে হবে।
- Documentation-এ Requirement যোগ হলেই বাস্তবায়ন সম্পন্ন হয়েছে বলে দাবি করা যাবে না। অসম্পন্ন Feature স্পষ্টভাবে Outstanding হিসেবে রাখতে হবে।

### ৩২.১৮ পূর্ববর্তী স্থায়ী সীমাবদ্ধতার পুনর্নিশ্চিতকরণ

- Login: Mobile Number + Password; কোনো OTP/SMS OTP/Phone OTP Flow চালু করা যাবে না।
- Database: SEBA BONDHU CHARU Preview-এর নির্ধারিত Neon PostgreSQL ব্যবহার অব্যাহত থাকবে; Supabase Migration করা যাবে না।
- Deployment: প্রথমে Preview; Production পরিবর্তন/প্রকাশ আলাদা অনুমোদন ছাড়া নয়।
- PRINT CHARU একটি পৃথক Project; তার Repository, Database, Deployment বা Data এই কাজের অংশ নয়।
- Gemini/API Secret কেবল Server-side Secret Store/Environment Variable-এ থাকবে; GitHub README/Source Code/Client Bundle-এ Secret Value রাখা যাবে না।
- User Data, Provider Data, Booking, Review, Photo, Category ও Location—কোনো কিছু Branch Merge/Deploy/Seed/Reset-এর কারণে অনুমতি ছাড়া হারানো বা Duplicate করা যাবে না।
- Security, RBAC, Tenant/Owner Isolation, Audit Logging, Backup/Restore এবং Privacy Requirement পূর্ববর্তী অধ্যায় অনুযায়ী বহাল থাকবে।

---


### ৩২.১৯ Requirement Compliance Audit — ৭ ডিসেম্বর ২০২৬

৩০ নভেম্বর–৬ ডিসেম্বরের নির্বাচিত Requirement-গুলোর Source Code পরিদর্শন, সম্পন্ন সীমিত Fix, অবশিষ্ট Blocker এবং PASS/FAIL/PARTIAL/NOT TESTED অবস্থা এখানে নথিভুক্ত:

**[Requirement Compliance Audit — 2026-12-07 (Bangla)](docs/REQUIREMENT_COMPLIANCE_AUDIT_2026-12-07_BN.md)**

এই Audit Report-এ কোনো Requirement FAIL/PARTIAL থাকলে সেটিকে বাস্তবায়িত বলে গণ্য করা যাবে না। বিশেষত Customer-added Listing Owner Claim/Merge, Preview Data Safety Gate এবং পূর্ণ Test Evidence সম্পন্ন না হওয়া পর্যন্ত সংশ্লিষ্ট কাজ Outstanding থাকবে।


### ৩২.২০ OTP-বিহীন নিরাপদ Password Recovery

- Login-এ **“পাসওয়ার্ড ভুলে গেছেন?”** প্রবেশপথ থাকবে; বর্তমান Mobile Number + Password Login অপরিবর্তিত থাকবে এবং কোনো SMS/Email/Phone/Mock OTP বা OTP Provider/API যোগ করা যাবে না।
- ব্যবহারকারী Account তৈরি/প্রথম Login-এর পর ১০টি Cryptographically Random, High-Entropy, Single-use Recovery Code তৈরি ও একবার দেখতে পারবেন; PDF/Print করে অফলাইনে নিরাপদে রাখার নির্দেশনা থাকবে। কোড না বানালেও অ্যাকাউন্ট ব্যবহার বন্ধ হবে না।
- Recovery Code-এর Plaintext কেবল তৈরির সময় দেখানো হবে; Server/Database-এ শুধু Strong Salted Hash থাকবে। Admin/Creator/AI/Support কেউ কোড দেখতে বা উদ্ধার করতে পারবে না। প্রতিটি কোড একবারে atomically consume হবে; authenticated user current password দিয়ে re-authenticate করে code rotate করলে আগের সব unused code revoke হবে।
- কোড না থাকলে ব্যবহারকারী registered mobile/account identifier দিয়ে Human-assisted Recovery Request করবেন। Public response account enumeration ঠেকাতে generic হবে; rate-limit ও brute-force protection বাধ্যতামূলক।
- Request একটি restricted **Password Recovery Inbox**-এ যাবে; Creator Control Panel এবং অনুমোদিত Admin Dashboard-এ masked mobile, stable User ID, account/role, request time, status, assigned reviewer ও audit history দেখা যাবে। Password/hash, Recovery Code, reset token বা session token কখনো দেখানো যাবে না।
- Customer/Worker/Person Provider/Shop Owner/Staff-এর পরিচয় স্বাধীনভাবে যাচাইয়ের পর Authorized Admin অনুমোদন করতে পারবেন; Creator oversight/override থাকবে। Manager/Admin/Super Admin-এর Recovery-তে Creator Approval বাধ্যতামূলক; কোনো Admin নিজের Recovery নিজে অনুমোদন করতে পারবেন না।
- Creator Account Recovery আলাদা break-glass ownership verification পদ্ধতিতে হবে; Creator নিজে নিজের Recovery approve করতে পারবেন না। নিরাপদ যাচাই/ডেলিভারি চ্যানেল না থাকলে supervised independently authenticated handoff ছাড়া কোনো temporary password বা reset secret দেওয়া যাবে না।
- অনুমোদনের পর স্বল্পমেয়াদি, single-use, নির্দিষ্ট User-bound reset grant/link দেওয়া হবে; token-এর hash-ই সংরক্ষণ, expiry ও use-এর পর invalidation বাধ্যতামূলক। এটি OTP নয় এবং numeric verification code হিসেবে SMS/Email-এ পাঠানো যাবে না।
- Password Reset সফল হলে সব active session/refresh token revoke হবে; নতুন password দিয়ে পুনরায় Login করতে হবে। Password hashing, password policy, rate limit, CSRF/session security এবং নিরাপদ notification বজায় থাকবে।
- Recovery Inbox Status: Submitted, Under Review, Need More Evidence, Approved, Rejected, Expired, Completed, Cancelled। প্রতিটি view/assignment/verification/decision/reset-এর actor, target User ID, timestamp, outcome ও correlation ID Audit Log-এ থাকবে; secret বা identity document content log করা যাবে না।
- AI Assistant-কে এই অনুমোদিত Recovery Policy, FAQ ও Versioned Documentation দিয়ে train/index করতে হবে; Documentation update হলে controlled re-index করতে হবে। AI দুই পদ্ধতি ব্যাখ্যা ও UI navigation-এ সাহায্য করবে, কিন্তু Password/Recovery Code/Reset Token/Identity Document চাইবে না, account existence প্রকাশ করবে না, Recovery approve বা Password reset করবে না, RBAC bypass করবে না।
- **Privacy Boundary:** Creator-এর Private Notes/Private Documents (Section 31.4) AI Knowledge Base বা সাধারণ AI Context-এ কখনো যাবে না। এই Recovery Policy একটি অনুমোদিত non-private project specification; শুধু এই নথি/FAQ AI-তে index করা যাবে, ব্যক্তিগত নোটের সম্পূর্ণ কনটেন্ট নয়।
- UI: Login recovery link; “Recovery Code আছে” / “Creator/Admin সহায়তা প্রয়োজন”; secure code entry; status tracking; Security Settings-এ Generate/Show once/Download/Print/Rotate/Revoke; Recovery Inbox-এর verification checklist ও audit history। Mobile-first Bangla UI বাধ্যতামূলক।
- Preview Acceptance Test-এ code generation/hash-only storage/one-time use/rotation, generic error/account enumeration, rate limit, reset grant expiry, session revocation, role approval matrix, Creator break-glass, tenant isolation, audit secrecy, AI boundary, OTP absence, database persistence, mobile UI, reload/restart ও regression test PASS/FAIL/PARTIAL/NOT TESTED evidence-সহ যাচাই করতে হবে।
- বাস্তব implementation না হওয়া পর্যন্ত এটিকে **Requirement / Implementation Pending** হিসেবে গণ্য করতে হবে; README-তে যুক্ত হওয়া বা AI index করা Feature Complete হওয়ার প্রমাণ নয়।

**Detailed Specification:** [docs/PASSWORD_RECOVERY_SPEC_OTP_FREE_BN_EN.md](docs/PASSWORD_RECOVERY_SPEC_OTP_FREE_BN_EN.md)

**Change Control:** শুধু `phase-0-1-preview-foundation` Preview Branch ও বিদ্যমান Preview Neon Database-এ বাস্তবায়ন; unrelated branch merge, main/Production, PRINT CHARU বা Supabase migration নয়। Preview Database migration-এর আগে backup বাধ্যতামূলক।


---

## ৩৩. Canonical Active Render Service & Development Target

**এই প্রকল্পের বর্তমান ও একমাত্র নির্ধারিত কাজের Render Web Service:**

- **Live Service URL:** https://seba-bondhu-charu.onrender.com/
- **Render Dashboard:** https://dashboard.render.com/web/srv-dcc0n7bm8hqs73bghgb0
- **Render Service ID:** `srv-dcc0n7bm8hqs73bghgb0`
- **Render Workspace:** Masud's workspace (`tea-dcc0lns9v7es73cpdug0`)
- **Connected GitHub Repository:** `sayeeda3385/---SEBA-BONDHU-CHARU-`
- **Connected Branch:** `phase-0-1-preview-foundation`
- **Runtime / Build / Start:** Node; `bun install --frozen-lockfile && bun run build`; `bun run start`
- **Auto Deploy:** Enabled (commit-triggered)
- **Region:** Oregon

### বাধ্যতামূলক Development & Change-Control Rules

1. এখন থেকে SEBA BONDHU CHARU-এর সব Code Change, Bug Fix, Feature, Documentation, Build/Deploy Check, Runtime Test ও পরবর্তী Development এই নির্ধারিত Render Service এবং এর সঙ্গে সংযুক্ত Repository/Branch লক্ষ্য করে করতে হবে।
2. উপরের URL ও Service ID-ই বর্তমান কাজের জন্য Canonical Render Target। পুরোনো Billing-Suspended Preview Service `srv-dc5q46mi0phs73en1sj0` পরিত্যক্ত/অব্যবহৃত; সেটিকে আর Development বা Deployment Target হিসেবে ব্যবহার করা যাবে না।
3. নতুন নির্ধারিত Service-এর Branch হলো `phase-0-1-preview-foundation`; কোনো কাজ অন্য Branch-এ করে ফেলে রাখা যাবে না। প্রয়োজন হলে পরিবর্তন নিরাপদে এই সংযুক্ত Branch-এ আনতে হবে; অপ্রয়োজনীয় Branch Merge নিষিদ্ধ।
4. এই Service-এ কাজ করার অর্থ Database Reset, Seed, Replace, Migration বা Data Delete করার অনুমতি নয়। বিদ্যমান Neon Database ও ব্যবহারকারীর তথ্য অক্ষত রাখতে হবে। Database Target নিশ্চিত না করে কোনো migration বা destructive operation করা যাবে না।
5. বিদ্যমান ২৭টি ব্যবহারকারী-যুক্ত Category এবং ২৭টি Provider/Shop Profile-সহ সব বিদ্যমান User/Provider/Shop/Booking/Review/Location Data সংরক্ষণ করতে হবে। কোনো Deploy, Branch Update বা Migration-এর কারণে এগুলো Delete, Duplicate বা অনিচ্ছাকৃতভাবে পরিবর্তন করা যাবে না।
6. Production/Live Service-এ পরিবর্তনের আগে সংশ্লিষ্ট Commit, Build, Environment Configuration (Secret Value প্রকাশ না করে), Database Target, Backup ও Rollback Plan যাচাই করতে হবে। এই Master README-তে Service-টিকে বর্তমান কাজের Target হিসেবে নির্ধারণ করা হয়েছে; এটি আলাদা করে কোনো Data Reset বা Production Database পরিবর্তনের অনুমোদন নয়।
7. Render Dashboard-এ Service Status, Deployment Commit SHA ও Build Result যাচাই না করে কোনো পরিবর্তন Live হয়েছে বলে দাবি করা যাবে না। Build Success একা Runtime বা Feature Test PASS হওয়ার প্রমাণ নয়।
8. PRINT CHARU-এর Repository, Database ও Deployment সম্পূর্ণ পৃথক থাকবে; SEBA BONDHU CHARU-এর কাজের জন্য সেগুলো স্পর্শ করা যাবে না।

**Source of Truth:** এই Service/Branch Target-সংক্রান্ত নির্দেশনা পরবর্তী সব Development, AI Coding Agent, Developer, README Update ও Deployment Checklist-এর জন্য বাধ্যতামূলক।
