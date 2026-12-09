# RECLAIM — Security Architecture & Threat Model

## 1. Threat Model & Mitigations

| Threat | Mitigation Implemented |
|---|---|
| **Privilege Escalation on Registration** | `registerUser` forces `role: 'user'`; `registerSchema` excludes `admin` from `affiliation`; `requireRole('admin')` enforces RBAC server-side. |
| **Credential Theft / Weak Hashing** | Passwords hashed with `bcryptjs` (12 salt rounds); `passwordHash` has `select: false` and is omitted from all DTOs. |
| **Account Enumeration** | `POST /api/v1/auth/login` returns generic `"Invalid email or password"` (`401`) for both unknown emails and bad passwords. |
| **Session Hijacking / Stale Sessions** | Random 32-byte tokens stored as SHA-256 hashes in `sessions` with TTL expiry; `httpOnly` cookie flags; logout and admin suspension revoke sessions immediately. |
| **CSRF on Cookie Auth** | `SameSite` cookie attribute (`lax` local / `none` cross-origin HTTPS), strict CORS origin allowlist, `Origin` verification, and `X-Requested-With` validation in `csrfOriginProtection`. |
| **Confidential Evidence Leakage** | Private notes, verification prompts, and private photos live in `privateevidences`; public endpoints map through `toPublicReportDTO`; claimants never see expected answers or per-question pass/fail results. |
| **Verification Guessing / Brute Force** | Answers normalized & checked via keyed HMAC-SHA256 + `crypto.timingSafeEqual`; `MAX_CLAIM_ATTEMPTS_PER_REPORT = 3`; `sensitiveActionRateLimiter`; `MAX_ATTEMPTS = 5` on recovery confirmation codes. |
| **Competing Claims Race Condition** | Approval uses atomic conditional `ReportModel.findOneAndUpdate({ _id, status: { $in: ['active', 'claim_pending'] } }, { $set: { status: 'reserved' } })`. |
| **Recovery Code Reuse** | `RecoveryRecordModel.findOneAndUpdate({ _id, status: 'pending' }, { $set: { status: 'completed' } })` guarantees single-use completion. |
| **NoSQL Injection & Mass Assignment** | All bodies/queries validated with Zod schemas (`.strict()` on updates), `$`/`.` keys stripped in `noSqlSanitizer`, explicit field allowlists in services. |
| **Malicious File Uploads / Stored XSS** | Multer 2.x memory storage + `detectImageSignature` magic-byte verification (JPEG/PNG/WebP only); SVG/HTML/executables rejected; private files stored outside static web root behind authorized controller. |

## 2. Cryptographic Keys & Environment Secrets

- `SESSION_SECRET`: Signs/supports session security configuration (minimum 32 chars).
- `VERIFICATION_HMAC_SECRET`: Keyed HMAC-SHA256 secret for confidential challenge answers (`reportId:promptId:normalizedAnswer`).
- `EVIDENCE_ENCRYPTION_KEY`: 32-byte (64-hex-char) AES-256-GCM key protecting `confidentialNotesEncrypted`, `supportingEvidenceEncrypted`, and `codeEncrypted` at rest.
- Production startup (`server/src/config/env.ts`) refuses to boot if default development keys are left in place.

## 3. Known Residual Risks & Honest Limitations

1. **In-Memory Rate Limiter**: `express-rate-limit` uses process memory; horizontal multi-instance deployments would need a shared Redis store.
2. **No Email Verification / Password Reset**: Intentionally omitted rather than simulated; campus deployments can integrate an institutional SSO or SMTP relay in a future phase.
3. **Standalone Local Storage**: `LocalDiskStorageAdapter` writes uploads to local disk (`server/uploads`). Production hosting on ephemeral containers requires configuring persistent object storage (S3/R2/Cloudinary).
4. **MongoDB Transactions**: Multi-document transactions require a MongoDB replica set (standard on MongoDB Atlas); standalone local `mongod` relies on atomic single-document conditional `findOneAndUpdate` guards.
5. **Production Dependency Audit (`npm audit --omit=dev`)**:
   - `react-router-dom` (v6.x; patched in breaking v7.18.7): advisories for SSR `deserializeErrors()` (not applicable—RECLAIM is a client SPA), open-redirect normalization on untrusted paths (mitigated by static internal route targets), and trailing-slash ReDoS.
   - `zod` (v3.x; patched in breaking v4.6.7): memory exhaustion on oversized constrained collections (mitigated by `express.json({ limit: '256kb' })` and small `max()` bounds on array fields).
   - Server production runtime dependencies (`express`, `mongoose`, `bcryptjs`, `helmet`, `multer@2.x`, `cors`, `express-rate-limit`) reported 0 unresolved advisories.

