# Spec: Settings pages (Account, Privacy, Social links)

Status: Implemented
Date: 2026-12-04
Related: [Steam login](./steam-login.md), [GLOSSARY](../../GLOSSARY.md)

## Problem

A COH3 player who logs in to coh3stats with Steam is dropped on their player card and can do
nothing else. They cannot control what their card shows to others, cannot link their Twitch,
YouTube or other channels, and cannot log out. The backend already stores Privacy Settings and
Social Links per Player and exposes them to the logged-in User, but there was no page to manage
them, and no way to discover that they exist.

## Solution

A logged-in "Settings" area at `/settings`, one page per section, menu on the left:

- **Account**: who you are logged in as, a link to your player card, Log out.
- **Privacy**: "Show …" switches for each Privacy Setting, saved with one Save button.
- **Social links**: one field per platform (handle or pasted profile URL), one Save button.

Anyone who opens a settings page without being logged in is sent to `/login` and brought back to
the exact settings page afterwards. Every player card gets a "Settings" link at the end of its tab
row. The pages are hidden from search engines.

## Implementation

### Routing

- `/settings` (client-side replace to `/settings/account`), `/settings/account`,
  `/settings/privacy`, `/settings/socials`. The URL never contains a Profile ID.
- `getSettingsRoute(section?)` in `src/routes.ts`.
- Thin pages in `pages/settings/*`, components in `screens/settings/*`. Fully client-rendered,
  static props only for translations (`common` + `settings`, English only; other locales fall
  back to English).
- The pages use `getLayout` (`src/page-layout.ts`, honoured by `_app`), so `SettingsLayout` stays
  mounted while switching sections and the settings are loaded once.

### Indexing

- Every settings page: `createPageSEO` + `noindex, nofollow`.
- Sitemap excludes `/settings`, `/settings/*`, `/*/settings`, `/*/settings/*`.
- `robots.txt`: `Disallow: /settings` and `Disallow: /*/settings` under `User-agent: *`.

### `SettingsLayout` (`screens/settings/settings-layout.tsx`)

Owns the auth guard, the single settings fetch, the shared settings state (React context) and the
menu. Visual pattern copied from the wiki layout (sticky aside with `NavLink`s, breakpoint 62em,
sticky offset under the header); on phones an avatar/alias row and a horizontally scrollable tab
strip. Menu entries come from `SETTINGS_SECTIONS` (`screens/settings/settings-sections.ts`), so a
new section is one entry plus one page. Header: avatar from the Access Token avatar hash (Steam
CDN, medium), alias from the public cached player stats endpoint, Profile ID as fallback.

| Auth status       | Behaviour                                                      |
| ----------------- | -------------------------------------------------------------- |
| `loading`         | Layout skeleton, no form                                       |
| `unauthenticated` | Store the current path as the return path, replace to `/login` |
| `authenticated`   | Render and load settings                                       |

A Session that ends while the page is open needs no extra handling: `authFetch` throws
`AuthRequiredError`, the status flips to `unauthenticated` and the guard redirects. Unsaved changes
are lost. Logging out from the Account section does not trigger the guard (it goes to `/`).

### Return path after login (`src/auth/return-path.ts`)

- Stored in `sessionStorage` (`coh3stats.auth.returnPath`) before going to `/login`. It can't
  travel in the OpenID `return_to` (the backend only checks its origin; `/login` reads the Steam
  params from it).
- `/login` reads and removes it after a successful login and in its "already logged in" branch.
  Valid → go there; otherwise → `/settings/account`.
- Valid: starts with exactly one `/`, not `//`, no `\`, no scheme, no control characters.

### Backend contract

`GET /players/me/settings` and `PATCH /players/me/settings` on the shared API through the cache
proxy, both through `authFetch`, both `Cache-Control: private, no-store`. Profile ID from the token.

```ts
type PrivacyKey =
  "activity" | "nemesis" | "detailedStats" | "teamStandings" | "customMatches" | "lastMatchTime";
type SocialPlatform =
  "youtube" | "twitch" | "x" | "reddit" | "discord" | "tiktok" | "instagram" | "bluesky";

interface OwnPlayerSettingsResponse {
  profileID: string;
  canEdit: boolean; // false = no player document yet, nothing to save to
  settings: {
    private: Record<PrivacyKey, boolean>; // true = hidden
    socials: Partial<Record<SocialPlatform, string>>; // handles only, never URLs
  };
  updatedAt: number | null; // ms
}

interface PlayerSettingsUpdate {
  // PATCH body, partial
  private?: Partial<Record<PrivacyKey, boolean>>;
  socials?: Partial<Record<SocialPlatform, string | null>>; // null or "" removes
}
```

- PATCH `200` returns the same body as GET and replaces local state (the form resets to it).
- PATCH `400 { error, details: string[] }`: `socials.<platform>` / `private.<key>` prefixes go to
  the field, anything else is a form-level error.
- `404 PLAYER_NOT_FOUND` (GET or PATCH) is treated like `canEdit: false`.

### Saving

- Explicit Save per section, disabled while the form equals the loaded settings (and, for Social
  links, while a field is invalid). The PATCH body contains only changed fields.
- Success shows a Mantine notification; a note says changes reach the public player card within
  15 minutes.
- Unsaved changes: `window.confirm` on in-app link clicks, the browser dialog on tab close.

### Privacy

Positive "Show …" wording, default ON; `privateToShow` / `buildPrivacyUpdate` convert between the
backend's `private` (true = hidden) and the UI. One note under all switches: these control what
coh3stats.com shows on your player card, for everyone including you; match and leaderboard data
come from Relic's public API and may still be visible elsewhere.

### Social links (`src/players/social-platforms.ts`)

Shared with the player card follow-up: label, displayed prefix, the backend's validation (regex and
max length, repeated exactly), handle-from-URL extraction and the profile URL builder.

| Platform  | Prefix              | Rule (trimmed, anchored)   | Max |
| --------- | ------------------- | -------------------------- | --- |
| Twitch    | `twitch.tv/`        | `^[A-Za-z0-9_]{4,25}$`     | 25  |
| YouTube   | `youtube.com/@`     | `^@?[A-Za-z0-9._-]{3,30}$` | 31  |
| X         | `x.com/`            | `^[A-Za-z0-9_]{1,15}$`     | 15  |
| Reddit    | `reddit.com/user/`  | `^[A-Za-z0-9_-]{3,20}$`    | 20  |
| Discord   | (text, no link)     | `^[a-z0-9._]{2,32}$`       | 32  |
| TikTok    | `tiktok.com/@`      | `^@?[A-Za-z0-9._]{2,24}$`  | 25  |
| Instagram | `instagram.com/`    | `^[A-Za-z0-9._]{1,30}$`    | 30  |
| Bluesky   | `bsky.app/profile/` | `^@?[A-Za-z0-9.-]{3,64}$`  | 65  |

A pasted profile URL (with or without scheme or `www.`) becomes the handle; a leading `@` is
dropped where the prefix already ends with one. A cleared field is sent as `null`.

### Account

Avatar, alias, Steam ID, Profile ID, "View my player card", Log out (`useAuth().logout()`, then
`/`).

### `canEdit: false`

Privacy and Social links show "Your profile hasn't been indexed yet. Play a ranked match and check
back later." with disabled fields. Account works normally.

### Player card

Last item in the tab row, "Settings", no icon, every card, every visitor. A link to `/settings`,
never the active tab.

## Testing

- Settings screens with React Testing Library, network mocked at `fetch`, auth state seeded
  through the auth store (`__tests__/screens/settings`).
- `/login` return path (`__tests__/pages/login-return-path.test.tsx`).
- Social-platform module (`__tests__/src/players/social-platforms.test.ts`).
- Playwright (`e2e/regression/settings.spec.ts`): anonymous visit ends on `/login`, `noindex`,
  robots.txt, player card link. No logged-in end-to-end test (needs a real Steam account).

## Out of scope

A user menu behind the header avatar (it links straight to `/settings/account`); showing Social Links and honouring Privacy Settings on the player card
(player card follow-up); log out of all Sessions, Session list, account deletion; cache purging
after a save; translations other than English; syncing login state between tabs; backend changes.
Browser back/forward with unsaved changes is not asked about.

## Notes

- Privacy Settings hide data for every viewer including the owner, so public player data stays
  cacheable.
- The "within 15 minutes" text depends on the backend lowering the player stats cache from "until
  7 AM UTC" to at most 13 minutes 30 seconds (13 minutes leaves a margin): the player page adds its
  own shared cache on top (`s-maxage=30, stale-while-revalidate=60`, up to ~90 seconds). Ship
  together and check the backend limit before deploying, or adjust the text.
- The cache proxy must forward `Authorization`, answer CORS preflights and honour `no-store` for
  the settings endpoints (same open item as the Steam login).
- Optional backend improvement: include the alias in the settings response, so the menu header
  doesn't need the public stats call.
