# 1. Custom frontend auth on top of the backend's own tokens

Date: 2026-12-01

## Status

Accepted

## Context

The coh3stats backend (`coh3-stats-be`, `sharedAPIGen2Http/auth/*`) already owns authentication:
it verifies the Steam OpenID response, resolves the COH3 profile, stores sessions and issues its
own access + refresh token pair (HS256 JWTs). The frontend needs to log users in and make
authorized requests with those tokens.

Libraries like NextAuth / Auth.js wrap any upstream credentials in their own session token
(an extra encrypted JWT) and their Steam support is a community provider. Using the backend's
tokens as-is means working against the library's session model.

## Decision

We do not use NextAuth / Auth.js or any other auth library on the frontend. We write a thin,
custom layer that starts the Steam OpenID redirect, hands the response to the backend, stores
the backend-issued tokens and refreshes them. The frontend never mints or re-signs a token of
its own; the backend's tokens are the only tokens.

## Consequences

- One source of truth for identity and revocation (the backend session).
- We own the small amount of glue code: redirect, callback, storage, refresh, authorized fetch.
- No ready-made adapters / hooks from a library; adding another login provider later is our work.
