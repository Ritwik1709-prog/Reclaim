# RECLAIM — Cinematic Experience Architecture

## 1. Module Isolation & Route Integration

The cinematic experience *"The Anatomy of Recovery"* lives on `/about` via `client/src/pages/AnatomyOfRecoveryPage.tsx`, lazy-loaded via `React.lazy()` in `client/src/App.tsx`.

- **Zero Impact on Functional Routes**: GSAP, ScrollTrigger, and the `1,124`-frame asset loader are bundled into the `/about` chunk (`AnatomyOfRecoveryPage-*.js`) and are never requested on `/`, `/login`, `/register`, `/dashboard`, `/reports/*`, `/matches/*`, `/claims/*`, `/recovery/*`, or `/admin/*`.
- **Master Assets**: Original `3840x2160` H.264 MP4 masters reside in `cinematic-masters/` (excluded via `.gitignore` and never bundled into `client/dist`).

## 2. Subsystem Separation (`client/src/features/cinematic/`)

| Module | Responsibility |
|---|---|
| `types.ts` | Manifest, scene range, timeline state, and diagnostics TypeScript types |
| `timeline.ts` | Pure deterministic functions: `validateManifest`, `buildSceneRanges`, `resolveTimelineState`, `computeTextVisualState`, `computeBoundaryDimOpacity`, `getChapterJumpProgress` |
| `frameLoader.ts` | `FrameCacheManager` with LRU eviction, `ImageBitmap` disposal (`close()`), direction-aware prefetching, adjacent-scene boundary prefetch, concurrency cap (`4`), retry limits (`2`), stale-generation rejection, and `selectOptimalDeliveryTier` |
| `CinematicCanvas.tsx` | Single persistent `<canvas>` renderer with `ResizeObserver`-synchronized DPR-capped backing buffer, `requestAnimationFrame` dirty-flag draws, responsive `cover`/`contain` aspect preservation, and poster/last-frame retention |
| `ChapterRail.tsx` | Subtle champagne-gold (`#B69A69`) vertical progress rail with keyboard-accessible chapter jump buttons (collapsing `06A`/`06B` into `05 / SECURITY`) |
| `ReducedMotionNarrative.tsx` | Static editorial fallback using scene posters and complete narrative copy when `prefers-reduced-motion: reduce` is enabled |
| `CinematicDiagnostics.tsx` | Development-only (`import.meta.env.DEV`) telemetry & scene/boundary inspection controls |

## 3. Asset Preparation Pipeline (`scripts/prepare-cinematic-assets.mjs`)

- Command: `npm run prepare:cinematic`
- Reads `cinematic-masters/RECLAIM_*_4K_Fine_Detail.mp4`, validates stream metadata with `ffprobe`, extracts zero-padded `frame_0000.webp`..`frame_XXXX.webp` sequences via `ffmpeg` (`libwebp`, Lanczos scaling, no artificial sharpening or contrast shifting), generates per-scene WebP posters, verifies every frame file size and sequence index, and emits `client/public/cinematic/manifest.json` (`1,124` total frames; `720p`: `39.81 MB`; `1080p`: `83.44 MB`; total `123.59 MB`).

## 4. Lifecycle, Cleanup & Error Recovery

- All GSAP ScrollTrigger instances are scoped inside `gsap.context(() => ..., rootRef)` and cleaned up via `ctx.revert()` on route unmount.
- `FrameCacheManager.dispose()` aborts all in-flight `fetch` requests, clears queued items, and invokes `bitmap.close()` on every cached `ImageBitmap`.
- Missing or corrupt manifests degrade gracefully to a dark editorial fallback screen with working navigation to `/explore` and `/`.
