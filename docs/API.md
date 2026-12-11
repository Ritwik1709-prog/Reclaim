# RECLAIM — REST API Reference (`/api/v1`)

All endpoints return a consistent JSON envelope:

- **Success**: `{ "success": true, "data": { ... }, "requestId": "..." }`
- **Error**: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] }, "requestId": "..." }`

## 1. Health & Readiness

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Liveness & DB status (`status: "ok"`, `database: "connected" \| "disconnected"`, `transactionsSupported: boolean`) |
| `GET` | `/api/v1/ready` | Public | Readiness probe (`200` when MongoDB connected, `503` otherwise, with `database` and `transactionsSupported`) |

## 2. Authentication & Profile (`/api/v1/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a standard campus user (`role` forced to `user`) and set HTTP-only session cookie |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user, create server-side session, set HTTP-only cookie |
| `POST` | `/api/v1/auth/logout` | Optional | Revoke current session in MongoDB and clear session cookie |
| `POST` | `/api/v1/auth/logout-all` | Required | Revoke every active session for the current user (`revokedCount`) and clear session cookie |
| `GET` | `/api/v1/auth/me` | Required | Retrieve current authenticated user profile |
| `PATCH` | `/api/v1/auth/profile` | Required | Update allowlisted profile fields (`fullName`, `campusIdNumber`, `department`, `phoneNumber`) |

**Example `POST /api/v1/auth/login` Request:**
```json
{ "email": "aarav.student@campus.edu", "password": "Password123" }
```
**Error (`401`):**
```json
{
  "success": false,
  "error": { "code": "INVALID_CREDENTIALS", "message": "Invalid email or password" },
  "requestId": "..."
}
```

## 3. Lost & Found Reports (`/api/v1/reports`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/reports` | Public | Search/filter public active & claim-pending reports (`type`, `category`, `locationZone`, `q`, `page`, `limit`) |
| `GET` | `/api/v1/reports/mine` | Required | List authenticated user's own reports |
| `POST` | `/api/v1/reports` | Required | Create lost or found report + private evidence; triggers matching engine (`publicImage` and at least one `verificationPrompts` entry are required when `type === "found"`) |
| `GET` | `/api/v1/reports/:id` | Optional | Get public report detail (owner/admin also receive `privateEvidence`) |
| `PATCH` | `/api/v1/reports/:id` | Owner/Admin | Update eligible report (blocked if `reserved`, `recovered`, or `removed`) and re-run matching |
| `DELETE` | `/api/v1/reports/:id` | Owner/Admin | Soft-archive eligible report and clear pending matches |
| `POST` | `/api/v1/reports/:id/flag` | Required | Flag listing for administrative moderation review |

## 4. Intelligent Matching (`/api/v1/matches`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/matches` | Required | List ranked matches involving the authenticated user's reports |
| `GET` | `/api/v1/matches/:id` | Participant/Admin | Inspect dimension-by-dimension score breakdown & reasons |
| `POST` | `/api/v1/matches/:id/dismiss` | Participant | Dismiss match from the viewer's queue |

## 5. Claims & Verification (`/api/v1/claims`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/claims` | Required | Submit claim with answers to private prompts & encrypted supporting evidence |
| `GET` | `/api/v1/claims/mine` | Required | List claims submitted by current user (never exposes prompt pass/fail details) |
| `GET` | `/api/v1/claims/incoming` | Required | List claims targeting current user's found reports (includes `automatedCheck` & decrypted evidence) |
| `GET` | `/api/v1/claims/:id` | Participant/Admin | Get claim details scoped to viewer role |
| `POST` | `/api/v1/claims/:id/cancel` | Claimant | Cancel pending claim |
| `POST` | `/api/v1/claims/:id/review` | Finder/Admin | Transition claim (`under_review`, `approved`, `rejected`, `disputed`); approval atomically reserves item & generates recovery code |

## 6. Recovery & Handover (`/api/v1/recoveries`)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/recoveries` | Required | List active and historical recovery workflows for current user |
| `GET` | `/api/v1/recoveries/:id` | Participant/Admin | View handover details (claimant sees `confirmationCode` while `pending`) |
| `POST` | `/api/v1/recoveries/:id/confirm` | Finder/Admin | Validate single-use confirmation code, complete recovery, and update claim & reports |

## 7. Notifications & Uploads

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | Required | Paginated in-app notifications + `unreadCount` |
| `PATCH` | `/api/v1/notifications/:id/read` | Owner | Mark notification as read |
| `PATCH` | `/api/v1/notifications/read-all` | Required | Mark all user notifications as read |
| `POST` | `/api/v1/uploads/images?visibility=public|private` | Required | Upload JPEG/PNG/WebP image validated via magic-byte signature and tracked in `uploadedfiles` |
| `GET` | `/api/v1/uploads/public/:fileId` | Public | Stream public report image from active storage adapter (`local` or `s3`) |
| `GET` | `/api/v1/uploads/private/:fileId` | Owner/Participant/Admin | Retrieve access-controlled private evidence image (`private, no-store`) |

## 8. Administration (`/api/v1/admin`)

All endpoints require `role === 'admin'`:
- `GET /api/v1/admin/overview` — Platform operational metrics
- `GET /api/v1/admin/reports/flagged` — Flagged & moderated reports queue
- `POST /api/v1/admin/reports/:id/moderate` — Clear flag, archive, remove, or restore listing
- `GET /api/v1/admin/disputes` — Disputed & inconsistency-flagged claims queue
- `POST /api/v1/admin/disputes/:id/resolve` — Resolve disputed claim (`under_review`, `approved`, `rejected`)
- `GET /api/v1/admin/users` — List registered users
- `PATCH /api/v1/admin/users/:id/status` — Suspend/restore user (revoking active sessions)
- `POST /api/v1/admin/users/:id/revoke-sessions` — Explicitly revoke all active sessions for a target user (`revokedCount`)
- `GET /api/v1/admin/integrity` — Run cross-collection MongoDB & upload storage integrity audit (`IntegrityAuditReport`)
- `POST /api/v1/admin/uploads/cleanup-orphans` — Purge unattached uploads older than 24 hours (`{ scanned, deleted, failed }`) and record an audit entry
- `GET /api/v1/admin/audit-logs` — Inspect chronological audit trail
