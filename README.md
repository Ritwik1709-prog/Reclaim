# RECLAIM — Intelligent Lost and Found Matching and Ownership Verification Platform

> *Everything lost deserves a way back.*

RECLAIM is a campus-focused lost-and-found platform that goes beyond static listings by combining **explainable deterministic matching**, **confidential ownership verification**, **controlled claim approval**, **single-use handover confirmation**, **session security controls**, and an **auditable recovery history**.

---

## Core Capabilities

1. **Explainable Intelligent Matching**: Deterministic weighted scoring across category (20%), title & description (25%), campus zone & location (20%), colour (10%), brand & model (15%), and temporal compatibility (10%), with contradiction penalties and separate `evidenceCoverage` tracking.
2. **Confidential Ownership Verification**: Public listings are strictly separated from `privateevidences`. Verification answers are normalized and compared via keyed HMAC-SHA256 digests (`crypto.timingSafeEqual`); supporting ownership evidence is encrypted at rest with AES-256-GCM. Private photos are fetched with credentials via `/api/v1/uploads/private/:fileId` and previewed securely in the UI.
3. **Live Camera Capture & Required Found-Item Photos**: Found-item reporting enforces a required item photograph both in the UI and API (`400 VALIDATION_ERROR` if omitted) and provides inline camera capture (`getUserMedia`) with clean track cleanup and `capture="environment"` file-upload fallback.
4. **Controlled Claim Approval & State Machine**: Enforces valid state transitions, blocks self-claims and duplicate active claims, and uses atomic conditional updates to reserve found items against concurrent competing claims.
5. **Secure Handover Confirmation**: Approving a claim issues an expiring 8-character single-use confirmation code visible only to the verified claimant while pending. Physical handover confirmation atomically closes the recovery, claim, and linked reports.
6. **Session Security, Integrity Audit & Administration**: User-initiated multi-device logout (`POST /api/v1/auth/logout-all`), admin session revocation (`POST /api/v1/admin/users/:id/revoke-sessions`), flagged report moderation, dispute arbitration, cross-collection integrity inspection (`GET /api/v1/admin/integrity`), orphan upload cleanup (`POST /api/v1/admin/uploads/cleanup-orphans`), and chronological audit logs.
7. **Interactive Cinematic Narrative (`/about`)**: *"The Anatomy of Recovery"* uses 9 scroll-controlled scenes (`1,124` WebP frames across `720p` and `1080p` delivery tiers), HTML Canvas 2D bounded LRU caching, GSAP ScrollTrigger choreography, `prefers-reduced-motion` static fallback, and optional `VITE_CINEMATIC_ASSET_BASE_URL` CDN offloading.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, React Router, Tailwind CSS, TanStack Query, React Hook Form, Zod, GSAP + ScrollTrigger, Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Mongoose, Zod, bcryptjs, Helmet, Multer 2.x, `@aws-sdk/client-s3`, express-rate-limit
- **Database**: MongoDB Community Server (development) / MongoDB Atlas Replica Set (production)
- **Testing & CI**: Vitest, React Testing Library, Supertest, Playwright, `@axe-core/playwright`, ESLint, `tsc`, GitHub Actions (`.github/workflows/ci.yml`)

---

## Repository Structure

```
RECLAIM/
├── .github/workflows/ci.yml  # GitHub Actions lint, typecheck, unit, integration, build & E2E workflow
├── client/                   # React + TypeScript + Vite SPA (vercel.json SPA & CDN cache headers)
│   └── public/cinematic/     # Generated 720p/1080p WebP sequence frames, posters & manifest.json
├── server/                   # Express + TypeScript + Mongoose REST API (/api/v1)
├── tests/e2e/                # Playwright end-to-end & cinematic scroll verification tests
├── scripts/                  # E2E runner & FFmpeg cinematic asset pipeline
├── docs/                     # Requirements, Architecture, DB, Matching, API, Security & Traceability docs
├── .env.example              # Environment variable contract (local & production S3/Atlas)
├── render.yaml               # Render backend deployment blueprint (workspace-aware + S3 env contract)
└── package.json              # Root npm workspace scripts
```

---

## Local Development Setup

### Prerequisites

- Node.js >= 20 (`v24.16.0` verified)
- MongoDB Community Server (`mongod` v8.x)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and adjust values if needed:

```bash
cp .env.example .env
```

### 3. Seed Development Data (Optional)

Ensure MongoDB is running at `MONGODB_URI` (`mongodb://127.0.0.1:27017/reclaim_dev`), then run:

```bash
npm run seed
```

### 4. Start Development Servers

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`

---

## Verification & Testing Commands

```bash
npm run lint              # ESLint across server & client
npm run typecheck         # TypeScript strict type checking
npm run test              # Server unit tests + Client component & cinematic tests
npm run test:integration  # Supertest API & admin integrity integration suite vs isolated mongod
npm run build             # Production build for server (tsc) and client (Vite)
npm run test:e2e          # Playwright end-to-end recovery + cinematic + axe-core + responsive checks
```

---

## Deployment Readiness

- **Frontend (Vercel)**: `client/vercel.json` excludes `/assets/*` and `/cinematic/*` from SPA fallback rewrites and applies immutable CDN cache headers for cinematic WebP frames. Set `VITE_API_BASE_URL` to your backend `/api/v1` URL and optionally set `VITE_CINEMATIC_ASSET_BASE_URL` to offload `/cinematic/*` frames/posters to an external CDN.
- **Backend (Render)**: `render.yaml` builds from workspace root (`npm ci --include=dev && npm run build --workspace=server`), starts with `npm run start --workspace=server`, monitors `/api/v1/health` (reporting database connectivity and replica-set transaction support), enforces `COOKIE_SECURE=true` / `COOKIE_SAME_SITE=none`, and configures `STORAGE_DRIVER=s3` (`S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, optional `S3_PUBLIC_BASE_URL`).
- **Database (MongoDB Atlas)**: Set `MONGODB_URI` to an Atlas replica-set SRV URI for transaction support and verify connectivity via `/api/v1/health` and `/api/v1/ready`.
- **CI/CD**: `.github/workflows/ci.yml` executes lint, typecheck, unit tests, integration tests against MongoDB 8 replica set, production builds, and Playwright E2E checks on pushes/PRs.

---

## Documentation Index

- [Project Requirements](docs/PROJECT_REQUIREMENTS.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [MongoDB Database Design](docs/DATABASE.md)
- [Matching Algorithm](docs/MATCHING_ALGORITHM.md)
- [REST API Reference](docs/API.md)
- [Security & Threat Model](docs/SECURITY.md)
- [Test Report](docs/TEST_REPORT.md)
- [Rubric Traceability Matrix](docs/RUBRIC_TRACEABILITY.md)
- [Live Demo Script](docs/DEMO_SCRIPT.md)
- [Viva Technical Defense Guide](docs/VIVA_GUIDE.md)
