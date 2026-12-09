# RECLAIM — Automated Test & Build Report

All commands below were executed against the final codebase (`2026-12-08`) with zero skipped or relaxed assertions.

## 1. Summary of Executed Verification Gates

| Command | Scope | Result | Measured Output |
|---|---|---|---|
| `npm run lint` | ESLint (`server/src`, `server/tests`, `client/src`, `client/tests`) | **PASSED** | Exit code `0` (0 errors, 0 warnings) |
| `npm run typecheck` | TypeScript strict check (`tsc --noEmit`) | **PASSED** | Exit code `0` across server & client |
| `npm run test` | Server unit tests (`17`) + Client React component tests (`5`) | **PASSED** | `22 / 22` tests passed (`1.26s` server, `3.49s` client) |
| `npm run test:integration` | Supertest API integration suite vs isolated `mongod` v8.3.9 | **PASSED** | `8 / 8` integration scenarios passed (`6.22s`) |
| `npm run build` | Server `tsc` + Client `tsc -b && vite build` | **PASSED** | Exit code `0`; `1710` modules bundled in `3.83s` |
| `npm run test:e2e` | Playwright Chromium E2E + `axe-core` + 6 viewports (`360–1920px`) | **PASSED** | `1 / 1` comprehensive 15-step workflow passed (`18.0s`) |

## 2. Detailed Coverage Breakdown

### Server Unit Tests (`17/17` Passed)
- `server/tests/unit/matching.test.ts` (`9` tests): text normalization, stopword removal, colour family mapping, strong match scoring, incompatible category rejection, contradictory model downgrade, implausible chronology downgrade, missing-attribute `evidenceCoverage` tracking, custom thresholds.
- `server/tests/unit/verificationAndStateMachine.test.ts` (`8` tests): HMAC verification answer normalization & timing-safe comparison, AES-256-GCM encryption/decryption & tamper detection, recovery code generation, claim & report state machine transitions, PNG/JPEG/WebP magic-byte signature validation & SVG rejection.

### Client React Component Tests (`5/5` Passed)
- `client/tests/components.test.tsx` (`5` tests): `ReportCard` rendering & link routing, `LoginPage` Zod validation & error rendering, `MatchDetailPage` score breakdown & action rendering, `IncomingClaimsPage` verification prompt summary & approval controls, `EmptyState` rendering.

### API Integration Tests (`8/8` Passed against isolated `mongod` v8.3.9)
- `server/tests/integration/api.integration.test.ts` (`8` test blocks):
  1. Health (`/api/v1/health`) and readiness (`/api/v1/ready`) checks.
  2. Registration, role hardening (`user` forced), duplicate email (`409`), invalid login (`401`), logout session invalidation.
  3. RBAC enforcement blocking standard users from `/api/v1/admin/*` (`403`).
  4. Image upload magic-byte rejection of disguised SVG (`400`), PNG acceptance (`201`), private image access control (`403` vs `200`).
  5. Lost & found CRUD, public/private data isolation, automatic match generation, match ownership check (`403`), report editing.
  6. Self-claim rejection (`403`), incorrect answer flagging without leakage, duplicate active claim rejection (`409`), self-approval rejection (`403`), atomic reservation & competing claim block (`409`), edit lock (`409`).
  7. Claimant-only single-use confirmation code retrieval, invalid code rejection (`400`), handover completion, code reuse prevention (`409`), synchronized `completed`/`recovered` states, notifications read/mark-all.
  8. Report flagging, admin moderation, report archival, admin user suspension (with session revocation), audit logs, invalid ObjectId handling (`400`).

### Playwright End-to-End, Accessibility & Responsive Suite (`1/1` Passed)
- `tests/e2e/reclaim.spec.ts`:
  - `@axe-core/playwright` scan on `/` returned `0` violations.
  - Responsive horizontal overflow check (`scrollWidth <= innerWidth`) passed at `360px`, `390px`, `768px`, `1024px`, `1440px`, and `1920px`.
  - Complete 3-actor browser flow (`Alice` lost owner, `Bob` finder, `Charlie` unauthorized intruder): registration, lost report creation & editing, found report creation with confidential prompt, ranked match inspection, unauthorized match/admin blocking, wrong verification answer rejection, valid verification submission & approval, single-use code handover, notifications, and reload-persisted recovery history.

## 3. Unverified / Blocked Scope

- **Live Cloud Deployment Smoke Test**: Live production URLs (Vercel frontend, Render backend, MongoDB Atlas, persistent object storage) have **not** been deployed or smoke-tested yet because external hosting credentials/accounts are not present in this workspace. Deployment manifests (`render.yaml`, `client/vercel.json`, `.env.example`) are prepared and ready.
