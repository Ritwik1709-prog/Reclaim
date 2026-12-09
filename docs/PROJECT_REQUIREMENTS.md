# RECLAIM — Project Requirements Specification

## 1. Problem Statement

Traditional university lost-and-found processes rely on fragmented bulletin boards, physical security logbooks, or informal social media groups that merely publish unstructured listings. This approach fails in three critical ways:

1. **Low Discovery Rate**: Independently submitted lost and found reports are rarely cross-checked systematically across attributes such as campus zone, colour, brand, model, and timeframe.
2. **Fraudulent Claims & Information Leakage**: Publicly exposing serial numbers, distinguishing marks, or wallet contents allows bad actors to impersonate true owners.
3. **Uncontrolled Handovers**: Informal return workflows lack state enforcement, single-use confirmation, and auditable recovery records.

## 2. Project Objectives

**RECLAIM — Intelligent Lost and Found Matching and Ownership Verification Platform** (*"Everything lost deserves a way back."*) addresses these gaps through five genuinely implemented capabilities:

1. **Explainable Intelligent Matching**: Deterministic, weighted multi-attribute scoring with contradiction penalties and missing-data coverage reporting.
2. **Confidential Ownership Verification**: Separation of public descriptors from private ownership evidence protected via HMAC-SHA256 challenge prompts and AES-256-GCM encryption.
3. **Controlled Claim Approval**: Role- and resource-authorized review with atomic reservation preventing competing claims from simultaneously reserving an item.
4. **Secure Handover Confirmation**: Single-use, expiring confirmation codes with attempt limits to close physical recovery.
5. **Auditable Recovery History**: Chronological audit logs, persisted notifications, and immutable recovery history.

## 3. Target Users

- **College Students**: Report lost or found personal belongings, inspect match breakdowns, and submit verified ownership claims.
- **Faculty Members & Institutional Staff**: Recover academic materials, electronics, or office keys through campus workflows.
- **Campus Security Personnel**: Coordinate custody locations and oversee safe handovers.
- **Lost-and-Found Administrators**: Moderate flagged listings, arbitrate disputed ownership claims, manage abusive accounts, and inspect audit logs.

## 4. Functional Requirements

- **FR-01 Authentication & RBAC**: Registration, login, logout, session validation, profile management, and strict server-side enforcement of `user` vs `admin` roles.
- **FR-02 Lost & Found Report CRUD**: Create, search/filter, view, edit (while eligible), archive, and flag reports across nine item categories and ten campus zones.
- **FR-03 Automated Matching**: Automatically evaluate opposite-type eligible reports on creation or update, store ranked explanations, and allow dismissal.
- **FR-04 Confidential Verification**: Store private verification prompts as keyed HMAC-SHA256 digests and narrative evidence encrypted with AES-256-GCM; enforce attempt limits and block self-claiming or duplicate active claims.
- **FR-05 Claim State Machine**: Enforce valid transitions (`submitted`, `under_review`, `approved`, `rejected`, `cancelled`, `disputed`, `completed`) and atomic report reservation (`active` / `claim_pending` -> `reserved` -> `recovered`).
- **FR-06 Secure Handover**: Issue single-use 8-character recovery codes visible only to the verified claimant while pending; validate code server-side on handover confirmation.
- **FR-07 Notifications & Uploads**: Persist in-app notifications with unread counts and read tracking; validate JPEG/PNG/WebP uploads using magic-byte signatures and enforce access control on private images.
- **FR-08 Administration**: Flagged report moderation, dispute arbitration, user suspension (with session revocation), and audit log retrieval.

## 5. Non-Functional Requirements

- **NFR-01 Security**: HTTP-only session cookies, bcrypt password hashing (cost 12), Zod validation, NoSQL operator sanitization, CSRF origin checks, rate limiting, and zero exposure of private evidence in public endpoints.
- **NFR-02 Explainability & Determinism**: Matching scores must be reproducible, bounded (0–100), free of fabricated AI probabilities, and decoupled from paid external AI APIs.
- **NFR-03 Responsiveness & Accessibility**: Verified across 360px–1920px viewports with semantic HTML, keyboard navigation, visible focus states, and WCAG 2.2 AA-oriented practices.
- **NFR-04 Performance**: Indexed MongoDB pre-filtering, pagination, route-based React code splitting, and debounced search.
- **NFR-05 Modularity**: Clear separation across presentation, API client, controllers, services, validators, and Mongoose models; `/about` cinematic assets isolated from core routes.

## 6. Scope and Limitations

- **Single-Campus Scope**: Campus zones and adjacent zone weights are modeled for a single university campus topology.
- **No External Email/SMS Delivery**: Notifications are persisted in-app; email/SMS delivery is intentionally omitted rather than simulated.
- **Standalone MongoDB Support**: Multi-document transactions require a MongoDB replica set; atomic `findOneAndUpdate` conditional transitions ensure concurrency safety on standalone MongoDB Community Server instances as well.
- **Cinematic Assets Reserved**: `/about` ("The Anatomy of Recovery") currently renders a lightweight informational fallback until external 4K UHD assets are supplied.
