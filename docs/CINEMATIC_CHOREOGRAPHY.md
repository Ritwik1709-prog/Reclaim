# RECLAIM — Cinematic Motion Choreography & Art Direction

## 1. Visual Identity & Typography

- **Palette**: Pure studio black `#000000` canvas surround (matching sampled corner luminance `YAVG=0`), `#0B0B0A` / `#14130F` elevated dark surfaces, `#EEE5D4` primary warm ivory, `#B7AE9F` muted ivory, and `#B69A69` / `#796343` champagne gold accents.
- **Self-Hosted Typography**: `Cormorant Garamond` (`400`, `500`, `600`) for editorial display headings (`clamp(30px, 4.1vw, 64px)`) and `Inter` (`400`, `500`, `600`) for restrained body copy (`clamp(14px, 1.05vw, 18px)`), bundled via `@fontsource`.
- **Semantic HTML Overlays**: All headings, chapter labels, and call-to-action links are selectable, screen-reader-accessible DOM elements layered over the canvas.

## 2. Scroll-Distance Allocation

| Scene | Chapter | Frames | Desktop Scroll | Mobile Scroll | Text Safe Zone (Desktop) |
|---|---|---:|---:|---:|---|
| `01` | `THE ANATOMY OF RECOVERY` | 145 | `180vh` | `115vh` | Left (`5%`), visible `0%–36%` before full explosion |
| `02` | `01 / IDENTIFICATION` | 109 | `110vh` | `85vh` | Right (`5%`), enters at `50%` once secondary items exit |
| `03` | `02 / INTELLIGENT MATCHING` | 145 | `150vh` | `100vh` | Bottom-Left (`4.5%`), keeping both headphones clear |
| `04` | `03 / OWNERSHIP VERIFICATION` | 168 | `160vh` | `105vh` | Left (`5%`), keeping `RC-0472` macro hinge unobstructed |
| `05` | `04 / TRUST` | 145 | `110vh` | `85vh` | Right (`5%`), enters `52%–66%` beside exploded padlock |
| `06A` | `05 / SECURITY` | 157 | `150vh` | `100vh` | Left (`5%`), stable during lock assembly |
| `06B` | `05 / SECURITY` (Unlock) | 43 | `85vh` | `75vh` | Left (`5%`), shared anchor with `06A` |
| `07` | `06 / RECOVERY` | 85 | `100vh` | `85vh` | Left (`5%`), reads `12%–70%` across open floor pan |
| `08` | `07 / RETURN` | 127 | `150vh` | `110vh` | Left (`5%`), enters `60%–74%` after full reassembly + CTAs |
| **Total** | **8 Chapters (9 Clips)** | **1,124** | **`1195vh`** | **`860vh`** | Mobile places text in bottom gradient band below `contain` frame |

## 3. Reversibility & Transition Design

- **Scrubbed Single Pin**: `ScrollTrigger.create` (`scrub: 0.2`) maps normalized progress `[0, 1]` directly to `resolveTimelineState`, ensuring forward, reverse, fast-scroll, and scrollbar-drag determinism.
- **Boundary Transitions**:
  - `01->02`, `02->03`, `03->04`, `04->05`, `05->06A`, `07->08`: Direct frame progression (`type: 'direct'`).
  - `06A->06B`: Subtle `0.08` soft-cut (`25%` max dim) to smooth minor spotlight scale shift without double-exposure ghosting.
  - `06B->07`: Intentional `0.12` reversible `chapter-dip` (`72%` max dim) bridging the spatial reset from centered unlocked padlock (`06B`) to far-left panning padlock (`07`).
