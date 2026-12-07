## Why

`src/sidebar/sidebar-app.css` is 2052 lines at `af4f624` and holds the styles of every shared component (search, tree, inspector header and sections, property rows, the Internals groups, Evaluate, Settings, reactivity, plugin content). The code review of rounds 13-14 measured it at 2033 lines with 66 commits and named it the cause of merge collisions between parallel developers. The review suggested the Vite `foo.css` pairing; that does not work for shared components here: a CSS file paired with a component used by both surfaces lands in the shared JS chunk's stylesheet (`build/devtools-shell-*.css`), which neither `sidebar.html` nor `panel.html` links. That is why `panel-app.css` pulls the shared styles in with `@import` (commit `710ae99`). This change splits the file into one stylesheet per area under `src/sidebar/styles/`, imported in today's order from `sidebar-app.css`, so the built CSS stays byte-for-byte the same.

Roadmap feature id: `styles-per-area` (roadmap "Next: round 20", item 5; architecture §26 R20-5; `backlog.md` "round-16 candidates" 4; `code-review-rounds-13-14.md` cleanup 4).
Dependencies: none in round 20 (no other round 20 item touches CSS). After round 19.

## What Changes

- `src/sidebar/sidebar-app.css` keeps its header comment and becomes an ordered list of `@import`s; its sections move, unchanged and in order, into 13 files under `src/sidebar/styles/` (each a contiguous run of today's sections).
- Unit tests that read `sidebar-app.css` as text read the shared styles through one helper that inlines its `@import`s.
- The rule "shared component styles load with each surface's entry stylesheet; no stylesheet is paired with a shared component" is written into `ui-theme` and checked by a unit test.
- `CLAUDE.md` (styling line and Key Files) and `docs/team/design-constraints.md` ("Tokens only" line) name the new layout (ASK USER default: yes).
- No visible change: built `dist/build/sidebar.css` and `dist/build/panel.css` are byte-identical before and after.

Aurelia 1: not affected (styles only).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-theme`: ADDED "Shared component styles load with each surface's entry stylesheet".

## Impact

`src/sidebar/sidebar-app.css`, new `src/sidebar/styles/*.css` (13 files); `tests/helpers.ts` (`readSharedStyles()`), `tests/filter-field.spec.ts`, `tests/sidebar-app.spec.ts`, `tests/tokens.spec.ts` (read through the helper; same assertions), new `tests/styles.spec.ts`; `CLAUDE.md`, `docs/team/design-constraints.md`. No user guide change.
