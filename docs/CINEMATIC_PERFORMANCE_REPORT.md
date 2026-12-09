# RECLAIM — Cinematic Performance & Memory Report

## 1. Measured Delivery Asset Footprint (`npm run prepare:cinematic`)

| Asset Tier | Resolution | Frame Count | Disk Footprint | Average Frame Size |
|---|---|---:|---:|---:|
| Mobile / Low-Bandwidth (`720p`) | `1280x720` WebP (q=82) | `1,124` | `39.81 MB` | `~36.3 KB` |
| Standard Desktop (`1080p`) | `1920x1080` WebP (q=85) | `1,124` | `83.44 MB` | `~76.0 KB` |
| Scene Posters (`9` files) | `1280x720` WebP (q=86) | `9` | `~0.34 MB` | `~38 KB` |
| **Total `client/public/cinematic/`** | — | **`2,257` files** | **`123.59 MB`** | — |

Original `3840x2160` MP4 masters (`~222 MB`) remain outside `client/public/` and `client/dist/` in `cinematic-masters/`.

## 2. Production Bundle Measurements (`npm run build`)

From `vite build`:
- Core entry JS (`index-*.js`): `221.56 kB` (`71.26 kB` gzip) — completely unchanged by the cinematic route.
- Lazy `/about` route chunk (`AnatomyOfRecoveryPage-*.js`, includes GSAP + ScrollTrigger + canvas engine): `143.44 kB` (`54.16 kB` gzip) — loaded **only** when visiting `/about`.
- Self-hosted `@fontsource/cormorant-garamond` & `@fontsource/inter` `.woff2` subsets load automatically on demand.

## 3. Bounded-Memory Runtime Architecture

- **Desktop LRU Budget**: `76` decoded `ImageBitmap` entries max (`~595 MB` worst-case GPU/bitmap ceiling at `1080p` RGBA `1920x1080x4` = `~7.91 MiB/frame`), vs `~8.9 GB` if all `1,124` `1080p` frames were kept in memory (or `~35.5 GB` at 4K).
- **Mobile LRU Budget**: `36` decoded `ImageBitmap` entries max (`~127 MB` worst-case at `720p` RGBA `1280x720x4` = `~3.52 MiB/frame`).
- **Eviction & Cleanup**: Evicted `ImageBitmap` instances are explicitly released via `bitmap.close()`; concurrent network requests are bounded to `4`; stale queue items are cleared on rapid scroll jumps.
- **Zero Per-Frame React Renders**: Frame index, canvas draws, and scene text `opacity`/`translate3d` updates execute via imperative DOM/canvas refs inside `ScrollTrigger.onUpdate` and `requestAnimationFrame`.

## 4. Honest Limitations

- **Source Frame Rate**: Master assets were rendered at `24 FPS`; scroll interaction and canvas scheduling run smoothly at display refresh rate, while unique visual motion remains `24` source frames per second.
- **External Lighthouse Score**: Formal Lighthouse numerical scores were not fabricated or run offline against an un-deployed localhost server; actual Vite bundle sizes, memory bounds, `ResizeObserver` redraw correctness, and Playwright behavior were directly measured.

