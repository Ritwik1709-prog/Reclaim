# RECLAIM — Viva & Technical Defense Guide

## 1. React.js Concepts Used

- **Route-Based Code Splitting**: `React.lazy` and `Suspense` in `client/src/App.tsx` keep `/about`, `/admin/*`, and authenticated workspace pages in separate JS bundles.
- **Server-State Management**: `@tanstack/react-query` manages caching, background refetching (`refetchInterval` for notification badge), and query invalidation after mutations.
- **Form Validation**: `react-hook-form` paired with `@hookform/resolvers/zod` validates inputs declaratively on the client before submitting to Zod-validated server endpoints.
- **Context & Route Guards**: `AuthContext` resolves `/api/v1/auth/me` via HTTP-only cookies; `ProtectedRoute` enforces authentication and role checks on UI routes (while recognizing the server as the true authorization boundary).
- **Reusable Design System**: Accessible `Input`, `Select`, `Textarea`, `Button`, `Badge`, `Modal`, `Alert`, `ReportCard`, and `ImageUploader` components with ARIA attributes and keyboard Escape handling.

## 2. Node.js & Express Concepts Used

- **Layered Architecture**: Routes -> Middleware -> Thin Controllers -> Domain Services -> Mongoose Models.
- **Middleware Pipeline**: `requestIdMiddleware`, `helmet`, `cors`, `express.json({ limit: '256kb' })`, `cookieParser`, `noSqlSanitizer`, `csrfOriginProtection`, `express-rate-limit`, `validateBody`/`validateQuery`, and centralized `errorHandler`.
- **Async Error Handling**: `asyncHandler` forwards rejected promises cleanly to the centralized error middleware.
- **Testable App Factory**: `createApp()` in `server/src/app.ts` decouples Express initialization from `app.listen()` so Supertest integration tests run directly against the app instance.

## 3. MongoDB & Mongoose Concepts Used

- **Schema Separation**: `reports` holds public attributes; `privateevidences` holds encrypted notes and HMAC-hashed verification answers.
- **Compound & Partial Unique Indexes**: `{ lostReportId: 1, foundReportId: 1 }` prevents duplicate match records; partial unique index on `claims` (`{ foundReportId: 1, claimantId: 1 }`) prevents duplicate active claims while permitting re-submission after rejection up to attempt limits.
- **TTL Index**: `sessions.expiresAt` automatically expires stale session documents.
- **Atomic Conditional Updates**: `ReportModel.findOneAndUpdate({ _id, status: { $in: ['active', 'claim_pending'] } }, ...)` prevents two competing claims from reserving the same item simultaneously.

## 4. Likely Faculty Counterquestions & Accurate Answers

1. **Q: Why didn't you use an LLM / OpenAI API for matching?**
   - *A*: External AI APIs introduce cost, latency, network dependency, and non-deterministic black-box probabilities. RECLAIM's deterministic weighted scoring (`scoreReportPair`) is 100% reproducible, runs in-process in `O(T_a + T_b)` time, tracks missing-attribute `evidenceCoverage` explicitly, and provides exact per-dimension explanations.
2. **Q: How do you prevent a finder or claimant from cheating?**
   - *A*: Self-claiming is blocked (`403`). Claimants cannot see expected answers or per-question pass/fail results. Duplicate active claims are blocked (`409`), attempts are capped at 3 per report, and claimants cannot approve their own claims (`403`).
3. **Q: What happens if two users claim and get approved at the exact same millisecond?**
   - *A*: Claim approval executes an atomic conditional `findOneAndUpdate` requiring the report status to be `active` or `claim_pending`. Only one operation can transition the document to `reserved`; the second receives `409 Conflict`.
4. **Q: Why store recovery codes hashed AND encrypted?**
   - *A*: The verified claimant needs to read their single-use code (`codeEncrypted` via AES-256-GCM) to present it at physical handover, while the server validates the finder's submitted code using SHA-256 + `timingSafeEqual` against `codeHash` without exposing the code to the finder beforehand.
5. **Q: Is frontend route protection enough for admin security?**
   - *A*: No. `ProtectedRoute` only improves UX. Every `/api/v1/admin/*` route enforces `requireAuth` and `requireRole('admin')` on the Express server, and public registration hardcodes `role: 'user'`.
