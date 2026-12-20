## Context

Read on HEAD `0120499b`. Shared rule `src/panel/column-menu.css:36-47`: `column-menu` is absolute at the right of its parent and the parent gets `position: relative` through `:where(*):has(> column-menu)`. Memory (round 73, D2) puts it in `<caption class="memory-caption"><span class="sr-only">Memory counts</span><column-menu …></caption>`; a zero-height caption is as wide as the table, `.memory-caption column-menu { bottom: auto; }` keeps the button in the header row, and the last shown column gets `padding-right: calc(var(--space-5) + var(--space-4))`.

i18n: `i18n-tab.html:42-48` Keys table (`role="presentation"`, no caption, `thead contextmenu.trigger="keysMenu.openAt($event)"`, Key `th` holds `column-menu` and `column-handle`); `:125-134` Missing table (`caption.sr-only` "Missing and fallen-back translation keys", same Key `th` pattern). `i18n-tab.css:106-111` the inline override. Hideable columns: Keys Namespace, each locale, Untranslated in; Missing Namespace, Locale, Kind, Count (hidden by `col-hidden-*` classes on the body).

chrome-devtools-mcp: `performance_analyze_custom_track` read in `docs/tool-reference.md` on `main` (2026-12-20); no chrome-devtools-mcp is run in this round (the lead checks A2 separately).

## Verify first

1. In the panel, that the Memory caption pattern works inside the i18n split pane (`split-pane` start slot, scrolling body): the caption's button stays in the header row when the list scrolls horizontally, as the header does (the Keys `thead` is sticky if it is today; check `i18n-tab.css`).
2. The Keys table is `role="presentation"`; check that a `caption` in it adds nothing to the accessibility tree that a screen reader reads twice (keep the caption text `sr-only` only on the Missing table, give the Keys caption no text, the button keeps its own label "Columns").
3. Which column is last when columns are hidden: the room for the button goes on the last shown header and cells; with several hideable columns, use padding on the table's last shown column through a `:last-child` rule plus one rule per hide class only if the Memory approach needs it, else reserve the room on the header row (`thead tr`) and the body cells' last child alike. Pick the one that keeps header and cells aligned.
4. That `tests/i18n-tab.spec.ts` and `table-columns-devtools` do not find the button through `.i18n-key-cell column-menu` (grep), and update them if they do.

## Decisions

**D1 place.** `column-menu` (same bindings, same `component.ref`) moves to a `caption.i18n-caption` first in each table; `.i18n-tab column-menu` inline rule goes; `.i18n-caption column-menu { bottom: auto; }` as in Memory. The `contextmenu` on `thead` stays.

**D2 guide sentence.** One sentence in each of `docs/user-guide.md` "Agent tools (experimental)" (after the tool list) and Antora `agent-tools`: "With Show Aurelia in the Performance panel on, an agent can also read the Aurelia track: record a trace with `performance_start_trace` and `performance_stop_trace`, then call `performance_analyze_custom_track` with `trackGroup` "Aurelia" and a `trackName` such as "Components"." Link to the Performance panel section.

## Risks

- A sticky header with a caption: if the caption scrolls away while the header stays, the button leaves the header. Verify first 1 decides; fallback is the button as the last child of `thead tr` in an extra empty `th` that is never hidden (`aria-hidden` not used; the `th` has `scope="col"` and the button's label).
