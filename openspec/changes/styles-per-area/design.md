# Design

## Context

At `af4f624`: `src/sidebar/main.ts` imports `./tokens.css` and `./sidebar-app.css`; `src/panel/panel-app.css` starts with `@import '../sidebar/tokens.css'; @import '../sidebar/sidebar-app.css';` and the comment "The panel pulls the shared tokens and component styles in through CSS so no stylesheet module is shared between the two entry chunks." `sidebar.html` links `build/sidebar.css`, `panel.html` links `build/panel.css`; the shared components' JS goes into `build/devtools-shell-<hash>.js`. Panel-only components pair their CSS by convention (`split-pane.css`, `profiler-tab.css`, …) and land in `panel.css`. No shared component has a paired `.css`; all their rules are in `sidebar-app.css` (no shadow DOM, so every rule is global and order decides ties).

Sections of `sidebar-app.css` at `af4f624` (line of the section comment):

| File under `src/sidebar/styles/` | Sections | Lines |
|---|---|---|
| `base.css` | Base, Syntax colours, Notices, Shared controls, Layout | 8-371 |
| `search.css` | Search | 372-545 |
| `component-tree.css` | Component tree (virtual tree included) | 546-705 |
| `inspector-header.css` | Component header | 706-849 |
| `sections.css` | Sections (the one-step nesting rules) | 850-924 |
| `property-rows.css` | Property rows | 925-1019 |
| `inspector-internals.css` | Lifecycle hooks, Computed, Dependency injection, Route, Slots, Template | 1020-1404 |
| `evaluate.css` | Evaluate | 1405-1499 |
| `settings-page.css` | Settings | 1500-1709 |
| `tree-view.css` | tree-view | 1710-1725 |
| `property-list.css` | property-list live state, property-watch-and-break | 1726-1816 |
| `reactivity.css` | Reactivity: data flow chains | 1817-1989 |
| `plugin-content.css` | Plugin content | 1990-2052 |

Round 19 assumption: round 19 adds at most a few rules (for example the Aurelia 1 Dialogs table reuses the v2 one). Any section added by round 19 goes into the file of the run it sits in; a new section between two runs goes into the run before it. The table is rebuilt from the section comments at the start of the item and the final table is in the commit body.

Unit tests reading `sidebar-app.css` as text: `tests/filter-field.spec.ts:36`, `tests/sidebar-app.spec.ts:896`, `tests/tokens.spec.ts:85` and `:94` (font sizes; a hard-coded file list). `tests/spacing.spec.ts` already reads every `.css` under `src` recursively.

## Decisions

**D1 Contiguous runs, same order.** Each file is a contiguous run of today's sections, moved verbatim (rules and comments). `sidebar-app.css` keeps its header comment and then lists `@import './styles/<file>.css';` in table order. CSS requires `@import` before any rule, which holds because no rule is left in `sidebar-app.css`. Because Vite inlines `@import`s in place, the cascade order is today's.

**D2 Not the Vite pairing.** No file is named or placed next to a shared component's `.html`: a paired stylesheet of a component used by both surfaces would be emitted with the shared chunk and loaded by neither page. Panel-only components keep their pairing. `src/sidebar/styles/` is the home of shared component styles.

**D3 One reader for tests.** `readSharedStyles()` in `tests/helpers.ts` reads `src/sidebar/sidebar-app.css` and replaces each `@import './styles/x.css';` with that file's text. The three tests use it with the same assertions; `tokens.spec.ts`'s font-size list reads every `.css` under `src` except `tokens.css` (as `spacing.spec.ts` does), so a new stylesheet is checked without editing the list.

**D4 Rule test.** New `tests/styles.spec.ts`: every file in `src/sidebar/styles/` is imported exactly once by `sidebar-app.css`; no `.css` file sits next to the `.html` of a component registered in both `src/sidebar/main.ts` and `src/panel/main.ts`; `sidebar-app.css` has no rule outside its `@import`s.

**D5 Byte check.** Before the move, `bun run build` and keep `sha256sum dist/build/sidebar.css dist/build/panel.css`; after, the same command gives the same hashes. If the bundler's output differs only in whitespace or comments, the Developer shows that with a rule-by-rule comparison (a bun script in the scratchpad, not committed) and records it in the commit body; any rule difference is a defect of the move.

**D6 Docs.** `CLAUDE.md` styling line: "component styles live in `src/sidebar/styles/*.css`, imported in order by `src/sidebar/sidebar-app.css`; panel-only components pair their own `foo.css`"; Key Files `sidebar-app.css` line likewise. `design-constraints.md` "Tokens only" names `tokens.css` (it still says `sidebar-app.css`, stale since the panel landed).

## Risks

- Order: a run split out of order would change ties between equal-specificity rules. D1 forbids it; D5 proves it.
- A later developer adds a paired `inspector-view.css` and its rules silently never load. D4 fails the build's unit tests for that case.
