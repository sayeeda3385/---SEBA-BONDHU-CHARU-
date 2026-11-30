# SEBA BONDHU — AI Studio Patch Review

Date: 2026-11-30

## Review scope
Reviewed the three uploaded patch files in this folder against the current `phase-0-1-preview-foundation` branch.

## Findings

### 1. Patch baseline compatibility — PASS
All 15 source-file preimage blob hashes declared by `seba_15_source_files.patch` match the current Preview branch exactly:
- server.ts
- src/App.tsx
- src/components/AdminDashboard.tsx
- src/components/Header.tsx
- src/components/MobileBottomNav.tsx
- src/components/ProviderCard.tsx
- src/components/ProviderDetailModal.tsx
- src/components/ProviderWorkspace.tsx
- src/components/UserPanel.tsx
- src/lib/api.ts
- src/lib/domain.test.ts
- src/lib/domain.ts
- src/lib/types.ts
- src/server/gemini.ts
- src/server/store.ts

This is strong evidence that the source patch was generated from the current source baseline and is suitable for a controlled apply-check. It is not proof that the patch applies cleanly or that the resulting app passes tests.

### 2. Three patch files — overlap confirmed
- `seba_15_source_files.patch`: 15 source files.
- `seba_bun_lock.patch`: bun.lock only.
- `seba_all_16_files.patch`: the same 15 source files plus bun.lock.

Do not apply `seba_15_source_files.patch` together with `seba_all_16_files.patch`. The combined patch already includes the source patch. The standalone lock patch also overlaps with the combined patch.

### 3. Blocker: production storage fallback — DO NOT ACCEPT
The proposed `src/server/store.ts` change allows production to continue with a local JSON file when `DATABASE_URL` is missing. On ephemeral/container hosting this can cause data loss or non-durable writes. Production should fail closed when its persistent database configuration is missing. This change must be removed or redesigned before merge.

### 4. Blocker: ephemeral production session secret — DO NOT ACCEPT
The proposed change replaces the production startup error for a missing/short `SESSION_SECRET` with a random runtime secret. A restart changes the secret and invalidates existing sessions; it also hides a required deployment configuration error. Keep the production startup guard and configure a stable secret of at least 32 characters in the Preview service environment (not in source code or this repository).

### 5. Session refresh design — requires security tests
The patch reuses the same refresh token instead of rotating it. This may address concurrent-tab refresh races, but refresh-token replay and revocation behavior must be tested. Add tests for concurrent refresh, logout/revocation, expired session, stolen/replayed refresh token, and cookie attributes before accepting this change.

### 6. Remaining validation
The patch contents were inspected, but no patch was applied, no dependencies were installed, and no lint/test/build or Preview smoke test was run in this review. No source code, production service, database, or deployment was changed.

## Recommendation
1. Keep this patch archive branch separate.
2. Prepare a corrected source patch that retains the production database and stable-session-secret guards.
3. Apply exactly one patch in a disposable Preview worktree and run apply-check, lint, tests, build, then Preview smoke tests.
4. Only after those checks, open/update a draft PR for human review. Do not merge or deploy automatically.

## Authentication constraint
Do not introduce OTP verification. Mobile-number registration/login must remain password-based, with phone number marked unverified.
