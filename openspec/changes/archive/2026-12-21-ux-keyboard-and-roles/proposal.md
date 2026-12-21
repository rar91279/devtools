## Why

Round 81, consistency rules 1.7 (list and detail keyboard), 1.8 (list roles and expandable rows), 1.9 (toggle chips only for multi-select) and 1.10 (detail header) from `docs/team/tab-review-2026-12-21.md`, authorized by the user 2026-12-21, plus the noise-pass result N3 (`docs/team/backlog.md` "Round 81").

## What Changes

- 1.7 Resources: Enter in the list moves focus into the detail, Esc in the detail moves it back to the selected row, as in Services (3.22).
- 1.8 Router History: `role="listbox"` with `role="option"` rows and `aria-selected` (3.48). Inspector binding and controller rows: the clickable expandable row is a `<button aria-expanded>`, as `.flow-head` is (3.8 first half).
- 1.9 Memory creation kind chips (`creation-flame.html`): one segmented group (single choice), like Waterfall/Ranked (3.44). Profiler "Group by component": a pressed/unpressed toolbar toggle while Ranked is shown, and the row that held the checkbox goes away (3.40); the setting is still remembered.
- 1.10 Profiler detail: title, then muted "time · type", then one action row, as in the Timeline; the "Selected row" heading goes and the region keeps `aria-label="Selected row"` for screen readers and e2e (3.35). N3: the line "started N requests" is left out when a "waits for" line already names the request.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `devtools-panel`: list keyboard, roles, single-choice groups and detail header rules.
- `resources-tab`, `panel-router-tab`, `component-inspector`, `memory-tab`, `profiler-tab-ui`: the requirements named in task 2.1 change to match.

## Impact

Panel only: `resources-tab.*`, `router-tab.*`, `inspector-view.html` (binding and controller rows), `creation-flame.*`, `profiler-tab.*`; unit specs; e2e selectors (`getByRole('option')` for History, `getByRole('button', { name: 'Group by component' })`); guide and Antora lines. 0 hook bytes. Aurelia 1 and 2 alike.
