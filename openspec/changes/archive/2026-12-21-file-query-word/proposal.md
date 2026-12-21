## Why

Round 79 item G8 of `docs/team/parity-research-2026-12-21.md`: Vue DevTools v9 filters the tree with `file:` ("every component from users/"). Our Components search reads `is:starred`, `is:activating`, `is:cached`, `has:errors`, `is:updated`, `sort:updates` and `-word` (`src/panel/tabs/components-tab.ts`), with no file word. The hook knows no source file per definition; the panel already reads the page's source maps for Open in editor (`src/sidebar/source-locator.ts`: `byName` lists the map sources whose file name is a component's name, `allMaps` caches every loaded map).

## What Changes

- Design first (design.md decides; the developer confirms D1 with the Verify-first measure before building).
- `file:<text>` in the Components tab's Find component box keeps the rows whose component's source file path, as the page's source maps name it, contains `<text>` (case-insensitive, `/` and `\` alike). Combined with the other words by AND; `-file:<text>` is not offered.
- The file of a component is found by name, as Open in editor already falls back to: a map source whose file name is the component's name (`user-card.ts`, `UserCard.ts`, `.js`, `.mjs`…). A component whose file is named differently is not found by `file:`; the docs say so.
- The source maps are read once, on the first `file:` word, then cached until the page reloads; while they load the search shows the usual "Searching…" state; a page without source maps shows "file: needs source maps; none were found on this page."
- The Unknown filter and no-match hints name `file:<path>`.
- Aurelia 1 and 2 alike (the panel reads the maps; no hook bytes).
- UX noise check (UX expert, 2026-12-21): no new control; the word lives in the existing box and the existing hint sentences; no column or badge for file paths.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `component-tree-ui`: the `file:` search word.

## Impact

`src/panel/tabs/components-tab.ts` (query parse, hints, async match set), `src/sidebar/source-locator.ts` (a public `sourcesMatching(text)` over the cached maps), `src/sidebar/sidebar-debug-host.ts` (pass-through); unit `tests/components-tab.spec.ts` (or the query parser spec), `tests/source-locator.spec.ts`; e2e (written, QA runs) a Components search spec on both fixtures; docs `docs/user-guide.md` Components search words, `docs/antora/modules/ROOT/pages/components.adoc`, `shortcuts.adoc` if it lists the words. 0 hook bytes. No dependency, permission or manifest change.
