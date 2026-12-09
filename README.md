# RECLAIM — Intelligent Lost and Found Matching and Ownership Verification Platform

> *Everything lost deserves a way back.*

RECLAIM is a campus-focused lost-and-found platform that goes beyond static listings by combining **explainable deterministic matching**, **confidential ownership verification**, **controlled claim approval**, **single-use handover confirmation**, and an **auditable recovery history**.

---

## Core Capabilities

1. **Explainable Intelligent Matching**: Deterministic weighted scoring across category (20%), title & description (25%), campus zone & location (20%), colour (10%), brand & model (15%), and temporal compatibility (10%), with contradiction penalties and separate `evidenceCoverage` tracking.
2. **Confidential Ownership Verification**: Public listings are strictly separated from `privateevidences`. Verification answers are normalized and compared via keyed HMAC-SHA256 digests (`crypto.timingSafeEqual`); supporting ownership evidence is encrypted at rest with AES-256-GCM.
3. **Controlled Claim Approval & State Machine**: Enforces valid state transitions, blocks self-claims and duplicate active claims, and uses atomic conditional updates to reserve found items against concurrent competing claims.
4. **Secure Handover Confirmation**: Approving a claim issues an expiring 8-character single-use confirmation code visible only to the verified claimant while pending. Physical handover confirmation atomically closes the recovery, claim, and linked reports.
5. **Auditable History & Administration**: Persisted in-app notifications, chronological audit logs, flagged report moderation, dispute arbitration, and user suspension with session revocation.
6. **Reserved Cinematic Route (`/about`)**: *"The Anatomy of Recovery"* provides a lightweight informational architecture while the dedicated 4K UHD frame-sequence assets are produced externally.

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, React Router, Tailwind CSS, TanStack Query, React Hook Form, Zod, Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Mongoose, Zod, bcryptjs, Helmet, Multer 2.x, express-rate-limit
- **Database**: MongoDB Community Server (development) / MongoDB Atlas (production)
- **Testing**: Vitest, React Testing Library, Supertest, Playwright, `@axe-core/playwright`, ESLint, `tsc`

---

## Repository Structure

```
RECLAIM/
├── client/          # React + TypeScript + Vite SPA
├── server/          # Express + TypeScript + Mongoose REST API (/api/v1)
├── tests/e2e/       # Playwright end-to-end tests
├── scripts/         # E2E orchestrator & tooling
├── docs/            # Requirements, Architecture, DB, Matching, API, Security, Rubric, Demo & Viva docs
├── .env.example     # Environment variable placeholders
├── render.yaml      # Render backend deployment blueprint
└── package.json     # Root workspace scripts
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
npm run test              # Server unit tests + Client React component tests
npm run test:integration  # Supertest API integration suite against isolated local mongod
npm run test:e2e          # Playwright end-to-end workflow + axe-core + responsive checks
npm run build             # Production build for server (tsc) and client (Vite)
```

---

## Deployment Readiness

- **Frontend (Vercel)**: `client/vercel.json` configures SPA rewrites; set `VITE_API_BASE_URL` to your deployed backend `/api/v1` URL.
- **Backend (Render)**: `render.yaml` defines build (`npm ci --include=dev && npm run build`), start (`npm start`), health check (`/api/v1/health`), and HTTPS cookie flags (`COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`).
- **Database (MongoDB Atlas)**: Set `MONGODB_URI` to your Atlas SRV connection string.
- **Persistent Uploads**: Development defaults to local disk (`STORAGE_DRIVER=local`). For ephemeral production containers, attach a persistent disk or configure external object storage before deploying permanent image uploads.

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
