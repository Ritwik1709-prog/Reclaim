# RECLAIM — Explainable Intelligent Matching Algorithm

## 1. Design Philosophy

RECLAIM uses a **deterministic, explainable weighted similarity algorithm** (`scoreReportPair` in `server/src/services/matchingService.ts`) with zero external AI calls, zero random numbers, and full per-dimension transparency. The output is a bounded heuristic similarity score (`0–100`), **never** a statistical probability of ownership.

## 2. Attribute Weights

| Dimension | Weight | Technique |
|---|---|---|
| Category | 20% | Exact match (`1.0`), related category pair e.g. `wallets`/`bags` (`0.35`), incompatible (`0.0` + immediate rejection) |
| Title & Description | 25% | Normalized tokenization, stopword filtering, blended Jaccard (`0.45`) + TF Cosine similarity (`0.55`) |
| Location & Campus Zone | 20% | Same zone (`0.75 + 0.25 * detailSim`), adjacent zone graph (`0.45 + 0.20 * detailSim`), distant zone (`0.10 + 0.15 * detailSim`) |
| Primary Colour | 10% | Canonical colour normalization & family mapping (e.g., `matte black` -> `black`, `navy` -> `blue`, `charcoal` -> `gray`) |
| Brand & Model | 15% | Alphanumeric identifier normalization + bigram Dice similarity; brand-only match caps at `0.65` |
| Temporal Compatibility | 10% | `foundDate - lostDate`: `0–2 days` (`1.0`), `3–7 days` (`0.8`), `8–30 days` (`0.5`), `>30 days` (`0.15`), `found > 24h before lost` (`0.0` + contradiction penalty) |

## 3. Contradiction Rules & Missing-Attribute Handling

1. **Missing Attributes Never Match Automatically**: If both reports omit `brand` and `modelName`, `brandModel` contributes `0` weighted points AND `evidenceCoverage` decreases by `15%`. Sparse reports therefore cannot score artificially high.
2. **Hard Category Rejection**: Incompatible categories receive `INCOMPATIBLE_CATEGORY`, `eligible: false`, and score `0`.
3. **Contradictory Model / Brand**: Same brand with conflicting models (`WH-1000XM5` vs `WH-CH520`) triggers `CONTRADICTORY_MODEL` and multiplies raw score by `0.55`. Different brands trigger `CONTRADICTORY_BRAND` (`× 0.65`).
4. **Implausible Chronology**: Items found more than 24 hours before the reported loss trigger `IMPLAUSIBLE_CHRONOLOGY` (`× 0.50`).

## 4. Candidate Labels & Thresholds

- **Strong Potential Match (`strong`)**: `score >= 72` and `contradictionFlags.length === 0`.
- **Possible Match (`possible`)**: `45 <= score < 72` (or `>= 72` with contradiction flag).
- **Weak Match (`weak`)**: `25 <= score < 45`.
- **Below Threshold**: `score < 25` is not persisted.

## 5. Worked Example

- **Lost**: Sony WH-1000XM5, Black, Main Library, lost 20h ago.
- **Found**: Black Sony WH-1000XM5 Headphones in Case, Matte Black, Main Library, found 16h ago.
- **Calculation**:
  - Category (`electronics == electronics`): `1.0 × 20 = 20.0`
  - Text overlap (`~0.68`): `~17.0`
  - Location (same zone + detail overlap): `~17.5`
  - Colour (`black == matte black` family): `0.75 × 10 = 7.5` (or `10.0` if exact)
  - Brand & Model (`Sony WH-1000XM5`): `1.0 × 15 = 15.0`
  - Temporal (`+4h`, within 2 days): `1.0 × 10 = 10.0`
  - **Total Score**: `~87–90 / 100` (`strong`, `evidenceCoverage: 100%`).

## 6. Complexity & Limitations

- **Database Pre-filtering**: Indexed query on `{ type, category, status }` limits candidates to `maxCandidates = 100` (`O(1)` bounded per report).
- **Per-Pair Complexity**: `O(T_a + T_b)` in description token count `T`.
- **Limitations**: Does not perform semantic synonym expansion beyond the colour alias dictionary or image visual similarity; intended as an explainable discovery aid prior to confidential verification.
