# Security Summary

This document summarizes the application security architecture, threat defenses, and verification results for the Crown Shy full-stack web application.

## Implemented Controls

- **Authentication & Session Hardening (`server/auth.ts`)**:
  - Administrator access supports an environment-configured passcode (`ADMIN_PASSCODE`, matched via SHA-256 `crypto.timingSafeEqual`) or an atomic first-run claim (`POST /api/admin/bootstrap`) hashed with `bcryptjs` (cost factor 12) and locked to a single row (`CHECK (id = 1)`).
  - Subsequent bootstrap attempts are rejected with HTTP `403`.
  - Authenticated sessions issue 256-bit random bearer tokens whose HMAC-SHA256 digests (`SESSION_SECRET` or ephemeral CSPRNG secret) are persisted in SQLite (`admin_sessions`) with 12-hour TTL and explicit revocation on sign-out (`POST /api/admin/logout`).
  - The Admin UI stores session tokens strictly in React memory (`useState`), never in `localStorage` or `sessionStorage`.
- **SQL Injection & Mass Assignment Protection (`server/db.ts`, `server/validation.ts`, `server/app.ts`)**:
  - Every SQLite query uses parameterized `?` bindings via `node:sqlite`.
  - Every `POST` and `PATCH` endpoint validates and strips input payloads through strict `zod` schemas before reaching database queries.
- **XSS, URL & Security Header Protection (`server/app.ts`, `src/lib/rules.ts`)**:
  - React JSX data binding avoids raw HTML injection.
  - Menu and gallery image URLs are validated by `isSafeHttpUrl`, rejecting `javascript:`, `data:`, and protocol-relative (`//`) URIs.
  - `helmet` configures Content Security Policy (`default-src 'self'`, scoped Google Maps / Google Fonts origins, `frame-ancestors 'self' https://aistudio.google.com https://*.google.com`) and disables `x-powered-by`.
- **Reservation Integrity & IDOR Prevention (`server/app.ts`)**:
  - Reservation booking runs inside a `BEGIN IMMEDIATE` SQLite transaction checking duplicate contact bookings (`LOWER(guest_email)` or normalized phone digits) on the same date/time slot (`409 Conflict`) and capacity limits (6 tables per slot).
  - Guest reservation lookup (`GET /api/reservations/lookup`) requires both a matching confirmation code and booking email, returning `404` on mismatch and omitting internal contact fields.
- **Cross-Origin Enforcement & Rate Limiting (`server/app.ts`)**:
  - Requests carrying an `Origin` header from untrusted external hosts are rejected with `403 Forbidden`.
  - `express-rate-limit` enforces tiered limits on `/api`, `/api/admin/login`, `/api/admin/bootstrap`, and public write forms.

---

## PoC Verification

All checks below were executed locally against an isolated SQLite database via `tsx --test src/lib/rules.test.ts server/security.test.ts`:

1. **Unauthenticated & Forged Token Access (`/api/admin/*`)**:
   - Requests without a bearer token or with forged tokens against `GET /api/admin/overview`, `GET /api/admin/reservations`, `GET /api/admin/enquiries`, `GET /api/admin/reviews`, `POST /api/admin/menu`, and `PATCH /api/admin/restaurant` all returned HTTP `401`.
2. **Atomic Bootstrap Takeover Prevention**:
   - First `POST /api/admin/bootstrap` claim succeeded (`201`); immediate second attempt failed with HTTP `403`.
   - `POST /api/admin/logout` invalidated the issued token, returning `401` on subsequent `/api/admin/overview` calls.
3. **SQL Injection Probe (`/api/menu`)**:
   - Query `?q=' OR 1=1; DROP TABLE menu_items;--` returned `0` items with HTTP `200` and left all 19 seeded menu rows intact.
4. **Unsafe URI / Stored XSS Payload (`POST /api/admin/menu`)**:
   - Submitting `imageUrl: "javascript:alert(1)"` was rejected with HTTP `400`.
5. **Booking Validation, Duplicate Conflict & IDOR Lookup**:
   - Past date (`2020-01-15`) and oversized party (`guests: 12`) returned `400`.
   - Duplicate reservation with matching slot and normalized email/phone returned `409 Conflict`.
   - Lookup with mismatched email returned `404`; lookup missing email returned `400`; lookup with matching code + email returned `200` without exposing phone/email fields.
6. **Guest Review Moderation Isolation**:
   - Newly submitted guest reviews (`POST /api/reviews`) persisted as `status = 'pending'` and did not appear on `GET /api/reviews` until explicitly approved by an authenticated administrator.
