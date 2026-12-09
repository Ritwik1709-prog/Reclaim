# RECLAIM — Cinematic Experience Implementation Plan ("The Anatomy of Recovery")

## 1. Scope & Route Isolation

- **Target Route**: `/about` (`AboutCinematicFallbackPage.tsx` -> replaced by `AnatomyOfRecoveryPage.tsx` lazy-loaded exclusively on `/about`).
- **Functional Preservation**: All existing authentication, reporting, matching, claims, handover, notification, upload, and admin routes remain untouched. Zero cinematic assets or GSAP scripts are loaded on non-`/about` routes.
- **Scroll-Container Safety**: Remove global `scroll-behavior: smooth` interference on `html` while on `/about` (or enforce `scroll-behavior: auto` on `.cinematic-root` / `html`) so native scrolling and GSAP `ScrollTrigger` pinning remain synchronized.

## 2. Verified Master Assets (`cinematic-masters/`)

All 9 H.264 3840x2160 @ 24 FPS (`bt709`, `yuv420p`) masters verified via `ffprobe`:
- `01`: 145 frames | `02`: 109 | `03`: 145 | `04`: 168 | `05`: 145 | `06A`: 157 | `06B`: 43 | `07`: 85 | `08`: 127 (**Total: 1,124 frames**).

## 3. Architecture Breakdown

1. **Asset Preparation Pipeline (`scripts/prepare-cinematic-assets.mjs`)**:
   - Uses `ffprobe` & `ffmpeg` to extract all 1,124 source frames without sharpening, denoising, or colour shifts.
   - Generates adaptive WebP delivery tiers (`720p` mobile: `1280x720`, `1080p` standard desktop: `1920x1080`, `1440p` optional high-DPI tier if size budget permits), scene poster frames, and `client/public/cinematic/manifest.json` as the single source of truth.
2. **Pure Deterministic Timeline & Frame Resolver (`client/src/features/cinematic/timeline.ts`)**:
   - Maps global normalized progress `[0, 1]` via weighted scene scroll lengths (`180vh, 110vh, 150vh, 160vh, 110vh, 150vh, 85vh, 100vh, 150vh` = `1195vh` desktop baseline) to `{ activeChapter, sceneId, localProgress, frameIndex, transitionState }`.
3. **Bounded-Memory Frame Loader & LRU Cache (`client/src/features/cinematic/frameLoader.ts`)**:
   - Poster + first-frame priority, current-frame priority, direction-aware prefetch window, adjacent-scene boundary prefetch, bounded concurrent requests (`maxConcurrent: 4`), request generation/stale-result cancellation, `createImageBitmap` with `Image` fallback, explicit `bitmap.close()` on LRU eviction, and device-adaptive cache budgets (e.g., 72 frames desktop / 36 frames mobile).
4. **Persistent Single-Canvas Renderer (`client/src/features/cinematic/CinematicCanvas.tsx`)**:
   - One `<canvas>` element inside a single pinned viewport, DPR-capped backing buffer, `requestAnimationFrame` dirty-flag redraw, zero per-frame React state updates, retaining last valid frame while newer frames decode.
5. **GSAP ScrollTrigger Master Controller + Typography Choreography (`AnatomyOfRecoveryPage.tsx`)**:
   - Scoped via `gsap.context()` inside `useEffect`, reverted cleanly on unmount.
   - Scene-specific safe-zone editorial typography (`Cormorant Garamond` + `Inter`), subtle champagne-gold progress rail with keyboard-accessible chapter jump, and `prefers-reduced-motion` static narrative mode.
6. **Development Diagnostics (`CinematicDiagnostics.tsx`)**:
   - Dev-only overlay (`import.meta.env.DEV`) showing active scene, progress, target vs rendered frame, tier, cache count, memory estimate, pending requests, decode failures, and scene/boundary jump controls.

## 4. Verification Plan

- Unit tests (`client/tests/cinematicTimeline.test.ts`, `cinematicLoader.test.ts`): progress->scene->frame mapping, boundary monotonicity, LRU eviction, stale response rejection, manifest validation.
- Visual QA: Contact sheets + boundary comparison sheets + Playwright screenshots across desktop (`1440x900`, `1920x1080`), laptop (`1366x768`), tablet (`768x1024`), and mobile (`360x800`, `390x844`).
- Playwright E2E (`tests/e2e/cinematic.spec.ts`): forward/reverse scroll determinism, fast scroll stability, resize progress retention, reduced-motion static fallback, CTA navigation, repeated route mount/unmount cleanup, and regression run of core RECLAIM E2E suite.
