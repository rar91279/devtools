## Context

Read on HEAD `bd8eff84`.

- `components-tab.ts`: the search parses words into qualifiers, exclusions and text (`query`), matches rows in one pass; `unknownFilterText` and `noMatchText` list the words.
- `source-locator.ts`: `allMaps()` (private) loads the source map of every page script and inline block, each cached in `maps`; `byName(name)` filters map sources with `nameMatches(source, name)` (file name equals the name or its PascalCase, any JS/TS extension); `clear()` empties the caches (page reload).
- Open in editor resolves the exact file of a definition with `findFunction(text)` (searches every script's text for the class source) then `locate()`: exact but one full-text scan per definition.

## Verify first

1. Time `allMaps()` on both fixtures' dev builds and on the prod build (`dist-prod`) through the unit locator tests' fake deps sized like the fixture (number of scripts and sources): if a first `file:` would block the search over 500 ms on the fixtures, show "Searching…" until the set is ready (D3) — expected either way.
2. Check that both fixtures' served scripts have source maps the locator reads (the Open in editor e2e already relies on it); if the Aurelia 1 fixture has none, the e2e for Aurelia 1 checks the no-maps message instead.

## Decisions

**D1 By name, not by definition (chosen).** One pass over the cached map sources: collect the sources whose path contains the text, turn each file name into its component names (`user-card.ts` → `user-card`; `UserCard.ts` → `user-card` through the same fold as the name search), and match rows by that name set. Cost: one map load per page, then a Set lookup per row. Rejected: (b) the exact file per definition through `findFunction` (one scan of every script per distinct definition, seconds on large pages, on every first `file:` search). Limit: `@customElement('x') class Y` in `y.ts` is found by `file:` only if its file is named `x.ts`; `shortcut:` comment in code and one line in the docs.

**D2 Path text.** The match runs on the source path as `sourcePath` gives it (relative to the map's source root), lower-cased, `\` read as `/`, so `file:users/` and `file:Users\` both work.

**D3 Async.** The first `file:` word starts the map read; until it answers, matching rows are not filtered and the status says "Searching…" (the existing busy state); then the search re-runs. Later words use the cached set until `clear()`.

**D4 No maps.** When no map loads, the no-match line reads "file: needs source maps; none were found on this page." instead of the generic hint.

## Not done

- `file:` in the Elements pane's Find component: it searches in the page (`component-search`), which has no source maps; the panel's Components search is where the query words live.
- Showing the file path on rows or in a column (noise; Open in editor already goes there).
