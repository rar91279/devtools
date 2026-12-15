## Why

A `Date` property is shown as `Date 2026-12-07T10:00:00.000Z` but cannot be changed: the hook marks it `canEdit: false` (`src/hook/debug-values.ts`, the editable type list), the property list has no date editor (`src/sidebar/components/property-list.ts` `EDITABLE_TYPES`, `convertEditedValue`) and writes travel as JSON (`setPropertyById` / `setPropertyPath` through `argumentSource`), which cannot carry a `Date`. Developers who test date-dependent UI (deadlines, "x days ago", calendars) have to go to the Console. The user asked for it on 2026-12-15: "add date picker to round 49" (round 49 inputs item 2).

Roadmap feature id: `date-value-editing` (roadmap "Next: round 49", item 2). Dependencies: none; it extends the round 14 `deep-editing` path writes (R14-5) and the round 48 BigInt read previews.

## What Changes

- The hook describes a `Date` value (also from another realm, also `Invalid Date`) as a row of type `date`, `canEdit: true`, with the same value text as today (`Date <ISO>` or `Invalid Date`).
- A new hook method `setDatePath(componentId, path, time)` takes the new instant as a number of milliseconds, checks that the current value at the path is still a `Date`, builds a NEW `Date` in that value's own realm (an iframe's `Date` for an iframe value, keeping a subclass prototype) and writes it through the existing `setPropertyById` (top level, through the Aurelia observer) or `setPropertyPath` (nested: array `splice`, Map `set`, key assignment). A new object is required because mutating a `Date` in place (`setTime`) notifies no Aurelia binding.
- The property list opens `<input type="datetime-local" step="1">` for an editable `date` row, in the page's local time, with the zone next to the field (for example `(UTC+1)`) and the exact UTC instant as the field's title. Enter saves, Escape cancels, blur saves as for other rows. Pasting an ISO text with a zone (`2026-12-07T10:00:00Z`, `…+01:00`) sets the field to that instant. Unchanged input writes nothing, so milliseconds are never lost by opening and closing the editor.
- A pushed `Date` (the watcher sends ISO text) keeps the row's `date` type and shows `Date <ISO>`.
- The v1 and v2 fixtures' `plain-note` template renders `createdAt`, so the e2e can see the page update.

Scope: component properties and nested values (Bindables, Properties, custom attribute bindables) in the panel and the Elements pane, on Aurelia 1 and Aurelia 2. Not built: Store state and Services state dates, plugin values, computed setter rows (they write through their own `setValue`), Temporal types, strings that look like dates (they stay strings), setting a value to `Invalid Date`, the Sources pane (stays read only).

Aurelia 1: works as on Aurelia 2. The top-level write assigns `viewModel[name]` (or the v2 observer's `setValue`), which Aurelia 1's property observers see.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-live-state`: Date rows are edited with a date and time field and written as a new `Date`; pushed dates keep their row type; the read-only list in "Null and undefined values are editable" no longer names Date.
- `component-inspector`: "Built-in value rows" lets Date rows be edited (RegExp and URL stay read only).

## Impact

- `src/hook/debug-values.ts` (type `date`, `canEdit`), new `setDatePath` in `src/hook/property-path.ts` wired in `src/hook/install.ts`, `src/shared/types.ts` (hook method type if listed there), `src/sidebar/sidebar-debug-host.ts` (`setDatePath`), `src/sidebar/components/property-list.ts|html` (date editor, conversion, push), `src/sidebar/format.ts` (`typeClass` for `date` if needed), `src/sidebar/styles/*.css` (field and zone label with tokens), the two `plain-note` fixture templates, unit tests next to each, one e2e spec, `docs/user-guide.md` and the Antora inspector page with one screenshot of a date row being edited.
- `hook.js` grows by a few hundred bytes (bar 249,800); the pre-hook is untouched (at most 3840 bytes); no new dependency, no permission, `manifest.json` unchanged.
