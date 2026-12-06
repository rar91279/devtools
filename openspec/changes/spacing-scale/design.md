# Design

## Tokens (`tokens.css`, `:root`, same in dark)

| Token | Value | Use |
|---|---|---|
| `--space-1` | 2px | between rows of a list where rows are not fixed height; badge padding |
| `--space-2` | 4px | between controls in a toolbar or bar; vertical body padding |
| `--space-3` | 8px | between groups inside a section; horizontal body padding |
| `--space-4` | 12px | between sections; indent per nesting level (same as the tree indent) |
| `--space-5` | 16px | page margins of notices and empty states; Settings page sections |

## Rules

- Section: header flush; body padding `var(--space-2) 0 var(--space-4)`, so the next section is `--space-4` away (header border stays). The `--space-3` side padding sits on the rows, because property and binding rows need full-width hover backgrounds.
- Group inside a section (for example "Comes from" / "Reacts here" / "Goes to", detail blocks, Settings groups): `--space-3` between groups, group label above or beside its content with `--space-2`.
- Rows: fixed-height lists keep `--row` and get no extra gap; free rows `--space-1`.
- Nested content: `padding-inline-start: var(--space-4)` per level; never deeper than 16 levels (existing rule).
- Bars: `gap: var(--space-2)`; groups of controls in a bar separated by `--space-3`.
- Notices and empty states: `padding: var(--space-5)`.
- Borders (1px), focus rings (2px) and hit-area tweaks are not spacing and keep px.
- Room for icons and buttons drawn inside a text field (filter icon, regex toggle and count, clear button) is a size, not spacing: `--filter-icon-room` 24px, `--filter-tools-room` 56px and `--clear-room` 18px in `tokens.css`. The splitter hover line uses `calc(50% - 1px)` so it stays 2px wide.
- Inline indents set from templates (`depth * 12px` in the property list and container path, waterfall labels) already use the 12px level; the component tree keeps its 14px Elements-like indent. They stay as they are; the check covers CSS files only.

## Check

`tests/spacing.spec.ts` reads every `.css` file under `src/` except `tokens.css` and fails when a `margin*`, `padding*`, `gap`, `row-gap`, `column-gap` or `inset*` value contains a px number other than `0` or `1px`, listing file and line.

## Screenshots

After the pass, run `e2e/docs/screenshots.spec.ts` with `e2e/docs/playwright.config.ts` (light and dark, 360/554/1200 px) and replace the Antora and user guide images; compare the Components inspector, Timeline, Profiler and Settings by eye for hierarchy.
