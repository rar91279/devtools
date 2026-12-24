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
