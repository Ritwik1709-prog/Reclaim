# RECLAIM — System Architecture

## 1. High-Level Architecture

RECLAIM follows a decoupled client-server monorepo architecture:

- **Frontend (`client/`)**: React 18 + TypeScript + Vite SPA styled with Tailwind CSS, using React Router v6 for lazy-loaded route splitting, TanStack Query for server-state caching, and React Hook Form + Zod for client validation.
- **Backend (`server/`)**: Node.js + Express + TypeScript REST API (`/api/v1/*`) organized into thin controllers, independent domain services, Zod request validators, security middleware, and Mongoose models.
- **Database (`MongoDB`)**: MongoDB Community Server (local) / MongoDB Atlas (production) storing 9 collections with explicit separation between public `reports` and confidential `privateevidences`.

```
Browser (React SPA)
  │  HTTPS / HTTP-Only Cookie (reclaim_sid) + X-Requested-With
  ▼
Express API (/api/v1)
  ├── Security Middleware (Helmet, CORS, Rate Limit, CSRF Origin, NoSQL Sanitizer)
  ├── Validation Middleware (Zod schemas)
  ├── Auth & RBAC Middleware (Session lookup + User status check + Role guard)
  ├── Thin Controllers
  └── Domain Services
        ├── authService
        ├── reportService ──► matchingService (Weighted Scoring + Explanations)
        ├── claimService (HMAC Verification + AES-256-GCM + Atomic Reservation)
        ├── recoveryService (Single-Use Code Validation + State Sync)
        ├── notificationService
        ├── storageService (Magic-Byte Verification + Public/Private Isolation)
        ├── adminService
        └── auditService
  │
  ▼
MongoDB (Mongoose ODM)
```

## 2. Request Lifecycle

1. `requestIdMiddleware` attaches or preserves `X-Request-Id` for correlation.
2. `helmet` sets security headers; `cors` enforces `ALLOWED_ORIGINS` with `credentials: true`.
3. `express.json({ limit: '256kb' })` parses bounded JSON payloads; `noSqlSanitizer` strips `$` and `.` keys.
4. `csrfOriginProtection` validates `Origin` and CSRF headers on state-changing methods.
5. Route middleware applies rate limiting (`authRateLimiter` / `sensitiveActionRateLimiter` / `apiRateLimiter`), authentication (`requireAuth` / `optionalAuth`), RBAC (`requireRole('admin')`), and Zod validation (`validateBody` / `validateQuery`).
6. Controllers delegate to services and return consistent JSON envelopes: `{ success: true, data, requestId }`.
7. Errors propagate to `errorHandler`, returning `{ success: false, error: { code, message, details? }, requestId }`.

## 3. Authentication Flow

1. User submits credentials to `POST /api/v1/auth/login` or `POST /api/v1/auth/register`.
2. Password is verified or hashed with `bcryptjs` (12 salt rounds).
3. Server generates a 32-byte random opaque session token, stores its SHA-256 digest in `sessions` with an `expiresAt` TTL index, and sets an `httpOnly` cookie (`reclaim_sid`).
4. Protected routes hash the cookie token and verify both an unrevoked, unexpired `Session` and an `active` `User`.
5. `POST /api/v1/auth/logout` marks `revokedAt` on the session and clears the cookie.

## 4. Verification & Recovery Workflow

1. **Found Report Intake**: Finder defines 1–3 verification questions. Expected answers are normalized and stored as keyed HMAC-SHA256 digests (`reportId:promptId:normalizedAnswer`) in `privateevidences`. Confidential notes are encrypted with AES-256-GCM.
2. **Claim Submission**: Claimant answers the public questions and submits encrypted supporting evidence. Server computes HMAC digests and compares with `crypto.timingSafeEqual`. Automated match counts and inconsistency flags are stored on the claim for the reviewer—never revealed to the claimant.
3. **Controlled Approval**: Finder or admin approves the claim. Server atomically updates the Found Report from `active`/`claim_pending` to `reserved` via conditional `findOneAndUpdate`, preventing concurrent competing claims from reserving the same item.
4. **Handover Confirmation**: Approval creates a `RecoveryRecord` with a random 8-character single-use code (stored hashed with SHA-256 for verification and encrypted for claimant-only retrieval). During physical handover, the finder submits the claimant's code to `POST /api/v1/recoveries/:id/confirm`, atomically completing the recovery, updating claim (`completed`) and report (`recovered`) states, notifying both parties, and recording an audit log.
5. **Replica-Set Note**: When deployed on MongoDB Atlas (replica set), multi-document ACID transactions are supported; on standalone local MongoDB instances, conditional atomic `findOneAndUpdate` guards ensure single-winner state transitions.
