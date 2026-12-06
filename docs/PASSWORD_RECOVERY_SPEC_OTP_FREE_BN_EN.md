# SEBA BONDHU CHARU — Password Recovery Specification (OTP-Free)

Status: Master requirement / implementation pending verification  
Target: Preview branch and Preview Neon database only  
Security invariant: OTP must not be introduced anywhere in this workflow.

## 1. User-facing entry points
- Login screen: “পাসওয়ার্ড ভুলে গেছেন?”
- Account Security Settings: “Recovery Code তৈরি/পুনরায় তৈরি করুন” and remaining-code status.
- Recovery request screen: registered mobile number, account identifier where available, recovery method, and a short reason for human assistance.
- Responses must not reveal whether an arbitrary mobile number belongs to an account; use a generic response and rate limiting.

## 2. Recovery Codes
- After account creation or first authenticated sign-in, offer a set of 10 cryptographically random, high-entropy, single-use recovery codes. Do not block account use if the user postpones saving them.
- Display each code only at generation time; offer secure print/download and a clear warning to store offline. Never email, message, log, or show codes to staff.
- Store only a strong salted hash of each code, plus user ID, created/used/revoked timestamps and status. Never store plaintext.
- A valid code authorizes one password reset and is atomically consumed so concurrent requests cannot reuse it.
- Authenticated users may rotate/regenerate codes after re-authentication with their current password; rotation revokes all prior unused codes. Do not let a person who is already locked out regenerate codes.
- Apply rate limits, attempt throttling, generic errors, and security event logging without recording code values.
- After a successful reset, revoke all active sessions/refresh tokens and require sign-in with the new password. Notify the account through available non-OTP channels, without exposing secrets.

## 3. Human-assisted recovery (when no usable code exists)
1. User submits a recovery request using the registered mobile number and account identifier if known.
2. Create a random recovery-request ID and place it in a restricted Password Recovery Inbox in Creator Control Panel / authorized Admin Dashboard. Do not disclose account existence in the public response.
3. The inbox shows only the minimum necessary account data: masked mobile, stable User ID, account/role type, request time, status, assigned reviewer and audit trail. Do not show passwords, password hashes, recovery codes or active session tokens.
4. Verify identity using evidence already held by the account owner or an independently established support channel. A name, mobile number, public profile, or knowledge of public information alone is not sufficient proof. Do not use OTP.
5. For Customer/Worker/Provider/Shop accounts, an authorized Admin may review and approve after documented verification; Creator may review or override with an audit reason.
6. For Admin/Manager/Super Admin accounts, Creator approval is mandatory. For an Admin's own account, a different authorized Creator must approve; self-approval is prohibited.
7. Creator account recovery must use a separate break-glass process based on pre-established ownership evidence and secure platform/operator-level recovery; no Creator can approve their own recovery.
8. On approval, issue a short-lived, single-use, random reset link/token (or equivalent one-time reset grant). Store only its hash, bind it to the exact user and request, expire it quickly, and invalidate it after use. This is not an OTP and must never be sent as a numeric SMS/email verification code.
9. If no verified safe delivery channel exists, require a supervised in-person/independently authenticated handoff; never disclose a temporary password in plaintext through an unverified phone call or chat.
10. On rejection, record a reason category and notify the requester through a safe available channel. Allow appeal/re-submission without exposing internal security evidence.

## 4. Role and permission matrix
| Account type | Recovery Code | Human-assisted approval |
|---|---|---|
| Customer / Worker / Person Provider / Shop Owner | Self-service | Authorized Admin; Creator oversight |
| Staff | Self-service | Authorized Admin; Creator oversight |
| Manager | Self-service | Creator approval |
| Admin / Super Admin | Self-service | Creator approval; no self-approval |
| Creator | Self-service only if code remains available | Separate break-glass ownership recovery; never self-approved |

All permissions must be enforced server-side, not merely by hiding UI controls. Tenant/branch boundaries remain enforced. Admins cannot browse or retrieve another user's recovery codes.

## 5. Password and session security
- Keep the existing Mobile Number + Password login model; no SMS OTP, Email OTP, phone OTP, mock OTP, or OTP provider/API.
- Hash passwords with a modern password-hashing algorithm (Argon2id preferred; otherwise a suitably configured bcrypt/scrypt implementation), unique salts and server-side policy.
- Enforce password length/strength, breached/common-password screening where feasible, rate limiting, brute-force protection and CSRF/session protections.
- Reset grants are purpose-limited, user-bound, short-lived, single-use, hashed at rest and invalidated on password change.
- After reset, revoke all existing sessions and refresh tokens, rotate relevant session identifiers, and record a security notification.
- Never reveal old/new passwords to Creator/Admin/support staff.

## 6. Recovery Inbox and audit
- States: Submitted, Under Review, Need More Evidence, Approved, Rejected, Expired, Completed, Cancelled.
- Record request ID, user ID, assigned reviewer, reviewer/approver IDs, timestamps, decision, reason category, reset-grant issuance/use and relevant security events.
- Record actor, action, target user ID, timestamp, outcome and request correlation ID. Never log passwords, plaintext recovery codes, reset tokens or sensitive identity documents.
- Restrict inbox access by role and log every view, assignment, approval, rejection and reset action.
- Notify user of request creation, decision and successful password change through a safe channel where available. Do not include secrets in notifications.

## 7. AI Assistant training and boundaries
- Add this specification and its approved user-help FAQ to the public, versioned AI knowledge base; re-index after changes and expose the knowledge version/date to authorized maintainers.
- The assistant must explain both recovery methods, guide users to the correct screen, explain safe code storage, and explain why OTP is unavailable.
- The assistant may provide instructions and create a support request only through an explicitly authorized, audited backend action.
- The assistant must never ask users to paste a recovery code, password, reset link/token, identity document or secret into chat; never reveal whether a phone number has an account; never approve recovery; never issue reset grants; never change a password; never bypass RBAC.
- Creator Private Notes remain private and excluded from AI context under Master README §31.4. Only this approved, non-private recovery policy/documentation may be indexed for AI training.

## 8. Required UI
- Login: “পাসওয়ার্ড ভুলে গেছেন?”
- Recovery choice: “Recovery Code আছে” / “Creator/Admin সহায়তা প্রয়োজন”
- Code entry with paste support, masking option and generic invalid/used/expired response.
- Recovery request submission and request status tracking without revealing sensitive review notes.
- Security Settings: generate, display once, download/print, rotate/revoke codes; show number of unused codes, never their values.
- Creator Control Panel and authorized Admin Dashboard: restricted Recovery Inbox with filters, assignment, verification checklist, decision controls and audit history.
- Mobile-first Bangla UI, accessible labels, loading/error/empty/success states.

## 9. Acceptance tests (must run against Preview only)
1. Recovery code generation returns 10 unique high-entropy values and plaintext is shown only once.
2. Database contains hashes only; application logs contain no plaintext code or token.
3. A valid code resets only its bound user's password and becomes unusable immediately.
4. Reuse, malformed, expired and brute-force attempts fail safely and are rate-limited.
5. Code rotation invalidates all prior codes; old code cannot reset password.
6. Reset grant is short-lived, single-use, user-bound, hashed, and invalid after use/expiry.
7. Existing sessions are revoked after reset; new password works; old password fails.
8. Generic public responses prevent account enumeration.
9. Admin cannot approve own recovery or recover Admin/Manager accounts without Creator approval.
10. Creator cannot self-approve; Creator recovery follows separate break-glass process.
11. Cross-tenant/branch and cross-user access attempts are denied server-side.
12. Recovery Inbox access, assignment, decisions and reset events are audited without secrets.
13. AI answers from this approved document, refuses to collect secrets, and cannot approve/reset accounts.
14. OTP endpoints, UI, providers and APIs remain absent/disabled.
15. Verify build, migrations, database persistence, mobile UI, reload/restart and regression tests; report PASS/FAIL/PARTIAL/NOT TESTED with evidence.

## 10. Change control
Implement on `phase-0-1-preview-foundation` only, using the existing Preview Neon database. Do not merge unrelated branches, touch main/Production, alter Production secrets/services, migrate to Supabase, or modify PRINT CHARU. Back up Preview data before migrations. Documentation is not proof of implementation; report each acceptance test honestly.
