# RECLAIM — Cinematic Verification & Test Report

## 1. Automated Verification Summary

| Command | Scope | Result | Measured Details |
|---|---|---|---|
| `npm run prepare:cinematic` | FFprobe validation + WebP extraction + manifest | **PASSED** | `1,124` frames validated (`720p` + `1080p` + `9` posters = `123.59 MB`) |
| `npm run lint` | ESLint (`server` + `client`) | **PASSED** | `0` errors, `0` warnings |
| `npm run typecheck` | TypeScript strict check (`server` + `client`) | **PASSED** | `0` errors |
| `npm run test` | Vitest (`17` server unit + `13` client tests) | **PASSED** | `30 / 30` tests passed (`6` timeline + `2` LRU cache + `5` UI + `17` server) |
| `npm run test:integration` | Supertest API integration vs `mongod` v8.3.9 | **PASSED** | `8 / 8` integration scenarios passed |
| `npm run build` | Production build (`tsc` + `vite build`) | **PASSED** | `1,721` client modules bundled cleanly; `/about` isolated into `143.44 kB` chunk |
| `npm run test:e2e` | Playwright (`cinematic.spec.ts` + `reclaim.spec.ts`) | **PASSED** | `3 / 3` Playwright suites passed in `30.6s` |

## 2. Cinematic Playwright Coverage (`tests/e2e/cinematic.spec.ts`)

1. **Initial Hero & Determinism**: Verified Scene `01` frame `0` renders with `"The Anatomy of Recovery."` visible at `opacity: 1`.
2. **Forward & Reverse Scroll**: Verified monotonic `globalFrameIndex` progression across all 8 checkpoints (`02`, `03`, `04`, `05`, `06A`, `06B`, `07`, `08`), non-blank canvas pixel verification, and reverse scroll back to `04` and `01`.
3. **Fast Scrub & Resize**: Verified instant jump to `06B` (`p = 0.755`) and viewport resizes (`1440x900` -> `1024x768` -> `390x844`) with zero horizontal overflow.
4. **Reduced-Motion Fallback**: Verified `prefers-reduced-motion: reduce` renders `ReducedMotionNarrative` with `0` `<canvas>` elements, all scene posters, and functional CTAs.
5. **CTA Navigation & Cleanup**: Verified `Report a lost item` CTA navigates to protected flow (`/reports/lost/new` -> `/login`), repeated route visits (`/about` -> `/explore` -> `/about`) maintain `1` `.pin-spacer`, and `0` uncaught `pageerror` or unexpected console errors occurred.
6. **Regression Check**: Verified the full 15-step core RECLAIM recovery workflow (`tests/e2e/reclaim.spec.ts`) continues to pass alongside the cinematic route.

## 3. Visual QA Findings Resolved During Browser Inspection

1. **Scene 01 Hero Initial Opacity**: Fixed `enterEnd: 0.02` -> `0.0` so `opacity === 1` at `scrollY = 0`.
2. **Scene 03 Dual-Headphone Overlap**: Relocated `02 / INTELLIGENT MATCHING` to bottom-left (`placement: 'bottom-left'`) so both headphones remain 100% unobstructed.
3. **Scene 07 Pan Timing**: Adjusted `07` reading window (`0.12–0.70`) so `"A way back."` displays over clean dark studio floor before the exploded belongings enter from the right.
4. **Mobile Aspect-Ratio Squish on Resize**: Replaced one-shot resize dimensions with a `ResizeObserver` + uniform axis scaling in `CinematicCanvas.tsx` so backing buffer aspect always matches CSS box aspect after `ScrollTrigger.refresh()`.
5. **Mobile Bottom Gradient Layering**: Moved the mobile bottom gradient background onto the inner animated `<div>` so inactive scenes (`opacity: 0`) no longer darkened earlier scenes' mobile text.
