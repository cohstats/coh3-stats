# Glossary

## Identity

**Steam ID**
The 64-bit Steam account identifier, proven by Steam during login. The primary identity of a User.

**Profile ID**
The Relic (COH3) player profile identifier. Every User has exactly one; a Steam account without a COH3 profile cannot log in.

**User**
A person who has logged in to coh3stats at least once. Identified by their Steam ID, linked to one Profile ID.

**Player**
A COH3 profile shown on a player card, identified by its Profile ID. Exists whether or not anybody ever logged in for it.

## Authentication

**Login**
Proving identity through Steam and receiving a new Session. There is no registration; the first Login creates the User.

**Session**
One logged-in device/browser of a User. Created by a Login, ended by a Logout or by expiry. A User can have many Sessions.

**Access Token**
A short-lived credential that proves the caller's identity on each authorized request. Stays usable until it expires, even after Logout.

**Refresh Token**
A long-lived credential tied to exactly one Session, used only to obtain new Access Tokens. Stops working as soon as its Session ends.

**Logout**
Ending one Session. Other Sessions of the same User are unaffected.

## Settings

**Settings**
What a logged-in User can change about their own Player, at `/settings`. Always the logged-in User's own; the URL never holds a Profile ID.

**Privacy Setting**
A switch that hides one part of a player card (activity, nemesis, detailed stats, team standings, custom matches, last match time). Belongs to the Player, not the User, and hides the data for every viewer including the owner. Shown in the UI as positive "Show …" switches.

**Social Link**
A handle on another platform (Twitch, YouTube, X, Reddit, Discord, TikTok, Instagram, Bluesky) linked to a Player's card. Stored as the handle only, never as a URL.

**Background**
The pair of battlegroup art images shown on the sides of a Player's card on wide screens, `{ left, right }`, picked at `/settings/background` from predefined pairs (Background Presets). Off by default (not set). Automatic ("automatic") shows the default Preset of the Player's most played faction.
