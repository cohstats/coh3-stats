# Glossary

## Identity

**Steam ID**
The 64-bit Steam account identifier, proven by Steam during login. The primary identity of a User.

**Profile ID**
The Relic (COH3) player profile identifier. Every User has exactly one; a Steam account without a COH3 profile cannot log in.

**User**
A person who has logged in to coh3stats at least once. Identified by their Steam ID, linked to one Profile ID.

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
