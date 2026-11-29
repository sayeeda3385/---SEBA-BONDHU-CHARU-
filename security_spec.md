# Security Specification — SEBA BONDHU CHARU (Firestore Rules)

## 1. Data Invariants
- Every document under `/user_preferences/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId`, with `uid` immutable after creation and `email_verified == true`.
- PII (`email`, `phoneNormalized`) is isolated under `/users/{userId}/private/info` and readable/writable only by the owner or a verified admin.
- `/admins/{userId}` can only be read by the owner or verified admin, and cannot be self-created by non-admin users.
- List queries are denied on PII and preferences collections to prevent scraping; single-document `get` requires ownership or verified admin status.

## 2. Adversarial Payloads (Dirty Dozen)
1. Unauthenticated read on `/user_preferences/user1` -> PERMISSION_DENIED
2. Cross-user read on `/users/user2/private/info` by `user1` -> PERMISSION_DENIED
3. Unverified email write (`email_verified: false`) -> PERMISSION_DENIED
4. Self-assigned admin write to `/admins/user1` -> PERMISSION_DENIED
5. Shadow field injection (`isAdmin: true`) in `/user_preferences/user1` -> PERMISSION_DENIED
6. Oversized document ID (>128 chars or invalid chars) -> PERMISSION_DENIED
7. Unbounded `savedProviderIds` array (>50 items) -> PERMISSION_DENIED
8. Non-string element in `savedProviderIds[0]` -> PERMISSION_DENIED
9. Invalid `preferredLanguage` enum value (`"fr"`) -> PERMISSION_DENIED
10. Spoofed `uid` field (`uid: "otherUser"`) on create -> PERMISSION_DENIED
11. Mutating immutable `uid` field on update -> PERMISSION_DENIED
12. Client-forged `updatedAt` timestamp not equal to `request.time` -> PERMISSION_DENIED
