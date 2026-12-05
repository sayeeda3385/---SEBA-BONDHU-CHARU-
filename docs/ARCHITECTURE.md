# SEBA BONDHU CHARU — Architecture & Operations

Last verified: 2026-12-06

## Environments and source of truth

- Repository: `sayeeda3385/---SEBA-BONDHU-CHARU-`
- Canonical Preview branch: `fix/preview-map-category-booking-security-audit-2026-12-01`
- Render Preview: `https://seba-bondhu-charu-preview.onrender.com`
- Preview database: Neon project `floral-tooth-74362485`, branch `br-super-glade-bid7cq35`, database `seba_bondhu_preview`.
- Production is separate and must not be changed from this workflow. Do not merge Preview into Production or change the Production database without explicit approval.

Render auto-deploys commits from the canonical Preview branch. A green GitHub check is necessary but not sufficient: the corresponding Render deploy must also become `live`, then the app needs a browser-level smoke test.

## Main code ownership

| Area | Main file | Responsibility |
|---|---|---|
| HTTP routes, authentication, authorization | `server.ts` | API endpoints, role guards, request limits, registration and booking workflows |
| Persistent state and migrations | `src/server/store.ts` | Neon `app_state`, serialized writes, backups, idempotent startup migrations |
| Domain rules | `src/lib/domain.ts` | Location normalization/search, hierarchy repair, coordinate resolution, distance and business rules |
| Shared data contracts | `src/lib/types.ts` | User, provider, category, booking and location types |
| Registration address selection | `src/components/RegistrationLocationSelector.tsx` | Division/district/upazila/thana/union/ward/village selection and address geocoding |
| Provider map | `src/components/ServiceMapView.tsx` | OSM map display, coordinate grouping, area/exact labels |
| Admin operations | `src/components/AdminDashboard.tsx` | Review inbox, location/category management and provider administration |
| API client | `src/lib/api.ts` | Typed frontend-to-backend requests |

## Persistent data model

The Preview app currently stores the application state in one JSONB row:

- `public.app_state`: canonical live Preview state, row `id = 1`.
- `public.app_state_backups`: snapshots created before supported migrations and admin operations.
- The server serializes writes through the persistence queue. Do not edit `app_state.state` directly unless the change is narrowly scoped, backed up first, and verified after write.
- Startup migrations must be idempotent, preserve permanent IDs and references, take a backup before changing persisted state, and await the persistence queue before serving requests.

The current Preview snapshot has 7,484 location records, 598 provider profiles, 58 categories and 15 user accounts. These are point-in-time counts; re-query Neon before relying on them.

## Location and map rules

1. The hierarchy is Division → District → Upazila / Police Station / City Corporation → Union / Municipality / Ward → Village / Area.
2. Upazila and Police Station are different entity types. Police stations may be children of a district or an upazila; unions must be children of an upazila.
3. Every location's `aliases` must be an array. Legacy null, string and object values are normalized at the domain boundary and by the persistent startup migration.
4. A coordinate is usable only when both latitude and longitude are finite and within Bangladesh bounds (latitude 20.5–26.8, longitude 88–93). Never show `0,0`, a partial pair, or a guessed Dhaka/Patiya fallback.
5. Missing coordinates remain null. Do not invent storefront GPS. Distinguish exact/profile-supplied coordinates from area-level map references.
6. Area-level coordinates are approximate. Several profiles may share one area coordinate; map markers must remain at the stored point and be grouped, not jittered into invented locations.
7. Provider coordinate resolution must prefer the most specific supported location. Do not fall back to a distant parent centroid when a more specific selected location lacks coordinates.
8. When geocoding, preserve the source and precision. A geocoder result is not proof of a shop entrance.

## Authentication and profile ownership

- The product intentionally has no OTP flow. Phone verification remains `unverified` until a supported manual process changes it.
- A matching unverified phone number is not proof that a person owns an existing community listing. Registration must never auto-link or overwrite an unclaimed provider profile based only on phone equality.
- Potential profile matches are flagged in the Admin pending-review inbox. Only a Super Admin can perform the explicit merge workflow after checking ownership; the merge requires matching phone numbers and a typed confirmation.
- Self-registration cannot assign Admin or Super Admin roles. Backend route guards remain authoritative.
- Login and registration are rate-limited by client IP; login also has per-phone failure protection.

## Verification commands

Run from the repository root:

```bash
npm run lint
npm test
npm run build
```

The GitHub Actions workflow named **Preview quality checks** runs TypeScript checks, unit tests and the production build. Do not merge a change with a failing check.

## Safe change workflow

1. Start from the canonical Preview branch and inspect current files/data before editing.
2. Make one focused fix at a time; add a regression test for each corrected defect.
3. Run lint, tests and production build.
4. Confirm the Preview GitHub Actions run is green.
5. Confirm the exact Render deploy for that commit is `live`.
6. Check Render startup logs and Neon persistence revision; verify backups for data migrations.
7. Test the affected flow in the browser with a real Admin/Creator account before marking it complete.
8. Keep unrelated/stale branches separate. Do not merge all branches or delete old branches without compare, test and review.

## Latest verified repairs (Preview only)

- Normalized all 7,484 location alias fields to arrays; 10 malformed legacy alias values were repaired.
- Converted 5,124 invalid `0,0` location placeholders to null coordinates; no location records or IDs were deleted.
- Repaired 3 union parent references; hierarchy validation now reports zero invalid parent-type links and zero orphan parent references.
- Completed the Fuel & CNG category record and activated it because two existing provider profiles reference it.
- Changed the map to group shared stored coordinates instead of shifting pins around a centroid.
- Blocked automatic community-profile claims based only on an unverified phone match; possible matches now require manual review.

## Review queue counts are separate

At the last Preview audit:

- Provider profiles: 598 total — 107 verified, 398 unverified, 93 awaiting profile review.
- Publicly discovered candidate records: 417 total — 398 approved, 19 still pending.

The 417 candidate records are not 417 pending provider profiles. The Admin pending-review inbox reports the separate 93 provider profiles. The API reassigns pending reviews if their previous reviewer is no longer an active Admin/Super Admin.

## Known data-quality limitation

The current provider dataset contains 559 area-level pins and 39 exact/profile-supplied pins. There are 55 shared-coordinate groups covering 547 profiles, with the largest group containing 101 profiles. Grouped map markers prevent false spatial separation, but area-level points are not exact shop entrances. Continue replacing them only with verified address/GPS evidence and retain provenance.
