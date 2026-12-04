# Registration & Profile Linking + Creator Private Notes

**Project:** SEBA BONDHU CHARU  
**Version:** v1.0  
**Date:** 2026-12-05  
**Scope:** Preview-first; existing technology and database retained.

এই ডকুমেন্টে Admin/Creator-created Provider Profile-এর সঙ্গে পরবর্তী Self Registration-এর নিরাপদ Claim/Link workflow এবং Creator-এর একান্ত ব্যক্তিগত Notes Workspace-এর বিস্তারিত Requirement নির্ধারণ করা হয়েছে। এটি Master README-এর Section 31-এর companion document।

## A. Registration & Profile Linking

### A1. Stable identities
- User ID identifies a login account.
- Provider ID identifies a worker/person/shop/service profile.
- Creating a profile must not imply a login account was created.
- A profile may begin as unclaimed/pending_claim with no linked user.
- Provider ID is immutable and never recycled, including ownership transfer.

### A2. Claim flow
1. Admin/Creator creates a provider profile with a stable Provider ID.
2. Person registers using mobile number + password. OTP is prohibited.
3. Normalize the phone number and enforce uniqueness across all account creation paths.
4. Search for matching unclaimed profiles.
5. Show a claim request; do not auto-link solely because phone numbers match.
6. Multiple matches or shared phones must enter manual review.
7. Admin/Creator reviews ownership evidence and approves/rejects with a reason.
8. On approval, link the existing profile's userId to the authenticated account; preserve all profile and business history.
9. Keep claim status history and audit metadata.
10. Allow one account to manage multiple explicitly authorized profiles without merging their Provider IDs.

### A3. Security invariants
- OTP, mock OTP, SMS OTP, email OTP and OTP APIs remain prohibited.
- Unverified phone number is not proof of ownership.
- Never trust client-supplied role, userId, ownerId, verification or approval state.
- Enforce uniqueness in a concurrency-safe server/database path.
- No silent duplicate profile creation, deletion or replacement.
- Log claim decisions without passwords, tokens or private content.

## B. Creator Private Notes Workspace

### B1. Product behavior
A dedicated Creator-only 'আমার ব্যক্তিগত নোট' area, separate from shared Admin Notes, Notices, public files and shared documents.

Owner can:
- Create multiple notes/documents.
- View and search their own notes.
- Edit title and content.
- Append content or remove selected content.
- Save/update and see last-updated time.
- Delete a selected note after confirmation.
- Use the editor comfortably on mobile in Bengali and English.

### B2. Strict owner isolation
- Every note is bound to the immutable ID of the exact Creator account that owns it (ownerUserId).
- Only that exact account may create/list/read/update/delete its notes.
- Other Super Admins, Admins, staff, customers, providers, workers, shop owners and public users must have no access.
- Enforce authorization on every server endpoint; hiding UI is not security.
- Prevent IDOR/BOLA by checking authenticated owner identity against the note owner on every read and mutation.
- Do not expose private notes in global search, AI context, notifications, shared dashboard APIs, exports or other user responses.
- Do not write note body/title into application, analytics or audit logs.
- Encrypt note content at rest and use TLS in transit. Keep encryption keys only in server-side secret storage. Missing key means fail closed; never fall back to plaintext.
- Deleting a note affects only that owner's selected note. Backup-retention cleanup must be defined.
- Do not silently transfer notes to another account if the owner account changes or is disabled.

### B3. Suggested data model
- id: opaque random identifier
- ownerUserId: immutable Creator account ID
- titleCiphertext, contentCiphertext: encrypted fields
- createdAt, updatedAt: timestamps

Use authenticated encryption (for example AES-256-GCM) with a unique nonce per encryption operation. Keep the key in server-side secret storage, never in GitHub or alongside ciphertext. Existing JSONB persistence may be retained if private-note records remain encrypted and every API path enforces owner isolation; a separate table is also acceptable after reviewed migration/backup planning.

### B4. Required endpoints (illustrative)
- GET /api/private-notes — authenticated owner only; return only caller's note metadata/content.
- POST /api/private-notes — create for authenticated owner; ignore any client-supplied owner ID.
- PUT /api/private-notes/:id — update only if note owner equals authenticated user.
- DELETE /api/private-notes/:id — delete only if note owner equals authenticated user.

No public or generic admin endpoint may bypass these checks. Return 404 or 403 consistently for foreign note IDs without revealing content or existence unnecessarily.

### B5. Acceptance tests
| ID | Test | Expected |
|---|---|---|
| RPL-001 | Duplicate normalized phone registration | Rejected |
| RPL-002 | Existing unclaimed profile match | Claim request; no auto-link |
| RPL-003 | Multiple matches/shared phone | Manual review |
| RPL-004 | Approved claim | Existing Provider ID/history preserved |
| RPL-005 | Unverified phone | Not accepted as ownership proof |
| RPL-006 | One account, multiple authorized profiles | Separate stable Provider IDs |
| PNOTE-001 | Owner CRUD | All operations work |
| PNOTE-002 | Different Admin/Super Admin | Denied |
| PNOTE-003 | Customer/provider/shop account | Denied |
| PNOTE-004 | IDOR by changing note ID | Denied; no content leakage |
| PNOTE-005 | AI/search/log/notification leakage check | No private content exposed |
| PNOTE-006 | Mobile save and reload | Saved note persists |
| PNOTE-007 | Encryption key absent | Fail closed; no plaintext write |
| PNOTE-008 | Owner deletes one note | Only selected owned note is deleted |

## C. Implementation status
This is a requirements document, not evidence of completed implementation. Mark each item PASS only after code, API authorization, database persistence, encryption, cross-role isolation, mobile UI, reload/restart and security tests pass in Preview. Production, main branch and PRINT CHARU must remain untouched.
