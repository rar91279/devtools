## Why

When debugging a reducer the user wants one value (`cart.total`, `user.loggedIn`) next to every action, not to open each state and expand the same path again. Closes backlog #66.

Roadmap feature id: `store-pinned-path` (roadmap "Next: round 29", item 5). Dependencies: `lifecycle-hook-classes` first (build order: this item adds a row action to the shared `property-list`).

## What Changes

- A state row in the Store tab gets **Pin in log**; one pinned path per store.
- The log toolbar shows the pinned path as a chip with **Unpin**.
- Each log row shows the path's value after that action (short preview, full preview as tooltip), "–" when the path does not exist in that state, or "not kept" when the record's state was dropped before a value was taken.
- The hook takes the value at dispatch only while a path is pinned for that store, and once for the records it still keeps when the pin is set.
- Pins are kept per inspected origin and store name in the extension's local storage. Aurelia 1 (`aurelia-store`) first, then `@aurelia/state`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `state-store-inspection`: ADDED "Pinned path value at dispatch", "Setting a pin fills kept records".
- `store-tab`: ADDED "Pin a state path", "Pinned value on log rows", "Pin kept per site".

## Impact

`src/hook/store.ts` (`push`, a new `storePin` call, `view`), `src/hook/install.ts`, `src/shared/types.ts` (`StoreActionRecord.pinned`), `src/sidebar/components/property-list.ts|html` (optional `pin` row action), `src/panel/tabs/store-tab.ts|html`, `src/sidebar/preferences.ts`, the Store styles, unit tests, e2e on both fixtures, guide Store, Antora `store.adoc`. No permission, dependency or pre-hook byte. Dispatch path: work only while pinned, measured.
