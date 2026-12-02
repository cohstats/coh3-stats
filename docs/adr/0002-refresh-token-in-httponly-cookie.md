# 2. Refresh token in an httpOnly cookie, access token in memory

Date: 2026-12-01

## Status

Accepted

## Context

The backend issues a 3h access token (cannot be revoked) and a 90-day refresh token (revoked by
Logout) as JSON. The frontend must keep users logged in across reloads. Any script running on
coh3stats.com (XSS, a compromised dependency, a third-party script) can read `localStorage`, but
not an httpOnly cookie.

Options considered:

- both tokens in `localStorage`, browser talks to the backend directly — least code, but one XSS
  leaks a 90-day credential;
- both tokens in httpOnly cookies, every authorized call proxied through Next — safest, but all
  authorized traffic would pass through our Next server;
- refresh token in an httpOnly cookie, access token in memory — chosen.

## Decision

Three Next API routes (`/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout`) relay the JSON
calls to the backend and set / read / clear the refresh token as an httpOnly, `SameSite=Lax`,
`Secure` cookie scoped to `/api/auth`. The access token lives only in JS memory and is sent as
`Authorization: Bearer` directly to the backend through `cache.coh3stats.com`.

A second, non-secret, JS-readable hint cookie marks "this browser has a session", so anonymous
visitors never trigger a refresh call.

## Consequences

- A stolen token is worth at most 3 hours; the refresh token is never exposed to JS.
- Every page load of a logged-in user costs one refresh round trip.
- The refresh cookie is already visible to the server, so SSR auth can be added later.
