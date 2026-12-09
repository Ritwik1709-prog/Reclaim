# RECLAIM — Cinematic Visual Asset Analysis

## 1. Authoritative Master Metadata (FFprobe Verified)

Source directory: `cinematic-masters/` (excluded from Git & production builds via `.gitignore`).

| Scene | Filename | Resolution | Codec / Pixel Format | Color Space | FPS | Frames (`nb_frames` = `nb_read_frames`) | Duration |
|---|---|---|---:|---|---:|---:|---:|
| `01` | `RECLAIM_01_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `145` | `6.04s` |
| `02` | `RECLAIM_02_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `109` | `4.54s` |
| `03` | `RECLAIM_03_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `145` | `6.04s` |
| `04` | `RECLAIM_04_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `168` | `7.00s` |
| `05` | `RECLAIM_05_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `145` | `6.04s` |
| `06A` | `RECLAIM_06A_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `157` | `6.54s` |
| `06B` | `RECLAIM_06B_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `43` | `1.79s` |
| `07` | `RECLAIM_07_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `85` | `3.54s` |
| `08` | `RECLAIM_08_4K_Fine_Detail.mp4` | `3840x2160` | `h264` / `yuv420p` | `bt709` | `24/1` | `127` | `5.29s` |
| **Total** | **9 Masters** | **3840x2160** | — | — | **24** | **1124** | **46.83s** |

Corner luminance sampling (`crop=200:200:0:0,signalstats`) measured `YMIN=0, YAVG=0, YMAX=0`, confirming true `#000000` outer studio edges transitioning into warm `#B69A69`-tinted overhead spotlighting on the center floor.

## 2. Scene Composition & Safe Typography Regions

| Scene | Object Trajectory & Framing | Key Details to Preserve | Verified Safe Typography Zone |
|---|---|---|---|
| `01` | Centered closed backpack (`0–18%`), explodes into 6 belongings (`25–100%`, `x: 24%–76%`) | Zipper reveal, notebook, smartphone, headphones, wallet, keys, ID badge | **Left (`x: 5%..25%`)**, visible `0%–32%` before full explosion |
| `02` | Backpack & secondary items exit laterally (`0–55%`); single headphones isolate at center (`x: 38%–62%`) | Earcup texture, warm rim highlight | **Right (`right: 5%`, `max-width: 28%`)**, entering after `52%` once keys/ID exit |
| `03` | Single headphones centered-left (`0–25%`), second matching pair enters from right (`25–55%`), both centered (`x: 28%–72%`) | Symmetric dual headphone pairing | **Left (`left: 5%`, `max-width: 22%`)**, clear dark studio margin |
| `04` | Camera pushes into macro right-side headphone hinge & earcup (`x: 42%–95%`) | **`RC-0472`** metallic engraving & fine wear scratches | **Left (`left: 6%`, `max-width: 30%`)**, completely clear of `RC-0472` |
| `05` | Macro headphone exits right (`0–35%`); exploded padlock emerges centered (`x: 38%–62%`) | Brass pin cylinder & machined shackle | **Right (`right: 5%`, `max-width: 28%`)**, entering `54%–66%` |
| `06A` | Exploded padlock components converge at center (`x: 38%–62%`) | Pin alignment & body assembly | **Left (`left: 6%`, `max-width: 28%`)**, stable during assembly |
| `06B` | Assembled padlock centered (`x: 42%–58%`), shackle unlocks upward | Exact unlatching motion of shackle | **Left (`left: 6%`, `max-width: 28%`)**, same anchor as `06A` |
| `07` | Empty studio pan (`0–35%`), recovered exploded backpack enters from right (`45–100%`, `x: 28%–72%`) | Return of all 6 belongings around backpack | **Left (`left: 5%`, `max-width: 22%`)**, outside right-to-center entry |
| `08` | Items pack inward (`0–55%`), closed backpack holds centered (`x: 38%–62%`) | Complete zipper closure & silhouette hold | **Left (`left: 6%`, `max-width: 30%`)**, heading + CTAs appear after `62%` |

## 3. Scene-to-Scene Boundary Continuity Audit

| Boundary | Classification | Visual Inspection Findings | Transition Strategy |
|---|---|---|---|
| `01 -> 02` | **A. Naturally Continuous** | Identical centered exploded backpack & 6 items | Direct frame progression |
| `02 -> 03` | **A. Naturally Continuous** | Identical isolated black headphones & shadow | Direct frame progression |
| `03 -> 04` | **A. Naturally Continuous** | Identical paired headphones facing inward | Direct frame progression |
| `04 -> 05` | **A. Naturally Continuous** | Identical macro `RC-0472` hinge/earcup on right | Direct frame progression |
| `05 -> 06A` | **A. Naturally Continuous** | Identical exploded padlock centered | Direct frame progression |
| `06A -> 06B` | **B. Minor Alignment Shift** | Same assembled padlock centered with subtle spotlight/scale tightening | Restrained `0.04` boundary opacity soften without double-exposure ghosting; shared chapter anchor |
| `06B -> 07` | **C. Significant Composition Shift** | `06B` ends with unlocked padlock centered; `07` begins with padlock already at far-left edge (`x: 0%..6%`) panning right | Intentional brief reversible dark chapter dip (`12%` boundary window) masking spatial jump |
| `07 -> 08` | **A. Naturally Continuous** | Identical centered exploded backpack & 6 items | Direct frame progression |
