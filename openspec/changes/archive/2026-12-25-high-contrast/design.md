## Context
Icons are a mask over a `background` (`[data-icon]::before` in `base.css`). Forced colours replace every background with the page colour, so the icon has the colour of what is behind it. Active tabs and pressed chips are told apart by border and background colours, which are replaced as well.

## Verify first
Take one picture per tab with `forcedColors: 'active'` before the change (QA of round 94: Problems and Overview). List every state that is told by colour alone: active tab, pressed chip and text button, active tool button, selected row, startup and waterfall bars, regex switch, dots.

## Decisions
- One block `@media (forced-colors: active)` in `base.css` for the shared parts, not one per tab: icons `forced-color-adjust: none; background: ButtonText`, disabled ones `GrayText`, in links `LinkText`, on a highlighted ground `HighlightText`.
- Active tab, pressed chip and pressed button: border or outline in `Highlight`, as the selected tree row already does.
- Status dots and bars that already have such a rule stay.
- Nothing changes without forced colours.

## Noise review
Nothing new to see outside forced colours.

## As built
- System colours in `background` survive forced colours, so the icons need no `forced-color-adjust`. Nothing stands on a highlighted ground, so there is no `HighlightText` rule.
- One rule marks every `aria-selected="true"`, every pressed button and `.tool-btn.active`. It replaces the rules of the tree, Problems, Messaging, Services and Profiler rows and also covers Timeline, Store, Router, i18n, Validation and the palette, which had none. The waterfall keeps its own, because its row hands the focus ring to the name.
- The focus ring is already `Highlight`, so a pressed or selected thing with the focus gets a double line: a press on Space stays visible.
- Dots, dividers, the split line and progress lines are only a background. They take system colours through their tokens (`--divider`, `--text-faint`, `--accent`, `--danger`, `--ok`), so no component needs a rule.
- Found on the way: `mark` was black on black in a dark contrast theme, and the hatching of waiting bars was dropped, although a rule for it existed (gradients need `forced-color-adjust: none`).
- Checked in headless Chrome on a page with the built `panel.css` and sample markup, light and dark, not in the real panel.
