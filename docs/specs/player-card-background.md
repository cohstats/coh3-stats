# Spec: Player card Background (battlegroup art)

Status: Implemented
Date: 2026-12-12
Related: [Settings pages](./settings-pages.md), [GLOSSARY](../../GLOSSARY.md)

## Problem

The player card header is plain. On a wide screen the space left and right of the content is
empty. We want each Player to have a faction-themed background there, and to let them pick it in
their Settings, the same way they manage their Social Links.

## Solution

Show two pieces of official battlegroup art from the game, one in the empty space on each side of
the player card. Each image fades out toward the content and down the page. It reaches only
slightly under the content, so the stats stay clean.

A Player picks their Background on a new Settings page, `/settings/background`. For now they
choose from **predefined pairs** (a left and a right image that go together); they can't pick the
left and right image separately. Picking each side on its own is planned as a premium feature
later: the data model and API support it already, but the UI for it stays hidden and the backend
rejects it for now.

Three parts, in this order:

1. **Backend**: store, validate and return the Background in the player settings.
2. **Settings page**: `/settings/background` to pick a pair.
3. **Player card**: render the stored Background.

A working prototype of part 3 is on branch `feature/player-card-faction-backgrounds-6358a1` in
coh3-stats (`screens/players/tabs/components/player-card-background.*`, the "sides" mode). Keep
its side-art rendering; drop the banner and mirror modes and the `?bg` / `?bgmode` / `?bgl` /
`?bgr` query switches.

## Terms

- **Background**: the pair of images shown on the player card, `{ left, right }`.
- **Background Image**: one battlegroup image, identified by its CDN path.
- **Background Preset**: a predefined, named pair of Background Images.

Add **Background** to `GLOSSARY.md` under Settings.

## Images

All images are already on the CDN. Use the 1104×1104 `_large.webp` version on the card
(92–392 KB each) and the 384×384 `_medium.webp` version for thumbnails on the Settings page.
Every image below has both versions.

Paths are stored **without the host**, starting with `/`, e.g.
`/export/images/battlegroups/german/terror_ger_large.webp`. The client prefixes
`config.CDN_ASSETS_HOSTING` (`https://cdn.coh3stats.com`).

Path pattern: `/export/images/battlegroups/<folder>/<battlegroup>_large.webp`

| Faction   | Folder         | Battlegroups                                                                                                                                  |
| --------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Wehrmacht | `german`       | `breakthrough_ger`, `coastal_ger`, `last_stand_ger`, `luftwaffe_ger`, `mechanized_ger`, `siege_breaker_ger`, `terror_ger`                     |
| DAK       | `afrika_corps` | `armored_ak`, `combined_arms_ak`, `dak_battlefield_ak`, `elite_forces_ak`, `italian_infantry_ak`, `kriegsmarine_ak`, `panzerjager_kommand_ak` |
| US Forces | `american`     | `advanced_infantry_us`, `armored_us`, `free_french_us`, `italian_partisan_us`, `paratroopers_us`, `spec_ops_us`, `special_weapons_us`         |
| British   | `british`      | `air_and_sea_uk`, `armored_uk`, `ausdefense_uk`, `can_shock_uk`, `indian_artillery_uk`, `polish_cavalry_uk`, `special_services_uk`            |

These 28 paths are the **allowed Background Images**, the only values the backend accepts.

### Background Presets

Each Preset has a stable `id` (used by the UI only, never stored), a faction, and a left and right
battlegroup. The first Preset of each faction is that faction's **default**.

| id                     | Faction  | Left                   | Right                    |
| ---------------------- | -------- | ---------------------- | ------------------------ |
| `german-1` (default)   | german   | `breakthrough_ger`     | `terror_ger`             |
| `german-2`             | german   | `luftwaffe_ger`        | `siege_breaker_ger`      |
| `german-3`             | german   | `mechanized_ger`       | `last_stand_ger`         |
| `german-4`             | german   | `coastal_ger`          | `breakthrough_ger`       |
| `dak-1` (default)      | dak      | `armored_ak`           | `dak_battlefield_ak`     |
| `dak-2`                | dak      | `elite_forces_ak`      | `kriegsmarine_ak`        |
| `dak-3`                | dak      | `italian_infantry_ak`  | `panzerjager_kommand_ak` |
| `dak-4`                | dak      | `combined_arms_ak`     | `armored_ak`             |
| `american-1` (default) | american | `armored_us`           | `paratroopers_us`        |
| `american-2`           | american | `special_weapons_us`   | `spec_ops_us`            |
| `american-3`           | american | `advanced_infantry_us` | `italian_partisan_us`    |
| `american-4`           | american | `free_french_us`       | `armored_us`             |
| `british-1` (default)  | british  | `armored_uk`           | `can_shock_uk`           |
| `british-2`            | british  | `air_and_sea_uk`       | `special_services_uk`    |
| `british-3`            | british  | `indian_artillery_uk`  | `polish_cavalry_uk`      |
| `british-4`            | british  | `ausdefense_uk`        | `armored_uk`             |

The defaults were checked in the prototype. The other pairs have not been checked on the card
yet; check them while building the Settings page and swap images where a pair looks wrong.

## Part 1: Backend (coh3-stats-be)

Follow how Social Links are done in `functions/src/libs/players/player-settings-types.ts` and
`player-settings.ts` (on `master`; the local checkout may be behind).

### Storage

On the `players/{profile_id}` document, under `settings`:

```ts
interface PlayerBackgroundSettings {
  left: string; // CDN path without the host, one of the allowed Background Images
  right: string;
}

interface PlayerSettings {
  version?: number;
  private?: PlayerPrivacySettings;
  socials?: PlayerSocialSettings;
  background?: PlayerBackgroundSettings | "automatic"; // new
  updatedAt?: Timestamp;
}
```

| Stored value      | Meaning                                                           |
| ----------------- | ----------------------------------------------------------------- |
| missing           | **Off** (the default): no Background                              |
| `{ left, right }` | The chosen Background                                             |
| `"automatic"`     | Automatic: the default Preset of the Player's most played faction |

Missing == default, as with the other settings: never write the default into the document.

### Catalog

`BACKGROUND_IMAGES` (the 28 allowed paths) and `BACKGROUND_PRESETS` (the pairs, as
`[left, right]` paths) in `player-settings-types.ts`. Adding an image or a Preset is one entry
there plus the same entry in the frontend copy.

### Validation (`validatePlayerSettingsUpdate`)

Accept a new top-level key `background`:

- `{ left, right }`: both strings, both in `BACKGROUND_IMAGES`, and the pair must equal one of
  `BACKGROUND_PRESETS`. Otherwise reject with `background is not an allowed Background`.
- `"automatic"`: the default Preset of the most played faction.
- `null`: removes the field, the Background is off.
- Anything else: `background has to be an object, "automatic" or null`.

Put the pair check in its own function, `_isAllowedBackgroundPair(left, right)`. When the premium
feature comes, this is the one place that changes (any two allowed images for a premium Player).

`buildPlayerSettingsFirestoreUpdate`: `settings.background` = the value, or `FieldValue.delete()`
for `null`.

### Resolving (`resolvePlayerSettings`)

Add `background` to `ResolvedPlayerSettings`:

```ts
background: { left: string; right: string } | "automatic" | null; // null = off
```

A stored value that is malformed or not in `BACKGROUND_IMAGES` resolves to `null` (off),
the same way a bad Social handle is dropped. Do **not** apply the Preset pair check when
resolving: once a premium Player saves a custom pair, it must keep showing. Only the image
allowlist applies.

`resolvePlayerSettings` feeds both `GET/PATCH /players/me/settings` (via
`getOwnPlayerSettings`) and the public `GET /players/:id/profile` (`playerSettings` in
`buildPlayerProfileView`), so both carry `background` with no further change. The PATCH already
calls `playerStatsCache.invalidate(profileID)`.

### Tests

In `functions/src/tests/libs/players/player-settings.spec.ts`:

- validate: each Preset pair accepted; `"automatic"` and `null` accepted; a non-Preset pair, an
  unknown path, a full URL (`https://cdn.coh3stats.com/...`), a non-string and extra keys
  rejected;
- the Firestore update for set, `"automatic"` and `null` (delete);
- resolve: missing → `null`, `"automatic"` → `"automatic"`, a stored non-Preset pair of allowed images
  kept, an unknown path → `null`.

## Part 2: Settings page (coh3-stats)

Follow [Settings pages](./settings-pages.md) and the Social Links section
(`screens/settings/socials-section.tsx`, `pages/settings/socials.tsx`).

### Shared module: `src/players/player-backgrounds.ts`

The frontend copy of the catalog, used by the Settings page and the player card, like
`social-platforms.ts`:

- `BACKGROUND_PRESETS`: `{ id, faction: raceType, left, right }[]` in the order of the table above;
- `getDefaultBackgroundPreset(faction)`;
- `getBackgroundImageUrl(path)`: `config.CDN_ASSETS_HOSTING + path`;
- `getBackgroundThumbnailUrl(path)`: the same with `_large.webp` → `_medium.webp`;
- `findBackgroundPreset(left, right)`: the Preset for a stored pair, or `undefined`;
- `ALLOW_CUSTOM_BACKGROUND_PAIR = false`: the premium switch, see below.

Unit tests in `__tests__/src/players/player-backgrounds.test.ts`: every Preset path follows the
pattern, ids are unique, each faction has exactly one default, the thumbnail URL mapping.

### Types (`src/players/player-settings.ts`, `src/coh3/coh3-types.ts`)

- `OwnPlayerSettingsResponse.settings.background` and `PlayerPublicSettings.background`:
  `{ left: string; right: string } | "automatic" | null`;
- `PlayerSettingsUpdate.background?: { left: string; right: string } | "automatic" | null`;
- `mapSettingsErrors`: map `background …` errors to the form (single field `background`).

### Route and menu

- `SettingsSection` gets `"background"`; `getSettingsRoute("background")` → `/settings/background`.
- `SETTINGS_SECTIONS`: new entry after Social links, `labelKey: "sections.background"`, icon
  `IconPhoto`.
- `pages/settings/background.tsx`: thin page with `getSettingsLayout`, like `socials.tsx`. Already
  covered by the `noindex`, sitemap and robots rules for `/settings/*`.

### Page content (`screens/settings/background-section.tsx`)

- Title "Profile background", one line of help: "Shown on the sides of your player card on wide
  screens."
- A radio card group (Mantine `Radio.Card` or `Chip` styled cards):
  - **None**: "No background" (value: `null`, the default);
  - **Automatic**: "Art from your most played faction" (value: `"automatic"`);
  - one card per Preset, grouped by faction under a faction heading with the faction icon
    (`FactionIcon`). The card shows the two `_medium` thumbnails side by side (left, right), no
    text needed beyond an accessible label such as "Wehrmacht: Breakthrough and Terror".
- The selected card is the loaded value: None for `null`, Automatic for `"automatic"`, the matching
  Preset for a pair. A stored pair that matches no Preset (later: a premium custom pair) shows as
  "Custom" and stays selected until the Player picks something else.
- Save button, disabled while the selection equals the loaded value. The PATCH body is just
  `{ background: … }`. Same success notification, "within 5 minutes" note, unsaved-changes guard
  and `canEdit: false` message as the other sections.
- Optional, if cheap: a small live preview strip under the cards (the two images with the same
  fade as on the card).
- **Hidden for now**: separate left and right pickers. Build nothing for them yet beyond
  `ALLOW_CUSTOM_BACKGROUND_PAIR = false`; this is where they go when premium arrives.

Texts go into the `settings` namespace (English only, like the other sections).

### Tests

React Testing Library in `__tests__/screens/settings`, like the Social Links tests: loads and
selects the stored value (None, Automatic, a Preset, an unknown pair as Custom), Save sends only
`background`, `400` shows the form error, `canEdit: false` disables the cards.

## Part 3: Player card (coh3-stats)

### Which Background to show

In `screens/players/index.tsx`, from `playerProfile?.settings.background`:

| Value             | Shown                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `{ left, right }` | that pair                                                                                                   |
| `null`            | nothing (the default)                                                                                       |
| `"automatic"`     | the default Preset of the most played faction (most wins + losses over all modes in `playerData.standings`) |
| profile missing   | same as `null` (the profile failed to load)                                                                 |
| no games at all   | nothing                                                                                                     |

`getMostPlayedRace(standings)` already exists in the prototype.

### Rendering

`PlayerCardBackground({ left, right })` (take the prototype's `PlayerCardSideArt`), rendered as the
first child of the `player-card` container. The container, the header container and the `Tabs`
get `pos="relative"` so they paint above it. `PlayerSummary`'s `Paper` gets `bg="transparent"`.

CSS (from the prototype, with the overlap cut to 30%):

```css
/* The layer is as wide as the viewport, it shouldn't add a horizontal scroll */
:global(body):has(.sides) {
  overflow-x: clip;
}

.sides {
  --content-width: min(100vw, 1310px); /* config.mainContainerSize */
  --overlap: 48px; /* how far the art goes under the content */
  position: absolute;
  z-index: 0;
  pointer-events: none;
  top: calc(-1 * var(--mantine-spacing-xs)); /* up to the site header */
  left: 50%;
  width: 100vw;
  transform: translateX(-50%);
  height: 900px;
}

.side {
  position: absolute;
  top: 0;
  bottom: 0;
  width: calc((100vw - var(--content-width)) / 2 + var(--overlap));
  background-size: cover;
  background-repeat: no-repeat;
  opacity: 0.7;
}

.sideLeft {
  left: 0;
  background-position: right top;
  mask-image:
    linear-gradient(to right, black 55%, transparent 100%),
    linear-gradient(to bottom, black 45%, transparent 100%);
  mask-composite: intersect;
}

.sideRight {
  right: 0;
  background-position: left top;
  mask-image:
    linear-gradient(to left, black 55%, transparent 100%),
    linear-gradient(to bottom, black 45%, transparent 100%);
  mask-composite: intersect;
}
```

- Images are CSS `background-image`, `aria-hidden`, no `next/image` (no domain config needed).
- **Only render at `min-width: 1440px`** (CSS `display: none` below it). Narrower screens have no
  real gutter, so it would just be a tinted strip. Under 1440px no image is downloaded, since a
  `display: none` element's background is not fetched.
- Check light mode: the art fades into `--mantine-color-body`, which is light there. If it looks
  washed out, lower the opacity for `[data-mantine-color-scheme="light"]`.

### Tests

- Unit: `getMostPlayedRace`, and the value → shown pair logic from the table above (pure function,
  e.g. `resolvePlayerCardBackground(settingsBackground, standings)`).
- Playwright (`e2e/regression`): at 1920px wide the player card has `player-card-background` with
  two images; at 1280px it is not visible; no horizontal scroll at either width.

## Out of scope

- Selecting the left and right image separately (premium, later). The backend check and the
  hidden UI switch are the hooks.
- Other images than battlegroup art (banners, loading screens): looked at, the battlegroup art
  won.
- Background on other pages (leaderboards, match details).
- Cache purging beyond the existing invalidate-on-save.

## Rollout

Ship the backend first. The frontend must handle `background` being absent from the API (old
backend, cached responses) as `null`. Then the Settings page and the player card can go in one
PR.
