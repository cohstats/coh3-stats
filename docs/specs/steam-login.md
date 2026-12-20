# Spec: Steam login (hidden, first iteration)

Status: Agreed, not implemented
Date: 2026-12-01
Related: [ADR 0001](../adr/0001-custom-auth-on-backend-tokens.md), [ADR 0002](../adr/0002-refresh-token-in-httponly-cookie.md), [GLOSSARY](../../GLOSSARY.md)

## 1. Goal

Let a COH3 player log in to coh3stats with Steam and give the frontend the building blocks
for authorized requests to the coh3stats backend. The feature is for testing and development:
it is reachable but not advertised.

### In scope

- `/login` page (Steam sign-in + callback handling)
- Next API routes that hold the Refresh Token in an httpOnly cookie
- `AuthProvider`, `useAuth()`, `authFetch()` helpers
- Backend hardening in `coh3-stats-be` (return address check, CORS, cache headers)

### Out of scope (later)

- Any link to `/login` in the header, homepage or elsewhere
- Logout button / profile settings page (logout plumbing is built, no UI)
- `returnTo` redirects after login
- Syncing login state between open tabs
- Server-side rendering of logged-in content
- Translations (page is English-only)
- "Log out of all Sessions"

## 2. Backend as it is today (`coh3-stats-be`)

All routes live under `{BASE}/sharedAPIGen2Http/auth`, where `BASE` is
`config.BASE_CLOUD_FUNCTIONS_PROXY_URL` (`https://cache.coh3stats.com`). Every call goes
through this cache; the frontend never calls Google Cloud Functions directly.

| Route                | Body / header                               | Success                                                                                                                                    | Errors                                                                       |
| -------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `POST /auth/login`   | all `openid.*` params from Steam's redirect | `200 { success, user: { steamID, profileID, createdAt, lastLoginAt }, accessToken, refreshToken, tokenType, expiresIn, refreshExpiresIn }` | `400` validation, `403 PROFILE_NOT_FOUND`, `401 AUTHENTICATION_FAILED`       |
| `POST /auth/refresh` | `{ refreshToken }`                          | `200 { success, accessToken, refreshToken (same), expiresIn, refreshExpiresIn }`                                                           | `401 INVALID_TOKEN \| TOKEN_EXPIRED \| SESSION_NOT_FOUND \| SESSION_EXPIRED` |
| `POST /auth/logout`  | `{ refreshToken }`                          | `200 { success }` (idempotent)                                                                                                             | `500` only                                                                   |
| `GET /auth/me`       | `Authorization: Bearer`                     | `200 { user, sessionID }`                                                                                                                  | `401`, `404 USER_NOT_FOUND`                                                  |

Protected routes (`requireAuth`) answer `401` with `code` `MISSING_TOKEN`, `TOKEN_EXPIRED` or
`INVALID_TOKEN`.

Tokens (HS256, issuer `coh3stats`, audience `coh3stats-api`):

- **Access Token**, 3h. Claims: `sub` = Steam ID, `pid` = Profile ID, `sid` = Session ID,
  `ava` = Steam avatar hash or null, `typ: "access"`, `exp`. Verified by signature only, so it
  stays valid after Logout until it expires.
- **Refresh Token**, 90 days, not rotated. Bound to one Session record; Logout deletes the
  Session and the token stops working immediately.

## 3. Login flow

```
1. User opens /login (no openid params)            → page shows "Sign in through Steam"
2. Click                                           → browser goes to https://steamcommunity.com/openid/login
                                                     ?openid.ns=http://specs.openid.net/auth/2.0
                                                     &openid.mode=checkid_setup
                                                     &openid.return_to={origin}/login
                                                     &openid.realm={origin}
                                                     &openid.identity=http://specs.openid.net/auth/2.0/identifier_select
                                                     &openid.claimed_id=http://specs.openid.net/auth/2.0/identifier_select
3. Steam redirects to {origin}/login?openid.*=…
4. Page POSTs the openid.* params to /api/auth/login
5. Next route → POST {BASE}/sharedAPIGen2Http/auth/login
   on 200: sets refresh cookie + hint cookie, returns { accessToken, expiresIn }
6. Page removes the openid params from the URL (router.replace) and navigates to the stored
   return path (e.g. the settings page that sent the user to log in), otherwise to
   /settings/account
```

`{origin}` is `window.location.origin`, so localhost, dev, preview and Vercel previews each
build their own return address.

### `/login` page behaviour

| State                                                | Behaviour                                                                    |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| Anonymous, no params                                 | "Sign in through Steam" button                                               |
| Params present                                       | Loader, finish login, go to the stored return path, else `/settings/account` |
| Already logged in (hint cookie + successful refresh) | Go straight to the stored return path, else `/settings/account`              |
| `403 PROFILE_NOT_FOUND`                              | Show the backend `message` ("play at least one match…")                      |
| Any other failure                                    | "Login failed" + **Try again** (restarts the Steam redirect)                 |

- English-only, hardcoded text.
- Not linked anywhere; may appear in the sitemap and be indexed.
- Only unexpected 5xx errors are reported to Sentry.

## 4. Token storage (ADR 0002)

| What          | Where                      | Readable by JS | Attributes                                                                 |
| ------------- | -------------------------- | -------------- | -------------------------------------------------------------------------- |
| Refresh Token | cookie `coh3stats_refresh` | No             | `HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=refreshExpiresIn` |
| Hint          | cookie `coh3stats_auth=1`  | Yes            | `Secure; SameSite=Lax; Path=/; Max-Age=refreshExpiresIn`                   |
| Access Token  | React memory only          | Yes            | never written to storage                                                   |

`Secure` is omitted on `http://localhost`. The hint cookie carries no secret; it only says
"this browser has a Session, a refresh is worth trying". Without it, no refresh is attempted,
so anonymous visitors never hit the Next server.

## 5. Next API routes (`pages/api/auth/`)

All three are `POST` only (`405` otherwise) and respond with `Cache-Control: private, no-store`.

### `login.ts`

- Body: `openid.*` params.
- Calls backend `/auth/login`.
- `200`: set both cookies, respond `{ accessToken, expiresIn }`.
- Error: pass status and `{ code, message }` through; set no cookies.

### `refresh.ts`

- Reads `coh3stats_refresh`. Missing → `401 { code: "NO_SESSION" }` and clear the hint cookie.
- Calls backend `/auth/refresh`.
- `200`: respond `{ accessToken, expiresIn }` (cookie unchanged, the token is not rotated).
- `401`: clear both cookies, pass `{ code }` through.

### `logout.ts`

- Reads `coh3stats_refresh`; if present calls backend `/auth/logout` (errors ignored).
- Always clears both cookies, responds `200`.

## 6. Client helpers (`src/auth/`)

| File                              | Purpose                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `cookies.ts`                      | Cookie names and attribute builders (shared by API routes and client)                       |
| `token.ts`                        | Decode Access Token claims (no signature check) → `{ steamID, profileID, avatarHash, exp }` |
| `steam-openid.ts`                 | Build the Steam redirect URL; pick `openid.*` params from a query object                    |
| `auth-store.ts`                   | In-memory access token + single in-flight refresh promise                                   |
| `authFetch.ts`                    | Authorized `fetch` wrapper                                                                  |
| `AuthProvider.tsx` / `useAuth.ts` | React state and hook                                                                        |

### `useAuth()`

```ts
type AuthStatus = "loading" | "authenticated" | "unauthenticated";
interface AuthUser { steamID: string; profileID: string; avatarHash: string | null }

useAuth(): {
  status: AuthStatus;
  user: AuthUser | null;        // from Access Token claims, no /auth/me call
  login(): void;                // redirect to Steam
  logout(): Promise<void>;      // POST /api/auth/logout, reset state (no UI uses it yet)
}
```

`AuthProvider` wraps the app in `_app.tsx`. On mount: if the hint cookie is absent →
`unauthenticated` with no network call; otherwise call `/api/auth/refresh`.

### `authFetch(input, init?)`

Plain function, usable outside React (e.g. `src/apis/*`).

1. If there is no access token or it expires in under 60s → refresh first.
2. Send the request with `Authorization: Bearer <accessToken>`.
3. Response `401` with `code: "TOKEN_EXPIRED"` → refresh once, retry once.
4. Refresh fails with `401` → clear the access token and hint cookie, set status
   `unauthenticated`, throw `AuthRequiredError`.
5. Concurrent callers share one in-flight refresh.

Other responses are returned unchanged to the caller.

## 7. Backend changes (`coh3-stats-be`, separate PR)

1. **Return address check** in `authenticateUserOnLogin`:
   - `openid.op_endpoint` must equal `https://steamcommunity.com/openid/login`.
   - The origin of `openid.return_to` must match `AUTH_ALLOWED_RETURN_ORIGINS`:
     ```
     https://coh3stats.com
     https://www.coh3stats.com
     https://dev.coh3stats.com
     https://preview.coh3stats.com
     /^https:\/\/coh3-stats-[a-z0-9]+-cohstats\.vercel\.app$/
     /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/
     ```
   - The Vercel pattern allows no dashes in the hash, so another Vercel team called
     `x-cohstats` cannot match. Vercel branch URLs are not supported.
   - Otherwise reject with `401 AUTHENTICATION_FAILED`.
2. **CORS**: add the Vercel and any-port localhost regexes (shared with 1.) to
   `ALLOWED_CROSS_ORIGINS`.
3. **Cache headers**: `Cache-Control: private, no-store` on all `/auth/*` responses and in
   `requireAuth`; `Vary: Authorization` in `optionalAuth`.
4. Specs for all of the above.

The frontend works against the current backend too, so the two PRs can land in either order;
the backend PR must be live before the feature is used beyond testing.

## 8. Tests

Jest, in `__tests__/auth/`:

- `steam-openid`: redirect URL for several origins; picking `openid.*` params.
- `token`: claim decoding, malformed tokens.
- `authFetch`: Bearer header, refresh before expiry, retry on `TOKEN_EXPIRED`, one shared
  refresh for concurrent calls, `AuthRequiredError` and state reset on failed refresh.
- API routes: cookie attributes on login, pass-through of backend errors, refresh without
  cookie, cookies cleared on refresh `401` and on logout.

No Playwright end-to-end login test (needs a real Steam account).

## 9. Open items outside this repo

- Confirm `cache.coh3stats.com` passes through (or answers) `OPTIONS` preflight requests and
  forwards the `Authorization` header.
