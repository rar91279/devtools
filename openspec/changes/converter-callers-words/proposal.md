## Why

Review round 86, U7-U10 and U12. These are word fixes in the round 85 converter callers and in Router History:
- **U7**: caller rows read "· value | upper → textContent · from view ×3". Rule 1.2 (round 81) removed "×N" everywhere else, and Reactivity and Template write `fromView`.
- **U8**: Resources says "Calls while recording", and its count is the number of callers. The Sources pane says "Called by".
- **U9**: a caller row without a component starts with "· ".
- **U10**: nothing tells the user that recording the Timeline fills in the callers.
- **U12**: Router History Details say "page load", while the Timeline says "Page loaded at".

## What Changes

- The Resources section is renamed "Called by" (its count is the number of callers). The header title reads "Bindings that called <name> while the Timeline recorded."; the Aurelia 1 sentence stays.
- Rows read "<component> · <expression> → <target> · fromView · 3 calls" ("1 call" for one). The separator after the component shows only when the component link shows.
- For value converters only, the existing "Used in" header title adds "Record the Timeline to see which bindings call it."
- Router History Details read "Page loaded" (and "Page loaded · redirected from …"). The kind word stays.
- `docs/antora/modules/ROOT/pages/timeline.adoc` still says `page load /users/1`. It is the user's work in progress, so agents leave it alone; the round's checklist names it for the user.

## Capabilities

### Modified Capabilities
- `resources-tab`: Calls while recording (shown as "Called by"), and the Calls header title.
- `panel-router-tab`: Navigation history Details word.

## Impact

Code:
- `src/panel/tabs/resources-tab.ts:183` and `.html:83-93`
- `src/panel/tabs/router-tab.ts:806`

Plus unit specs, the e2e text in resources-devtools:169/177, the router e2e with "page load" Details (grep the shape), the guide, and Antora `resources.adoc` and `router.adoc` (not `timeline.adoc`). 0 hook bytes. Build after `round-85-followups` R1 (D1), so the Aurelia 2 row has its component. QA: `resources.png` if it shows a converter, `router-history.png`, and the four timeline shots taken before cb8a4c28 (`timeline.png`, `timeline-columns.png`, `timeline-errors.png`, `timeline-warnings.png`).
