# RECLAIM — College Evaluation Rubric Traceability Matrix

> Statuses are reported strictly from observed implementation, builds, and executed tests. Unverified live-hosting steps are explicitly marked as **Prepared / Pending Live Credentials** rather than claimed complete.

## 1. Prototype and Project Planning (15 Marks)

| Requirement | Implementation & Documentation | Verification Evidence | Status |
|---|---|---|---|
| Project idea, problem identification, target users | `docs/PROJECT_REQUIREMENTS.md`, `README.md` | Documented and aligned with campus roles | **Verified** |
| Functional & non-functional requirements | `docs/PROJECT_REQUIREMENTS.md` | Mapped across API & UI modules | **Verified** |
| System workflow & architecture | `docs/ARCHITECTURE.md`, `docs/MATCHING_ALGORITHM.md`, `/about` | Architecture & workflow verified end-to-end | **Verified** |
| Working full-stack prototype | `server/`, `client/`, `scripts/run-e2e.mjs` | `npm run test:e2e` passed full 15-step workflow | **Verified** |

## 2. Frontend Design — React.js (20 Marks)

| Requirement | Implementation Locations | Verification Evidence | Status |
|---|---|---|---|
| UI design, layout & colour tokens | `client/tailwind.config.js`, `client/src/styles/index.css` | Built cleanly (`vite build`), `axe-core` 0 violations | **Verified** |
| Reusable React components | `client/src/components/ui/*`, `ReportCard.tsx`, `ImageUploader.tsx` | Tested in `client/tests/components.test.tsx` (`5/5`) | **Verified** |
| Navigation & route code splitting | `client/src/App.tsx`, `client/src/layouts/*`, `ProtectedRoute.tsx` | Verified in component tests & Playwright E2E | **Verified** |
| User interaction & form validation | `client/src/pages/*` (`React Hook Form` + `Zod` + `TanStack Query`) | Tested in `LoginPage`, `ReportFormPage`, `ClaimSubmitPage`, E2E | **Verified** |
| Responsive design (`360–1920px`) | Tailwind responsive grid/drawer in `PublicLayout.tsx` & `AppLayout.tsx` | Verified via Playwright viewport checks (`360–1920px`, 0 overflow) | **Verified** |

## 3. Backend Implementation — Node.js (20 Marks)

| Requirement | Implementation Locations | Verification Evidence | Status |
|---|---|---|---|
| Express + TypeScript server setup | `server/src/app.ts`, `server/src/index.ts`, `server/src/config/*` | `tsc` build & `/api/v1/health`, `/api/v1/ready` tested | **Verified** |
| REST API development & routing (`/api/v1`) | `server/src/routes/*`, `server/src/controllers/*` | Tested via Supertest (`8/8` blocks) & `docs/API.md` | **Verified** |
| Business logic & matching/verification services | `server/src/services/matchingService.ts`, `claimService.ts`, `recoveryService.ts`, `stateMachine.ts` | Tested in `17` unit tests & `8` integration test blocks | **Verified** |
| Frontend-backend communication | `client/src/lib/apiClient.ts`, `client/src/services/*` | Verified live via Playwright E2E against Express + MongoDB | **Verified** |

## 4. Database Integration — MongoDB (15 Marks)

| Requirement | Implementation Locations | Verification Evidence | Status |
|---|---|---|---|
| Database connectivity | `server/src/config/db.ts` | Verified with local `mongod` v8.3.9 in integration & E2E suites | **Verified** |
| Collection & document structure + indexes | `server/src/models/*` (9 collections), `docs/DATABASE.md` | Unique, partial unique, compound, text, and TTL indexes enforced | **Verified** |
| Data storage, retrieval & actual CRUD | `reportService.ts`, `claimService.ts`, `recoveryService.ts`, `adminService.ts`, `seed.ts` | Create, read, update, archive/delete verified in integration & E2E tests | **Verified** |

## 5. Testing and Functionality (15 Marks)

| Requirement | Implementation Locations | Verification Evidence | Status |
|---|---|---|---|
| Functional & unit testing | `server/tests/unit/*`, `client/tests/components.test.tsx` | `17` server + `5` client tests passed | **Verified** |
| Input validation & error handling | `server/src/validators/*`, `errorHandler.ts`, `validate.ts` | Zod `400`, CastError `400`, Conflict `409`, Auth `401/403` tested | **Verified** |
| API integration testing | `server/tests/integration/api.integration.test.ts` | `8/8` integration blocks passed against isolated `mongod` | **Verified** |
| End-to-end browser testing | `tests/e2e/reclaim.spec.ts`, `scripts/run-e2e.mjs` | Playwright full workflow + reload persistence passed | **Verified** |

## 6. Deployment (15 Marks)

| Requirement | Implementation Locations | Verification Evidence | Status |
|---|---|---|---|
| Frontend hosting configuration (`Vercel`) | `client/vercel.json`, `npm run build --workspace=client` | Production Vite bundle built cleanly (`3.83s`); live URL pending user deployment | **Prepared / Pending Live Deployment** |
| Backend hosting configuration (`Render`) | `render.yaml`, `npm run build --workspace=server`, `/api/v1/health` | Production `tsc` build passed; live URL pending user deployment | **Prepared / Pending Live Deployment** |
| Atlas DB & persistent live smoke test | `.env.example`, `server/src/config/env.ts`, `storageService.ts` | Local MongoDB verified; Atlas & persistent object storage require user credentials | **Prepared / Pending Live Credentials** |
