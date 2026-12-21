## Context

Read on HEAD `40b042fa`.

- `src/sidebar/text-match.ts` `textMatcher(query, regex)`: substring, lower-cased; `find` returns `{ at, length }` in the original text for the `<mark>`.
- `src/sidebar/components/tree-view.ts` `matcher` uses `textMatcher` for both `search.text` (Components only: no other tab binds `search`) and `filter` (Services, Resources, Router, Messaging). Matching is on `item.label` (the written tag, else the name) and searchable badge words ("registered as <name>").
- `src/panel/tabs/components-tab.ts` `rowFilterOf`: the `-word` exclusions use `textMatcher(word, false)` on the label and badge words.
- `src/sidebar/sidebar-debug-host.ts` `searchComponents`: an eval walks `getComponentTreeV2()` and keeps `node.name.toLowerCase().includes(query)`, first 20; the written tag is not matched. `component-search.ts` lower-cases the query before sending it.
- The tree has no class name (`ComponentTreeNode` carries name, tag, kind, ids and flags).

## Verify first

1. At HEAD, searching `UserCard` in Components and in the Elements pane finds nothing on both fixtures (unit: `textMatcher('UserCard').test('user-card')` is false; the eval filter has the same shape).
2. The Aurelia 1 fixture's class names follow the convention (`UserCard` → `user-card`), so the fold alone covers them; a class whose element name differs (`@customElement('x') class Y`) is the case D3 leaves out.
3. The Elements pane eval at the `?many=1000` page returns at most a few hundred small rows (name, tag, key, kind, two flags); keep the 20-result cap after the filter. If a fixture tree is larger than 5,000 rows, cap the rows the eval returns at 5,000 and say so in the commit body.

## Decisions

**D1 One matcher.** `nameMatcher(query, regex = false)`: with `regex` it is `textMatcher(query, true)`. Otherwise it folds the query (`toLowerCase()`, hyphens removed); `test(text)` folds the text the same way and checks `includes`; `find(text)` folds the text while keeping an index map from folded to original positions, so `at` and `length` cover the original characters, hyphens inside the match included (`UserCard` marks all of `user-card`). An empty folded query (only hyphens) matches everything like an empty query. Exported fold helper is not needed outside the file.

**D2 Where it is used.** `tree-view` uses `nameMatcher` for `search.text` and keeps `textMatcher` for `filter`; badge words are matched with the same matcher as the label. `rowFilterOf` uses `nameMatcher(word)` for exclusions. The Elements pane: the eval returns every non-synthetic node as `{ key, name, tag, type, containerless, inShadowRoot }` and `searchComponents(query)` filters on the extension side with `nameMatcher(query).test(tag ?? name) || test(name)`, then keeps the first 20 in tree order. `component-search.ts` stops lower-casing the query (the matcher folds). One matcher, so the panel and the pane always agree.

**D3 No class name in the tree (pushback).** The request says "match the class name where the tree has it"; the tree has none. Adding `Type.name` to every node costs hook bytes and transport on every tree read, and production builds minify it (the round 74 Services e2e met `AuthService` minified to `In`). The fold covers the class-name convention. Not built; written as a not-done line and an optional question to the user.

**D4 Words.** No UI text changes. The guide says the search ignores case and hyphens, so a class name such as `UserCard` finds `<user-card>`.
