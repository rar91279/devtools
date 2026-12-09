## Why

The round 30 QA passed once its one blocking defect (the container owner label) was fixed in `ec38e2c5`, but left five open points a user meets: the Elements pane's More actions menu can close by itself right after a selection; Find lists a row that matches only on its registered name but marks nothing; starring a `person-card (user-card)` row also stars every plain `user-card`; after a reload the Store picker falls back to the page's first store, so kept rows of the store the user watched are hidden; the `store.png` alt text does not mention Copy as test. And the `hook-minify` build left the `keepNames` decision open: it costs about 1.6 ms per hook install and 0.18 MB page heap for names the extension never shows.

Roadmap feature id: `round-30-leftovers` (roadmap "Next: round 31", item 0). Dependencies: none; built first, (f) first inside it.

## What Changes

- (a) More actions stays open when the inspector re-reads the same component; it closes only when another component is selected.
- (b) Find marks the matched text inside the muted registered-name part ("(user-card)") when a row matches only there.
- (c) The star key of a component used under another tag is "tag (name)"; a plain name keeps meaning the plain rows, so stored stars stay valid.
- (d) After a reload or navigation the Store picker stays on the store the user chose, when the new page has a store of that name.
- (e) The Antora `store.png` alt text names Copy as test.
- (f) The production hook build drops `keepNames`; the byte bar is lowered to the new size plus 10%.

Aurelia 1: (b) and (c) come from Aurelia 1 `<require as>` names and are checked on the v1 fixture three times; (a), (d), (e) are shared panel code; (f) is the build of the hook both versions use.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "More actions survives a fresh read".
- `component-tree-ui`: ADDED "Find marks the registered name", "Star key with the written tag".
- `store-tab`: ADDED "Store picker across a reload".
- `release-packaging`: MODIFIED "Minified page hook" (no `keepNames`).

## Impact

`src/sidebar/components/inspector-view.ts` (`componentChanged`), `src/sidebar/components/tree-view.ts|html` (`flatten`, `TreeRow`), `src/panel/tabs/components-tab.ts` (`badgesOf`), `src/sidebar/devtools-shell.ts` (`selectedStarred`, `toggleStar`), `src/panel/tabs/store-tab.ts` (`onPageNavigated`, `apply`, `refresh`), `docs/antora/modules/ROOT/pages/store.adoc`, `vite.config.mjs` (mode `hook`), `tests/hook-build.spec.ts`; unit tests; e2e on both fixtures. No permission, dependency or pre-hook byte. (f) changes the built hook every recording path runs in: measured.
