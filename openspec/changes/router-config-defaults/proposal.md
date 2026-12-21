## Why

Round 83, user decision 2026-12-21: top finding 2.15 of `docs/team/tab-review-2026-12-21.md`. Every route's Config repeats four defaults (`viewport "default"`, `caseSensitive false`, `nav true`, `transitionPlan "replace"`), quoted like live values, so the one setting that differs is hard to see. Noise pass NR2 (`docs/team/backlog.md` "Round 83").

## What Changes

- Config lists only settings that differ from the router's default: Aurelia 2 `viewport` "default", `transitionPlan` "replace", `caseSensitive` false, `nav` true; Aurelia 1 `viewport` "default", `transitionPlan` "no-change", `caseSensitive` false, `nav` false. `id`, `redirectTo` and `fallback` show when present, as today.
- The rest renders as a plain `dl` (name, value, no quotes), like the Resources facts.
- With nothing left, the Config section is not rendered. A Config read error still shows the section with its notice and Retry.

## Capabilities

### Modified Capabilities
- `panel-router-tab`: Config section.

## Impact

`src/panel/tabs/router-tab.ts|html|css`, unit specs, `e2e/tests/router-tab.spec.ts` Config assertions, user guide and Antora Router page. 0 hook bytes (the hook keeps sending all four; the panel filters). Aurelia 1 and 2.
