## Why

Round 83, user decision 2026-12-21: top finding 2.10 of `docs/team/tab-review-2026-12-21.md` (review question 5.6, authorized with all findings). The lifecycle error count shows twice, on the app card ("N errors") and under "This page" ("N lifecycle errors"), and both open Components with `has:errors`. Noise pass NO1 (`docs/team/backlog.md` "Round 83").

## What Changes

- `pageStatus` no longer adds the lifecycle error item; the app card's "N errors" button stays the one place. "This page" then holds only recording tabs and iframe apps, and is not rendered when none is active (as today).
- The "Page status errors link" requirement goes with the item.

## Capabilities

### Modified Capabilities
- `overview-tab`: page status items.

## Impact

`src/panel/tabs/overview-tab.ts|html` (`pageStatus`, `errorTotal`, the `errors` item branch), `tests/overview-tab.spec.ts`, any e2e that reads "lifecycle errors" under "This page", the user guide and the Antora Overview page (`overview.adoc:85`). 0 hook bytes. Aurelia 1 and 2 alike.
