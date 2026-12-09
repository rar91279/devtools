## Why

A reducer bug often shows as "after reload the state is wrong"; today a reload wipes the Store log, so the actions before the reload cannot be compared with the ones after. Closes backlog #65.

Roadmap feature id: `store-keep-log-on-reload` (roadmap "Next: round 30", item 3). Dependencies: `hook-minify` first (build order); `store-action-as-test` (item 4) builds on its earlier-row rule.

## What Changes

- A **Keep on reload** checkbox in the Store log toolbar, off by default; the choice is remembered (the log is not).
- When on, a reload or navigation keeps the current log in the panel's memory, adds a divider row "Page reloaded at HH:MM:SS", and the new page's actions follow below it.
- Rows before a divider are read-only: action, changes, pinned value and any state the panel already fetched; no Jump to state, no Dispatch again; title "From before the reload"; a state never fetched shows "State not kept (page reloaded)".
- Clear empties everything; the total stays within the Timeline buffer size (oldest rows first, dividers included).
- Nothing is written to disk; the kept log is lost when DevTools closes. Store log only (not Timeline or Messaging).
- Aurelia 1 (`aurelia-store`) first, then `@aurelia/state` (shared panel code; the hook is not touched).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: ADDED "Keep the Store log on reload", "Rows from before a reload", "Kept log within the buffer".

## Impact

`src/panel/tabs/store-tab.ts|html|css` (`onPageNavigated`, rows, `selected`, trim, fetch keys), `src/sidebar/preferences.ts` (one key), unit tests, e2e on both fixtures, guide Store, Antora `store.adoc`. No hook change, no permission, dependency or pre-hook byte. Not a recording path.
