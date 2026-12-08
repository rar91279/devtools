# Design

## Context

HEAD `d4e7f20` (names binding, lines not). `tree-view.ts` builds rows in one pass with `matcher` (label hit or `searchable` badge words) and keeps ancestors of matches visible; `matchIds` feeds keyboard navigation. `components-tab.ts` debounces `searchText` into `filter`; `badgesOf` builds the badges (count badges are not searchable). `preferences.ts` reads and writes `localStorage` with `try`.

## Decisions

**D1 Parser.** `parseTreeQuery(text, regex): { text: string; include: Qualifier[]; exclude: string[]; unknown: string[] }` in `components-tab.ts` (pure, exported for tests): whitespace-separated words `is:starred`, `is:activating`, `has:errors`, `is:updated` go to `include`; other `is:`/`has:` words to `unknown`; in plain mode `-word` goes to `exclude`; the rest is joined back as `text`. In regex mode `-` is regex text.

**D2 One pass.** `tree-view` gets an optional `rowFilter(item, badges): boolean` bindable; a row matches when the text matcher (if any) and `rowFilter` (if any) both pass. Exclusion hides the row's own match but keeps matching descendants visible (they keep their ancestors as today). No second walk.

**D3 Qualifier tests.** `is:activating`: a badge with class `pending`; `has:errors`: a badge with class `errors`; `is:updated`: a count badge whose word starts with "updated"; `is:starred`: the row's name in the star set.

**D4 Stars.** Key `au-devtools.stars.<origin>` (the inspected page's origin), a JSON array of component names, at most 200 (oldest dropped). The star badge `{ text: '★', word: 'starred', className: 'starred', title: 'Starred' }`. The Star button in the inspector header: `aria-pressed`, title "Star <name>" / "Unstar <name>", visible text ★/☆ with an accessible name. Panel and pane share the extension origin, so both see the same stars; the panel's tree refreshes the badge on toggle.

**D5 Messages.** "Unknown filter is:foo" under the field (the existing no-match line's place, `role="status"`); the search field's title lists the qualifiers.

**D6 Decided defaults** (roadmap ASK USER): per origin and name, local storage, 200; Star in the inspector header only.

## Measurement

Filter time on the tree-stress page (1 000 rows) typing `is:starred user`: panel `performance.now` from the debounced filter to the next frame, median of 7, before and after, within noise.

## Risks

- Two components with the same name share a star (by design: instance ids change on reload).
