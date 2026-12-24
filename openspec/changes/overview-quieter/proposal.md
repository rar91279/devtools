## Why
The Overview says the version twice, shows the page address Chrome already shows, and repeats small numbers. User, 2026-12-24: "Simple. Powerful. Unobtrusive.", less noise, but the answers stay. Feature: rulings 8, 9, 14, 19 and 27, round 95 item 3. Depends on: nothing.

## What Changes
- The version box goes. The heading holds the exact version, its tooltip the source; page address and "Vite dev server" leave the page.
- Tiles: no attribute count, the route as "at /users/1", store names only from two stores on.
- Libraries stand beside the tiles, below them when narrow: "Libraries (4), all 2.0.0-rc.2", then names; a version only where it differs. Aurelia's internal packages only when their version differs.

Aurelia 1 and 2. Aurelia 1 versions each package on its own, so its libraries always show their version.

## Capabilities
### Modified Capabilities
- `overview-tab`.

## Impact
`src/panel/tabs/overview-tab.*`, `src/shared/package-versions.ts`, `sidebar-debug-host.ts` (`vite` leaves `PageVersions`). 0 hook bytes.
