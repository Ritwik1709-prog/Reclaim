# RECLAIM — MongoDB Database Architecture

## 1. Collections Overview

RECLAIM uses nine Mongoose-modeled MongoDB collections with strict separation between public and confidential records:

| Collection | Purpose | Sensitive Protections |
|---|---|---|
| `users` | Campus user & admin accounts | `passwordHash` has `select: false`; excluded from DTOs |
| `sessions` | Server-side session tracking | Stores `tokenHash` (SHA-256), never raw cookie token; TTL index on `expiresAt` |
| `reports` | Public lost & found item listings | Contains ONLY public attributes and public image metadata |
| `privateevidences` | Confidential notes, verification prompts, private photo | Separate collection; `answerHash` (HMAC-SHA256), AES-256-GCM encrypted notes |
| `matches` | Ranked lost/found pairings & score breakdown | Unique compound index on `(lostReportId, foundReportId)` |
| `claims` | Ownership claims & automated check summary | Encrypted `supportingEvidenceEncrypted`; partial unique index blocks duplicate active claims |
| `recoveryrecords` | Handover coordination & confirmation code | `codeHash` (SHA-256) + AES-256-GCM `codeEncrypted` (claimant-only while pending) |
| `notifications` | Persisted per-user activity alerts | Scoped strictly by `userId` |
| `auditlogs` | Immutable security & workflow trail | Append-only (`updatedAt: false`); sensitive inputs redacted |

## 2. Relationships

```
User (1) ────< (N) Report (Public)
                  │
                  ├── (0..1) PrivateEvidence (Confidential Notes + HMAC Prompts)
                  ├── (N) Match (lostReportId ↔ foundReportId)
                  └── (N) Claim (claimantId → User, finderId → User)
                             │
                             └── (0..1) RecoveryRecord (Single-use Handover)
```

## 3. Indexes

- **`users`**:
  - `{ email: 1 }` (`unique: true`)
  - `{ role: 1, status: 1 }`
- **`sessions`**:
  - `{ tokenHash: 1 }` (`unique: true`)
  - `{ expiresAt: 1 }` (`expireAfterSeconds: 0` TTL auto-cleanup)
  - `{ userId: 1, revokedAt: 1 }`
- **`reports`**:
  - `{ type: 1, category: 1, status: 1, createdAt: -1 }` (indexed candidate matching & explore queries)
  - `{ type: 1, status: 1, locationZone: 1, incidentDate: -1 }`
  - `{ reporterId: 1, status: 1, createdAt: -1 }`
  - `{ flaggedForReview: 1, status: 1 }`
  - Text index on `{ title: 'text', description: 'text', brand: 'text', modelName: 'text' }`
- **`privateevidences`**:
  - `{ reportId: 1 }` (`unique: true`)
  - `{ ownerId: 1 }`
- **`matches`**:
  - `{ lostReportId: 1, foundReportId: 1 }` (`unique: true` prevents duplicates)
  - `{ lostReportId: 1, score: -1 }`
  - `{ foundReportId: 1, score: -1 }`
- **`claims`**:
  - `{ foundReportId: 1, claimantId: 1 }` (`unique: true`, partialFilterExpression: `status in ['submitted', 'under_review', 'approved', 'disputed']`)
  - `{ claimantId: 1, status: 1, createdAt: -1 }`
  - `{ finderId: 1, status: 1, createdAt: -1 }`
  - `{ foundReportId: 1, status: 1 }`
- **`recoveryrecords`**:
  - `{ claimId: 1 }` (`unique: true`)
  - `{ status: 1, completedAt: -1 }`
- **`notifications`**:
  - `{ userId: 1, isRead: 1, createdAt: -1 }`
- **`auditlogs`**:
  - `{ entityType: 1, entityId: 1, createdAt: -1 }`
  - `{ createdAt: -1 }`

## 4. CRUD & Lifecycle Rules

- **Create**: Reports insert into `reports` and conditionally `privateevidences`, then trigger match evaluation.
- **Read**: Public endpoints query only `reports` and map through `toPublicReportDTO`; owner/admin views decrypt `privateevidences` only after authorization.
- **Update**: Eligible reports can be edited while status is `active` or `claim_pending`; `reserved`, `recovered`, and `removed` reports reject edits (`409 Conflict`).
- **Delete / Archive**: Eligible reports transition to `archived` (soft archival preserving audit integrity) and clear pending match suggestions.
