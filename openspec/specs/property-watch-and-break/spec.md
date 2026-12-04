# property-watch-and-break Specification

## Purpose

Lets users watch a top-level Aurelia 2 view-model property, so each change is logged in the page console, or break on change, so the page debugger pauses right after the write. The action is available from the shared `<property-list>` in both the Aurelia panel and the Elements sidebar.

Verification per requirement:
- **unit** means `bun test`.
- **e2e-bridge** means Playwright through `e2e/helpers/panel-bridge.ts` or `injectHook(page)`.
- **e2e-devtools** means Playwright driving the real DevTools path over CDP (the `e2e/tests/store-devtools.spec.ts` pattern) on a `--mode production` fixture build. It is required wherever the page console, the debugger or DevTools key handling is involved.
- **manual** means a checklist item in `docs/user-guide.md`.

| Requirement | unit | e2e-bridge | e2e-devtools | manual |
|---|---|---|---|---|
| Watch subscription | yes | `subs.count` | | |
| Unobserved and unsupported properties | yes | yes | | |
| Watch log output | yes | | console line | |
| Break on change | yes | | `Debugger.paused` | step out reaches the writer |
| Break code is not ignore-listed | build check | | `Debugger.paused` | |
| Inspector edits never pause | yes | | yes | |
| Cleanup on detach | yes | yes | | |
| Snapshot watch fields | yes | yes | | |
| Watch toggles in the property list | yes | yes | | |
| Badge and section count | yes | hover, focus, 230px | | themes, forced colours |
| Toggle interaction and hook reconciliation | yes | | | |
| Toggle errors and timeout | yes | | | |
| Unavailable toggles | yes | yes | | |
| Detached toggles | yes | yes | | |
| Row keyboard shortcuts | yes | | keys reach the panel | AZERTY/QWERTZ |
| Panel stays usable around a pause | in-flight guard | | resume catch-up | |
| Watch toggle accessibility | yes | | | screen reader, forced colours |

## Requirements

### Requirement: Watch subscription
The hook SHALL expose `setPropertyWatch(instanceId, prop, { log, break })`. For an Aurelia 2 component it subscribes one subscriber to `viewModel.$observers[prop]` when `log` or `break` is true and unsubscribes it when both are false, and it returns the resulting `{ log, break }`. A property SHALL have at most one subscriber from the hook at any time.

#### Scenario: Watch on subscribes once
- **WHEN** `setPropertyWatch('aui-3', 'value', { log: true, break: false })` is called twice for a component whose `$observers.value` exists
- **THEN** each call returns `{ log: true, break: false }` and the observer holds exactly one subscriber from the hook

#### Scenario: Watch off unsubscribes
- **WHEN** a watched property is set to `{ log: false, break: false }`
- **THEN** the call returns `{ log: false, break: false }` and the observer's subscriber record no longer contains the hook's subscriber (on the fixture, `$observers.value.subs.count` is back to its value before the watch)

#### Scenario: Switching modes keeps one subscriber
- **WHEN** a property with `{ log: true, break: false }` is set to `{ log: false, break: true }`
- **THEN** the observer still holds exactly one subscriber from the hook and later changes follow the break behaviour

### Requirement: Unobserved and unsupported properties
The hook SHALL NOT create observers. It SHALL use `$observers` on Aurelia 2 and `__observers__` on Aurelia 1. When the property's observer is missing or has no `subscribe` function, `setPropertyWatch` SHALL return `{ error }` and leave the view-model untouched. For an unknown instance id it SHALL return `{ error }`.

#### Scenario: Property not observed
- **WHEN** `setPropertyWatch` is called for a plain field that no binding reads
- **THEN** it returns `{ error: '<prop> is not observed yet' }` and `Object.getOwnPropertyDescriptor(vm, prop)` is unchanged (still a data property)

#### Scenario: Detached or unknown instance
- **WHEN** the instance id no longer resolves to an active controller
- **THEN** the call returns `{ error: 'Component is detached' }`

### Requirement: Watch log output
While `log` is on, each change notified by the observer SHALL produce exactly one `console.log` call in the page through the shared page-console helper (`console-references`), so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the `[Aurelia DevTools]` prefix style, `''`, old value, `'→'` and new value, where `<name>` is the component's definition name. The Console shows `[Aurelia DevTools] <name>.<prop>: <old> → <new>`. Values SHALL be passed as they are, not stringified.

#### Scenario: One message per change
- **WHEN** Watch is on for `value` of the Main Counter (value 0) and the user clicks its `+` button once
- **THEN** the page console receives exactly one `log` call whose arguments are `'%c[Aurelia DevTools]%c counter.value:'`, `'color:#c8017f;font-weight:600'`, `''`, `0`, `'→'`, `1`, shown as `[Aurelia DevTools] counter.value: 0 → 1`

#### Scenario: Objects stay expandable
- **WHEN** a watched property changes from one object to another
- **THEN** the old and new value arguments are the object references themselves

#### Scenario: Watch off stops logging
- **WHEN** Watch is turned off and the property changes again
- **THEN** no further `[Aurelia DevTools] counter.value:` message is logged

### Requirement: Break on change
While `break` is on, a change notified by the observer SHALL log one line through the same helper, so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the prefix style, `''`, old value, `'→'`, new value and `'(paused by Aurelia DevTools, step out (Shift+F11) to see the write)'`, and then run a `debugger` statement inside the subscriber. When `log` is also on, only this one line SHALL be logged for the change.

#### Scenario: Page pauses on write
- **WHEN** Break is on for `counter.value`, `Debugger.enable` is active on the page target and the user clicks `+`
- **THEN** CDP reports `Debugger.paused` and the console has one `log` call whose arguments are `'%c[Aurelia DevTools]%c counter.value:'`, the prefix style, `''`, `0`, `'→'`, `1` and the step-out hint

#### Scenario: Both toggles log once
- **WHEN** Watch and Break are both on and the property changes once
- **THEN** exactly one `[Aurelia DevTools] counter.value:` line is logged before the pause

#### Scenario: Step out reaches the writer (manual)
- **WHEN** the page is paused by Break and the user presses Shift+F11 in Sources
- **THEN** the paused frame is the fixture code that assigned `value`

### Requirement: Break code is not ignore-listed
The code that runs `debugger` SHALL ship in the built hook without being removed by minification, and SHALL NOT be covered by an `x_google_ignoreList` source map, so Chrome does not skip the pause.

#### Scenario: Production hook keeps the statement
- **WHEN** `bun run build` has produced `dist/build/hook.js`
- **THEN** the file contains a `debugger` statement and no `sourceMappingURL`

### Requirement: Inspector edits never pause
A change caused by the hook's own `setPropertyById` SHALL be logged like any watched change but SHALL NOT run `debugger`, so the DevTools `inspectedWindow.eval` call that made the edit returns.

#### Scenario: Edit with Break on
- **WHEN** Break is on for `value` and the user edits `value` to 5 in the inspector
- **THEN** one `[Aurelia DevTools] counter.value:` line with old value and `5` is logged, no `Debugger.paused` event occurs, and the inspector shows 5

### Requirement: Cleanup on detach
When a watched component detaches, the hook SHALL remove its watch subscriptions. It does so on the `tree-changed` diff that lists the component's id as removed. The subscriber itself also unsubscribes, without logging or pausing, once the controller is no longer active.

#### Scenario: Detached component stops logging
- **WHEN** a watched component is removed by an `if.bind` turning false and code later writes the property on the old view-model
- **THEN** nothing is logged, the page does not pause, and the observer holds no subscriber from the hook

#### Scenario: Removed id clears state
- **WHEN** `tree-changed` lists a watched component's id under `removed`
- **THEN** a later `setPropertyWatch` for that id returns `{ error: 'Component is detached' }`

### Requirement: Snapshot watch fields
Component info from the hook SHALL carry `watchable: boolean`, `watchReason?: string` and `watch: { log; break } | null` on each depth-0 entry of a custom element's `bindables` and `properties` and of each custom attribute's `bindables`. `watchable` is true only for Aurelia 2 when `$observers[prop]` is subscribable. Nested properties carry none of these fields.

#### Scenario: Observed and unobserved rows
- **WHEN** the inspector reads `counter`, where `value` is bound in its template and `note` is a plain field that no binding reads (added to the fixture by this change)
- **THEN** `value` has `watchable: true, watch: null`, and `note` has `watchable: false` and `watchReason` "note is not observed yet. Watch works once a binding reads it or it is @observable."

#### Scenario: Aurelia 1 rows
- **WHEN** the inspected component belongs to an Aurelia 1 app and `value` has an entry in `__observers__`
- **THEN** `value` has `watchable: true`, and a row without an observer has `watchable: false` with the not-observed reason

#### Scenario: State survives reselection
- **WHEN** Watch is on for `value`, the user selects another component and then reselects `counter`
- **THEN** the snapshot for `value` has `watch: { log: true, break: false }`

### Requirement: Watch toggles in the property list
`<property-list>` SHALL have a `watchable` bindable (default `false`). When it is true, each depth-0 row with `watchable` defined SHALL show a Watch and a Break `.row-action` toggle, in that order, before Copy. The inspector SHALL set `watchable` on Bindables, Properties and custom-attribute bindables in both surfaces. No other rows get toggles.

#### Scenario: Toggles only on eligible rows
- **WHEN** the inspector shows `counter` with an expanded object property
- **THEN** each depth-0 Bindables and Properties row has exactly one "Watch <prop>" and one "Break when <prop> changes" `<button type="button" aria-pressed>`, and nested rows and Context rows have none

#### Scenario: Titles name the key
- **WHEN** the Watch toggle of `value` is off
- **THEN** its `title` is "Log changes of value to the page console (W)" and the Break toggle's is "Pause the debugger when value changes (B)"

#### Scenario: Sidebar renders the same toggles
- **WHEN** the Elements sidebar inspects `counter`
- **THEN** the same two buttons appear on the `value` row

### Requirement: Badge and section count
An active toggle SHALL stay visible without hover, filled and coloured `--accent`. Inactive toggles SHALL be visible only on row hover or focus. A section with at least one row that has Watch or Break on SHALL show "N watched" in its header, shortened to "N watch" with the full text in `title` below a 240px container width.

#### Scenario: Active toggle pinned
- **WHEN** Watch is on for `value` and the pointer is outside the row
- **THEN** the Watch button of `value` is visible with `aria-pressed="true"` and the Bindables header reads "1 watched"

#### Scenario: Count hidden when nothing is active
- **WHEN** all toggles in a section are off
- **THEN** the header shows no watched count

#### Scenario: Very narrow container
- **WHEN** the inspector container is 230px wide with one active watch
- **THEN** the header reads "1 watch" with `title` "1 watched" and the page has no horizontal scroll

### Requirement: Toggle interaction and hook reconciliation
Clicking a toggle SHALL switch its pressed state at once, mark it `aria-busy="true"`, call `setPropertyWatch` through the debug host with the full `{ log, break }` pair, and then take the hook's returned state as final. On success the shell's polite live region SHALL announce the change.

#### Scenario: Optimistic then confirmed
- **WHEN** the user clicks Watch on `value` and the host resolves `{ log: true, break: false }`
- **THEN** the button is pressed and busy immediately, then pressed and not busy, and the live region reads "Watching counter.value. Changes are logged in the page console."

#### Scenario: Other announcements
- **WHEN** Break is turned on, Watch is turned off, and Break is turned off, each confirmed by the host
- **THEN** the live region reads "Break on change set for counter.value.", "Stopped watching counter.value." and "Break on change removed from counter.value." in turn

### Requirement: Toggle errors and timeout
When the hook returns `{ error }` or does not answer within 2 s, the toggle SHALL revert, and the row's `.property-error` line (`role="alert"`) SHALL show "Could not watch <prop>: <reason>" with a Retry button that repeats the same request. The line clears on the next successful toggle or on selection change.

#### Scenario: Error reverts with Retry
- **WHEN** the host resolves `{ error: 'value is not observed yet' }`
- **THEN** the button is not pressed, the row shows the alert "Could not watch value: value is not observed yet" with Retry, and pressing Retry calls `setPropertyWatch` again with the same pair

#### Scenario: Timeout reverts
- **WHEN** the host does not answer within 2 s
- **THEN** the toggle reverts and the row shows the error line

### Requirement: Unavailable toggles
A row with `watchable: false` SHALL render both toggles with `aria-disabled="true"` (not the `disabled` attribute), at 40% opacity, with `watchReason` as their `title`. Clicks and keys on them SHALL do nothing.

#### Scenario: Unobserved property
- **WHEN** the inspector shows `note` with `watchable: false`
- **THEN** its Watch button has `aria-disabled="true"` and a `title` starting with "note is not observed yet", and clicking it calls no host method

### Requirement: Detached toggles
When the inspected component becomes stale (detached), all toggles SHALL show off and unavailable with the title "Component was detached", and the watched counts SHALL disappear. The live region SHALL announce "Stopped N watches on <name>: component was detached." once when N > 0.

#### Scenario: Component detaches while watched
- **WHEN** a component with two active watches is removed from the page
- **THEN** the inspector shows the detached header, both toggles are off with `aria-disabled="true"` and the title "Component was detached", and the live region reads "Stopped 2 watches on <name>: component was detached."

### Requirement: Row keyboard shortcuts
On a focused eligible property row, `W` and `B` with no Ctrl, Alt, Meta or Shift SHALL toggle Watch and Break, matched on `event.key` lower-cased. The keys SHALL do nothing while the row editor is open or on unavailable rows. The row carries `aria-keyshortcuts="W B"`. The toggles keep `tabindex="-1"`, and clicking one focuses its row.

#### Scenario: Keyboard path
- **WHEN** the user selects the Main Counter in the tree, moves focus into Bindables, arrows to `value` and presses `W`
- **THEN** Watch on `value` has `aria-pressed="true"`, one click on `+` logs one `[Aurelia DevTools] counter.value:` line, and pressing `W` again sets `aria-pressed="false"`

#### Scenario: Keys reach the panel inside real DevTools
- **WHEN** the same path runs in the real DevTools window
- **THEN** the toggle changes and no DevTools shortcut action fires

#### Scenario: Editor swallows the key
- **WHEN** the value editor of `label` is open and the user types `w`
- **THEN** the editor text contains `w` and no host call is made

#### Scenario: Modifier ignored
- **WHEN** the user presses Ctrl+B or Alt+W on a focused row
- **THEN** no toggle changes

### Requirement: Panel stays usable around a pause
While the inspected page is paused by Break, the UI SHALL keep its content and show no error or spinner. It SHALL have at most one outstanding hook call per refresh kind, and it SHALL answer again within 3 s after the page resumes.

#### Scenario: Resume after pause
- **WHEN** the page is paused by Break for 3 s and then resumed
- **THEN** the panel inspector shows the new `value` within 3 s of the resume and shows no error notice

#### Scenario: No call pile-up
- **WHEN** a refresh call is still pending and the periodic refresh fires again
- **THEN** no second call of the same kind is issued

### Requirement: Watch toggle accessibility
Toggle icons SHALL be `aria-hidden="true"` inline SVGs in `currentColor`, outline when off and filled when on. Each eligible row SHALL have `aria-describedby` text naming its active state, and a focused row SHALL show its toggles. In `forced-colors: active`, the active fill uses `ButtonText` and inactive outlines use `GrayText`.

#### Scenario: Row description reflects state
- **WHEN** Watch and Break are both on for `value`
- **THEN** the `value` row's description text is "watched, breaks on change"

#### Scenario: Focus reveals toggles
- **WHEN** a row without active toggles receives keyboard focus
- **THEN** its Watch and Break toggles are visible (opacity 1)
