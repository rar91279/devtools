## Context

Today (HEAD after the round 48 archive):

- Read: `setValueOnDebugInfo` in `src/hook/debug-values.ts` gives a `Date` the type `object`, the value `previewValue(value)` (`textOf` in `src/shared/value-preview.ts`: `Date <ISO>` or `Invalid Date`, realm-safe through `builtinKind`), `canExpand: false` and `canEdit: false` (only string, number, boolean, null and undefined are marked).
- Write: the property list (`src/sidebar/components/property-list.ts`) edits rows whose type is in `EDITABLE_TYPES`, converts the text with `convertEditedValue(type, raw)` and calls `debugHost.setPropertyById` (path length 1) or `setPropertyPath`. The host builds the call with `argumentSource`, which sends JSON plus source text for `undefined`, bigint, `-0` and non-finite numbers (component-live-state "Non-finite numbers reach the page"). A `Date` would arrive as an ISO string.
- Push: the watcher sanitizes with `sanitizeForTransport`, which turns a `Date` into its `toJSON()` text (or `Invalid Date`). `pushedType(value, current)` in `src/sidebar/format.ts` keeps the current type for a string push on a non-plain row.
- Surfaces: the inspector's Bindables, Properties and custom attribute lists pass `owner` and `editable`; the Store state, Services state and plugin lists pass `owner: null` with their own writers; the computed setter row passes its own `setValue`; the Sources pane is read only.

Contracts: architecture section 4.1 (hook methods, pull). New `types.ts` addition: the hook method `setDatePath(componentId: string, path: ConsolePathSegment[], time: number): SetPropertyResult` (in the hook interface type if `setPropertyPath` is listed there). No new event, no change to `SetPropertyResult`.

## Goals / Non-Goals

Goals: edit a Date in a component property or nested value with a native date-time field, on Aurelia 1 and 2, in the panel and the Elements pane, so that bindings update; never lose precision by opening the editor; make the time zone visible.

Non-goals: Store state, Services state, plugin values, computed setter rows, Temporal types, date-like strings, writing `Invalid Date`, the Sources pane, a custom calendar widget.

## Decisions

### D1 Row type `date`, value text unchanged

The hook sets `type: 'date'` and `canEdit: true` for every value whose `builtinKind` is `Date` (Invalid Date included), and keeps `value` as today's preview text (`Date <ISO>` / `Invalid Date`). Keeping the text means Copy, filter, the existing e2e reads and the "Built-in values are readable" scenarios stay as they are; the editor reads the instant back from the ISO part. `typeClass('date')` keeps the colour the row has today. Alternative rejected: sending the number of milliseconds as the row value, which would change every reader of the row.

### D2 One new hook method with a number, not a tagged value

`setDatePath(componentId, path, time)`: `time` is a plain number, which `argumentSource` already carries exactly (no JSON change, no magic `{ __date }` tag that a user object could imitate). The hook:

1. refuses a `time` that is not finite or outside ±8.64e15 with `{ error: 'Enter a valid date' }`;
2. reads the current value at the path (top level: `controller.viewModel[name]`; nested: the same walk `setPropertyPath` uses) and refuses anything whose `builtinKind` is not `Date` with `{ error: 'This value is no longer a date' }`;
3. builds the new value (D3) and hands it to `setPropertyById` (path length 1, so the v2 observer `setValue` and the self-write flag apply) or `setPropertyPath` (nested; array `splice`, Map `set`, key assignment, refusals and "no longer there" unchanged).

Why a new object: `Date.prototype.setTime` mutates in place, the property keeps the same reference, and neither Aurelia 1 nor Aurelia 2 observers fire, so templates would not update.

### D3 Realm: the old value decides

The new `Date` is built with the `Date` constructor of the old value's realm: walk the old value's prototype chain to the prototype whose own `constructor` has the name `Date` and whose `getTime` is that realm's intrinsic, construct with it, and when the old value's direct prototype differs (a subclass), `Object.setPrototypeOf(created, oldPrototype)`. So an iframe value stays `instanceof` the iframe's `Date`, and a `class Deadline extends Date` value keeps its class, without calling a subclass constructor whose signature is unknown. Fallback when no such prototype is found (a proxy, a null-prototype oddity): the hook realm's `Date`. The hook runs in the frame the component lives in (merged frame tree, R42), so the fallback is the app's realm in practice.

### D4 Time zone: local field, zone label, UTC title, instant on the wire

- The field shows the panel's local time (`<input type="datetime-local" step="1">`, value `YYYY-MM-DDTHH:mm:ss`). Next to it a label shows the offset of the field's current instant: `(UTC+1)`, `(UTC+5:30)`, `(UTC-3)`, `(UTC)` for zero. It updates while the user changes the field, so a date across a daylight-saving change shows its own offset.
- The field's title is the exact instant: `2026-12-07T10:00:00.000Z (UTC)`, updated with the field.
- The write sends milliseconds since the epoch, so no zone text reaches the page and the page's own zone does not matter. DevTools time-zone emulation (Sensors) changes the page's zone, not the panel's; the label always names the zone the field uses, so the user sees which one.
- Local times that do not exist (spring-forward gap) or exist twice (fall-back overlap) resolve as `new Date(y, m, d, h, min, s)` does (gap moves forward, overlap takes the first); the label and title then show the instant that will be written. Years 0 to 99 are set with `setFullYear` so they are not read as 1900 to 1999.
- Dates outside the field's range (years before 1 or after 9999) and `Invalid Date` open an empty field; Enter on an empty field keeps the value (nothing written, as for null rows), on a valid date an emptied field shows "Couldn't set value: Enter a date and time" and writes nothing.

### D5 Precision: unchanged means untouched

The editor remembers the text it opened with; closing with the same text writes nothing (component-live-state "Unchanged edits write nothing"), so a value with milliseconds survives opening the editor. A changed field cannot show milliseconds, so the new instant keeps the old value's milliseconds (0 for an Invalid Date); a pasted ISO text uses its own milliseconds (0 when it has none).

### D6 Typed text: paste an ISO instant

Chrome's `datetime-local` field accepts digits per segment but not free text. A `paste` on the field with text matching `YYYY-MM-DDTHH:mm[:ss[.fff]]` followed by `Z` or `±HH:MM` sets the field to that instant in local time and remembers the pasted milliseconds; other pasted text shows "Couldn't set value: Enter a date with a time zone, for example 2026-12-07T10:00:00Z" and changes nothing. One pure function in the property list module, `parseDateInput(text, keepMs)`, reads both the field value and the pasted text and returns `{ time }` or `{ error }`; `localDateText(time)` and `zoneLabel(time)` format the field and the label. All three are unit-tested with `process.env.TZ` pinned (`Europe/Berlin`, restored after).

### D7 Where dates are editable

A `date` row is editable only in a list with an `owner` and without its own `setValue`/`setPath` writer, that is the inspector's Bindables, Properties and custom attribute lists in the panel and the Elements pane. Store state, Services state, plugin values and the computed setter row stay read only for dates, with the list's existing read-only title. The Sources pane passes no `editable` and stays read only.

### D8 Pushes keep the row

A push for a `date` row arrives as ISO text (or `Invalid Date`); the property list shows it as `Date <ISO>` (`Invalid Date` unchanged) and keeps the type `date`. A held push while editing follows the existing hold rule.

### D9 Look

The field uses the existing `.property-editor` style; the inherited `color-scheme` from `tokens.css` (light on `:root`, dark on `:root.dark`) makes Chrome's picker follow the DevTools theme. The zone label uses `--text-muted` and `--space-1`. No new colour tokens.

## Risks / Trade-offs

- Chrome's open picker popup consumes Escape and Enter; when the popup is closed, the field's keydown reaches the list. The e2e types into the field without opening the popup; the popup is on the user's manual checklist.
- The field shows the panel's zone, which can differ from an emulated page zone; the label makes this visible, and the instant written is exact.
- `hook.js` grows a little; measured in QA against the 249,800-byte bar.
- Fixture template change: `plain-note` gets a second root node (it is containerless); tests that count its nodes or its text must still pass (grep `plain-note` in `e2e/` and `tests/`), and the docs screenshots that show it change.

## Results

- Commits: 941edeed (hook `date` rows and `setDatePath`, debug host), 604f6caf (property list date editor, pushes, style), 26e7bc9e (fixtures and real-DevTools e2e), then the docs, specs and screenshot commit.
- Unit (targeted): 754 pass, 0 fail across date-editing, property-list, property-path, hook-value-preview, hook-debug-values, sidebar-debug-host, sidebar-app, format and inspector-view specs. New file `tests/date-editing.spec.ts` (14 tests, `TZ` pinned to Europe/Berlin and restored).
- E2E (targeted): `e2e/tests/date-edit-devtools.spec.ts` 3 pass (panel v2 and v1, Elements pane v2); inspector-devtools, aurelia1-hook, overlay, element-value-reveal, panel-highlight, hide-secrets, hook-tree and three plain-note tests of aurelia1-devtools pass with the changed fixture.
- `hook.js` 239,018 bytes (bar 249,800); pre-hook 3,737 bytes, unchanged.
- Deviations: the fixture puts `<time class="plain-note-date">` inside the `.plain-note` span instead of as a second root node, so the containerless highlight boxes and every existing plain-note read stay as they were. Chrome's `datetime-local` drops zero seconds from its value (`2026-12-07T11:00`), so "unchanged" compares the parsed instant with the old one rather than the text. The Elements pane cannot select containerless `plain-note` from the Elements tree (a node inside it shows `app`), so the e2e picks it through the pane's component search. The e2e changes the field with a real ArrowUp key on its first segment (locale independent) and pastes the ISO text with a synthetic `ClipboardEvent`; the open picker popup stays on the manual checklist.
