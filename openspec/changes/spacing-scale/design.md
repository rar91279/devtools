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

- Section: header flush; body padding `var(--space-2) var(--space-3)`; next section `--space-4` away (header border stays).
- Group inside a section (for example "Comes from" / "Reacts here" / "Goes to", detail blocks, Settings groups): `--space-3` between groups, group label above or beside its content with `--space-2`.
- Rows: fixed-height lists keep `--row` and get no extra gap; free rows `--space-1`.
- Nested content: `padding-inline-start: var(--space-4)` per level; never deeper than 16 levels (existing rule).
- Bars: `gap: var(--space-2)`; groups of controls in a bar separated by `--space-3`.
- Notices and empty states: `padding: var(--space-5)`.
- Borders (1px), focus rings (2px) and hit-area tweaks are not spacing and keep px.

## Check

`tests/spacing.spec.ts` reads every `.css` file under `src/` except `tokens.css` and fails when a `margin*`, `padding*`, `gap`, `row-gap`, `column-gap` or `inset*` value contains a px number other than `0` or `1px`, listing file and line.

## Screenshots

After the pass, run `e2e/docs/screenshots.spec.ts` with `e2e/docs/playwright.config.ts` (light and dark, 360/554/1200 px) and replace the Antora and user guide images; compare the Components inspector, Timeline, Profiler and Settings by eye for hierarchy.
