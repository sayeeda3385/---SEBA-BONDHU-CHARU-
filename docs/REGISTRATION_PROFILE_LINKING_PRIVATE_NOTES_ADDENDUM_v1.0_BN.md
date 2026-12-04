# Registration & Profile Linking + Creator Private Notes

**Project:** SEBA BONDHU CHARU  
**Version:** v1.0 · **Date:** 2026-12-05  
**Scope:** Preview-only; retain the current stack and database.

## A. Registration & Profile Linking
- User ID identifies a login account; Provider ID identifies a worker/person/shop/service profile.
- Admin/Creator-created profiles do not automatically create login accounts. Unclaimed profiles may have no linked user.
- Provider ID is immutable and never recycled.
- Self-registration uses mobile number + password. OTP/mock OTP/SMS OTP/email OTP/API are prohibited.
- Normalize mobile numbers and enforce concurrency-safe uniqueness for every registration/account-creation path.
- Match newly registered accounts to unclaimed profiles by normalized phone, but never auto-link solely on phone match because phone is not OTP-verified.
- Present a Claim Request. Multiple matches, shared phones, reused numbers or ownership disputes require manual Admin/Creator review.
- After approval, link the existing profile to the authenticated User ID; preserve Provider ID, profile fields, photos, map data, bookings, quotations, reviews, ratings and audit history.
- One account may manage multiple explicitly authorized profiles, each retaining its own Provider ID.
- Never trust client-supplied role/userId/ownerId/verification/approval state.

## B. Creator Private Notes Workspace
A dedicated Creator-only 'আমার ব্যক্তিগত নোট' workspace, separate from shared Admin Notes, Notices, public files and shared documents.

Owner features: create multiple notes, list/search/view, edit title/body, append/remove content, save/update, see updated timestamp, delete with confirmation, mobile-first Bengali/English editor.

Privacy invariants:
- Every note belongs to the immutable ID of the exact Creator account (ownerUserId).
- Only that exact account can create/list/read/update/delete its notes. Other Admins, Super Admins/Creators, staff, customers, providers, workers, shop owners and public users have no access to that owner's notes.
- Enforce owner identity on every API request; UI hiding alone is insufficient. Prevent IDOR/BOLA and ignore any client-supplied owner ID.
- Never expose content in public/global search, AI context, notifications, shared dashboard APIs, exports, app/analytics/audit logs.
- Encrypt note content at rest; use TLS in transit. Keep key only in server-side secret storage. Missing key must fail closed; never plaintext fallback.
- Delete only the selected note owned by the caller. Never silently transfer notes to another account.

Suggested data: opaque id, ownerUserId, encrypted title/content, nonce/IV, authentication tag, createdAt, updatedAt. Use authenticated encryption (e.g. AES-256-GCM) with a unique nonce per encryption. Current JSONB state can remain if ciphertext is encrypted and every API path checks ownership; a separate table requires migration/backup review.

Illustrative API:
- GET /api/private-notes — only caller's notes.
- POST /api/private-notes — owner derived from authenticated session, never request body.
- PUT /api/private-notes/:id — owner match required.
- DELETE /api/private-notes/:id — owner match required.

## C. Acceptance tests
| ID | Test | Expected |
|---|---|---|
| RPL-001 | Duplicate normalized phone | Rejected |
| RPL-002 | Existing unclaimed profile | Claim prompt, no auto-link |
| RPL-003 | Multiple matches/shared phone | Manual review |
| RPL-004 | Approved claim | Existing Provider ID/history preserved |
| RPL-005 | Unverified phone | Not ownership proof |
| RPL-006 | One user, multiple profiles | Separate stable IDs |
| PNOTE-001 | Owner CRUD | Works |
| PNOTE-002 | Other Admin/Super Admin | Denied |
| PNOTE-003 | Customer/provider/shop account | Denied |
| PNOTE-004 | IDOR by changing note ID | Denied |
| PNOTE-005 | AI/search/log/notification leak check | No private content |
| PNOTE-006 | Mobile save/reload | Persists |
| PNOTE-007 | Encryption key missing | Fail closed |
| PNOTE-008 | Owner deletes note | Only owned note deleted |

README requirements are not proof of implementation. Preview tests must verify authorization, encryption, persistence, cross-role isolation, IDOR, mobile UI and reload/restart. Keep main, Production and PRINT CHARU untouched.
