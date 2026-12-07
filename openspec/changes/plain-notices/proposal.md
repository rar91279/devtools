## Why

Three texts users read first are wrong or stale for RC1. The popup on Aurelia 2 pages says "look for the Aurelia tab under the Elements tab side pane", a place that is not where the panel is; the v1 popup words it differently. The Messaging tab's unsupported notice says "The Messaging tab supports Aurelia 2.", but Messaging has worked on Aurelia 1 since round 13. The Router tab answers `@aurelia/router-direct` with the bare "Not supported in this version", which design-constraints §10 forbids. A few visible "pending" words may remain outside promise branches (§10: "Still activating").

Roadmap feature id: `plain-notices` (roadmap "Next: round 22", item 4; architecture §28 R22-4; `closeout-round-22.md` #12-#15; backlog round-8 candidate 14, round-11 candidates 8 and 10, round-15 candidate 8, `explore-round-21.md` §4).

## What Changes

- Messaging: the `unsupported` notice is deleted with its branch if this build's hook can never answer `unsupported`, else reworded.
- Router tab, `@aurelia/router-direct`: title "This router is not supported", text naming what works.
- Popups: one sentence for both versions; v1 heading in the v2 form.
- Visible "pending" outside promise branches becomes "Still activating"/"activating".
- Parts dropped if round 21's `round-20-leftovers` already did them.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `messaging-tab`: ADDED "No stale version notice".
- `panel-router-tab`: ADDED "Unsupported router notice".
- `detection-status-ui`: ADDED "Popup points to the panel".

## Impact

`src/panel/tabs/messaging-tab.html|ts`, `src/panel/tabs/router-tab.ts`, `src/popups/enabled-v1.html`, `enabled-v2.html`, any file with visible "pending"; unit and popup e2e tests; user guide (Install, Router, Messaging) and Antora pages. No permission, no dependency, no pre-hook bytes.
