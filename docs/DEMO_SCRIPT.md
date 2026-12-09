# RECLAIM — Live Evaluation Demo Script

This step-by-step script provides a reproducible faculty demonstration using either the seeded local dataset or freshly registered accounts.

## Prerequisites

1. Start MongoDB Community Server locally (`mongodb://127.0.0.1:27017/reclaim_dev`).
2. Copy `.env.example` to `.env`, then seed development data:
   ```bash
   npm run seed
   ```
3. Start both backend and frontend:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173`.

## Seeded Demo Credentials (Development Only)

- **User A (Lost Owner)**: `aarav.student@campus.edu` / `ReclaimDemo!2026`
- **User B (Finder)**: `priya.finder@campus.edu` / `ReclaimDemo!2026`
- **Campus Admin**: `admin@reclaim.campus.edu` / `ReclaimAdmin!2026`

## 8-Minute Walkthrough

1. **Public Discovery & Separation of Evidence (1 min)**
   - Browse `/` and `/explore` without logging in.
   - Open *Black Sony Noise Cancelling Headphones in Case* (`/reports/:id`). Point out that public attributes are visible, while `confidentialNotes` and expected verification answers are completely absent.
   - Visit `/about` (*The Anatomy of Recovery*) and explain the reserved modular architecture for future 4K assets.
2. **Explainable Matching Engine (2 min)**
   - Log in as Aarav (`aarav.student@campus.edu`) in Browser Window 1.
   - Open `/dashboard` -> `/matches` -> click **Inspect Breakdown** on the Sony WH-1000XM5 pair.
   - Highlight the bounded similarity score, `evidenceCoverage`, per-dimension breakdown table (Category 20%, Text 25%, Location 20%, Colour 10%, Brand/Model 15%, Temporal 10%), and supporting reasons.
3. **Confidential Ownership Verification (2 min)**
   - Click **Proceed to Ownership Verification**.
   - Demonstrate answering the private question (`spacecraft`) and entering supporting ownership details (`Green velcro tie on USB-C cable`). Submit the claim.
   - Show `/claims`: Aarav sees his claim status (`Submitted`) without seeing which individual answers matched.
4. **Finder Review & Atomic Reservation (1.5 min)**
   - In an incognito/second browser window, log in as Priya (`priya.finder@campus.edu`).
   - Open `/claims/incoming`. Show the server-computed verification summary (`1/1 matched`) and decrypted supporting evidence.
   - Click **Approve**, specify `Main Library Security Desk`, and confirm. Note that the found report transitions to `Reserved` and prevents competing claims.
5. **Single-Use Handover & Audit Trail (1.5 min)**
   - In Window 1 (Aarav), open `/recovery` to reveal the single-use `XXXX-XXXX` confirmation code.
   - In Window 2 (Priya), open `/recovery`, enter Aarav's code, and click **Confirm Handover**.
   - Show both `/recovery/history` and `/notifications` reflecting completion.
   - Optionally log in as Admin (`admin@reclaim.campus.edu`) and inspect `/admin` and `/admin/audit` to show the immutable chronological audit trail.
