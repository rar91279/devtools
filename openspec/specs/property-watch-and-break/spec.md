# property-watch-and-break Specification

## Purpose

Lets users watch an Aurelia 1 or 2 view-model property, a nested property of one, an observed getter or a value of a created service, also a field that Aurelia does not observe yet, so each change is logged in the page console, or break on change, so the page debugger pauses right after the write. The action is available from the shared `<property-list>` in both the Aurelia panel and the Elements sidebar.

Verification per requirement:
- **unit** means `bun test`.
- **e2e-bridge** means Playwright through `e2e/helpers/panel-bridge.ts` or `injectHook(page)`.
- **e2e-devtools** means Playwright driving the real DevTools path over CDP (the `e2e/tests/store-devtools.spec.ts` pattern) on a `--mode production` fixture build. It is required wherever the page console, the debugger or DevTools key handling is involved.
- **manual** means a checklist item in `docs/team/release-checks.md`.

| Requirement | unit | e2e-bridge | e2e-devtools | manual |
|---|---|---|---|---|
| Watch subscription | yes | `subs.count` | | |
| Unobserved and unsupported properties, A watched field stays not observed, A reload creates no observer | yes | yes | yes | a field in your own app |
| Watch log output | yes | | console line | |
| Log names the line that wrote | yes | | console line, link | |
| Log names the writer behind a binding | yes | | console line, link | |
| Break on change | yes | | `Debugger.paused` | step out reaches the writer |
| Break code is not ignore-listed | build check | | `Debugger.paused` | |
| Inspector edits never pause | yes | | yes | |
| Cleanup on detach | yes | yes | | |
| Snapshot watch fields | yes | yes | | |
| Row actions menu | yes | yes | menu items | |
| Row menu eligibility and closing | yes | yes | | |
| Watch state in words | yes | hover, focus, 230px | | themes |
| Watch interaction and hook reconciliation | yes | | | |
| Watch errors and timeout | yes | | | |
| Unavailable watch | yes | yes | | |
| Detached watch | yes | yes | | |
| Row keyboard shortcuts | yes | | keys reach the panel | AZERTY/QWERTZ |
| Watches after a reload | yes | | yes | reopen DevTools |
| Watch a value of a service, One value has one watch | yes | | yes | pause in your own app |
| Panel stays usable around a pause | in-flight guard | | resume catch-up | |

## Requirements

### Requirement: Watch subscription
The hook SHALL expose `setPropertyWatch(instanceId, prop, { log, break })`. For an Aurelia 2 component it subscribes one subscriber to the observer of the property when `log` or `break` is true and unsubscribes it when both are false, and it returns the resulting `{ log, break }`. A property SHALL have at most one subscriber from the hook at any time.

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
The hook SHALL create an observer only for a `setPropertyWatch` call with `create`, which a click or a key sends, for an own data field that Aurelia does not observe, with the app's ObserverLocator, never by reading or selecting. Without `create`, or where none is possible (frozen object, unobserved getter), `setPropertyWatch` SHALL return `{ error }` and leave the object untouched. For an unknown instance id it SHALL return `{ error }`.

#### Scenario: Property not observed
- **WHEN** a component with a plain field that no binding reads is selected, read and shown, and then Log changes is switched on for the field
- **THEN** the field is still a data property before, and after the switch its next change is logged

#### Scenario: Detached or unknown instance
- **WHEN** the instance id no longer resolves to an active controller
- **THEN** the call returns `{ error: 'This component is no longer on the page.' }`

#### Scenario: Frozen object [unit]
- **WHEN** the holder of the field is frozen
- **THEN** the call returns `{ error }`, and the object is unchanged

#### Scenario: Field in Chrome [e2e]
- **WHEN** Log changes is switched on for `internalNote` of `order-form` on both fixtures and code changes it
- **THEN** the console has the line

### Requirement: Watch log output
While `log` is on, each change notified by the observer SHALL produce exactly one `console.log` call in the page through the shared page-console helper (`console-references`), so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the `[Aurelia DevTools]` prefix style, `''`, old value, `'→'`, new value and the known place of the write, where `<name>` is the definition name. Values SHALL NOT be stringified.

#### Scenario: One message per change
- **WHEN** Watch is on for `value` of the Main Counter (value 0) and the user clicks its `+` button once
- **THEN** the page console receives exactly one `log` call whose arguments start with `'%c[Aurelia DevTools]%c counter.value:'`, `'color:#c8017f;font-weight:600'`, `''`, `0`, `'→'`, `1` and the place of the write, shown as `[Aurelia DevTools] counter.value: 0 → 1`

#### Scenario: Objects stay expandable
- **WHEN** a watched property changes from one object to another
- **THEN** the old and new value arguments are the object references themselves

#### Scenario: Watch off stops logging
- **WHEN** Watch is turned off and the property changes again
- **THEN** no further `[Aurelia DevTools] counter.value:` message is logged

### Requirement: Log names the line that wrote
When the app code that set a watched property is on the stack, the Console line SHALL end with that frame below the values, "at <function> (<file>:<line>:<column>)", in the line of a pause before its hint. The writer is the first app frame behind the property's setter, only when that setter raised the change itself. When it is not known (Aurelia 1, a getter, a write inside `batch`, an edit in the inspector), the line SHALL have no place.

#### Scenario: Write from app code [e2e]
- **WHEN** Log changes is on for `value` and `Counter.increment` sets it from 0 to 1, on the built fixture and on a Vite dev server
- **THEN** the Console shows "counter.value: 0 → 1", below it "at Counter.increment (counter.ts:<line>:<column>)", and the link opens the line `this.value++;` of `counter.ts`

#### Scenario: Getter [unit]
- **WHEN** a watched getter reports a change after its sources changed
- **THEN** the line has no place

#### Scenario: Aurelia 1 [e2e]
- **WHEN** a watched property changes on Aurelia 1
- **THEN** the line has no place

### Requirement: Log names the writer behind a binding
When a binding wrote a watched property on Aurelia 2 and the app code that changed the source of the binding is on the stack, the Console line SHALL read "<component>.<property>: <old> → <new> through a binding" and end with the frame of that code as in "Log names the line that wrote". This holds over several bindings in a row and in the line of a pause. When no such line is found, or it is not certain, the line SHALL have neither the words nor a place.

#### Scenario: Parent writes the source [e2e]
- **WHEN** `counter.value` is bound to `app.counter`, Log changes is on for `value`, and `App.increment` changes `counter`
- **THEN** the Console shows "counter.value: 3 → 4 through a binding" and below it "at App.increment (app.ts:<line>:<column>)"

#### Scenario: Same name in parent and child [unit]
- **WHEN** `value.bind="value"` and a method of the parent sets its `value`
- **THEN** the line names that method of the parent

#### Scenario: No app line [unit]
- **WHEN** the stack holds only framework frames behind the setter of the source
- **THEN** the line reads "<component>.<property>: <old> → <new>" and nothing more

### Requirement: A writer behind a binding is certain
The writer behind a binding SHALL be named only when nothing but the calls of bindings stands between the change and the setter of the source. In a bundle that holds Aurelia and the app in one file, a plain function behind that setter SHALL not be named, because it can be Aurelia's own.

#### Scenario: Callback in between [unit]
- **WHEN** a callback changes a list whose length is bound, and only a setter further out is on the stack
- **THEN** the line has neither the words nor a place

#### Scenario: A template sets the source in a bundle [unit]
- **WHEN** Aurelia and the app share one file and a field with `value.bind` sets the source
- **THEN** the line has neither the words nor a place

### Requirement: Place of the write opens the original
The place of a write SHALL be passed to the Console as an `Error` with a blank name and only that frame as its stack, because DevTools takes the frames of an error, and not a URL in a text, through source maps.

#### Scenario: Link in the Console [e2e]
- **WHEN** the user clicks the place of a logged change, on the built fixture or on a Vite dev server
- **THEN** Sources shows the line of the original file that wrote the value

### Requirement: Who is named in a bundle
In a bundle that holds Aurelia and the app in one file, the place SHALL never be Aurelia's observer code. A value that a template sets can name Aurelia's own function there in the Console, because the page cannot tell the two apart.

#### Scenario: Minified bundle [unit]
- **WHEN** the stack is `notify`, `setValue`, `set [as value]`, `increment`, all in one file
- **THEN** the place is `increment`

### Requirement: Break on change
While `break` is on, a change notified by the observer SHALL log one line through the same helper, so its arguments are `'%c[Aurelia DevTools]%c <name>.<prop>:'`, the prefix style, `''`, old value, `'→'`, new value, the known place of the write (see "Log names the line that wrote") and `'(paused by Aurelia DevTools, step out (Shift+F11) to see the write)'`, and then run a `debugger` statement inside the subscriber. When `log` is also on, only this one line SHALL be logged for the change.

#### Scenario: Page pauses on write
- **WHEN** Break is on for `counter.value`, `Debugger.enable` is active on the page target and the user clicks `+`
- **THEN** CDP reports `Debugger.paused` and the console has one `log` call whose arguments are `'%c[Aurelia DevTools]%c counter.value:'`, the prefix style, `''`, `0`, `'→'`, `1`, the place of the write and the step-out hint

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
A change that an edit in the panel causes (a property, a nested value or a value of a service) SHALL be logged like any watched change but SHALL NOT run `debugger`, so the DevTools `inspectedWindow.eval` call that made the edit returns.

#### Scenario: Edit with Break on
- **WHEN** Break is on for `value` and the user edits `value` to 5 in the inspector
- **THEN** one `[Aurelia DevTools] counter.value:` line with old value and `5` is logged, no `Debugger.paused` event occurs, and the inspector shows 5

#### Scenario: Nested and service value [unit]
- **WHEN** Break is on for `selectedUser.name` or for `SessionStore.user` and the user edits it in the panel
- **THEN** one line is logged and the page does not pause

### Requirement: Cleanup on detach
When a watched component detaches, the hook SHALL remove its watch subscriptions. It does so on the `tree-changed` diff that lists the component's id as removed. The subscriber itself also unsubscribes, without logging or pausing, once the controller is no longer active.

#### Scenario: Detached component stops logging
- **WHEN** a watched component is removed by an `if.bind` turning false and code later writes the property on the old view-model
- **THEN** nothing is logged, the page does not pause, and the observer holds no subscriber from the hook

#### Scenario: Removed id clears state
- **WHEN** `tree-changed` lists a watched component's id under `removed`
- **THEN** a later `setPropertyWatch` for that id returns `{ error: 'This component is no longer on the page.' }`

### Requirement: Snapshot watch fields
Component info from the hook SHALL carry `watchable: boolean`, `watchReason?: string` and `watch: { log; break } | null` on each entry of `bindables` and `properties`, of the bindables of custom attributes, on nested rows and on Computed rows. `watchable` is true when the property has a subscribable observer or one can be created for it; otherwise `watchReason` is `getter`, `frozen` (it cannot be written) or `fixed`, which the panel puts into words.

#### Scenario: Observed and unobserved rows
- **WHEN** the inspector reads `counter`, where `value` is bound in its template and `note` is a plain field that no binding reads (added to the fixture by this change)
- **THEN** `value` has `watchable: true, watch: null`, and `note` has `watchable: true, watch: null` and is still a data property

#### Scenario: Aurelia 1 rows
- **WHEN** the inspected component belongs to an Aurelia 1 app and `value` has an entry in `__observers__`
- **THEN** `value` has `watchable: true`, and an unobserved getter has `watchable: false` and `watchReason: 'getter'`

#### Scenario: State survives reselection
- **WHEN** Watch is on for `value`, the user selects another component and then reselects `counter`
- **THEN** the snapshot for `value` has `watch: { log: true, break: false }`

#### Scenario: Nested row with an observer [unit]
- **WHEN** `selectedUser` of `toggled-panel` is expanded and its `name` is bound in the template
- **THEN** the `name` row has `watchable: true`, and a key of a frozen object has `watchable: false` and `watchReason: 'frozen'`, one of a sealed object `'fixed'`

### Requirement: Row actions menu
`<property-list>` rows SHALL show at most two buttons: Copy and "More actions" (`⋯`, `aria-label` "More actions for <key>", `aria-haspopup="menu"`), visible on hover and always on the focused row, at the right end. The menu SHALL list, when they apply to the row, "Log to console", "Edit value", "Log changes to console" and "Pause when it changes"; the last two are `menuitemcheckbox` items that set the existing Watch and Break state. Items that cannot apply SHALL not be rendered.

#### Scenario: Eligible row menu
- **WHEN** the user opens "More actions for value" on Main Counter's Bindables
- **THEN** the menu lists "Log to console", "Edit value", "Log changes to console" and "Pause when it changes", and no eye or tag icon exists in the row

#### Scenario: Pause from the menu
- **WHEN** the user activates "Pause when it changes" for `value`
- **THEN** the host receives the Break request for `value` and the item is checked

#### Scenario: Sidebar renders the same menu
- **WHEN** the Elements sidebar inspects `counter`
- **THEN** the `value` row has the same two buttons and menu

### Requirement: Row menu eligibility and closing
The watch items apply when `<property-list>`'s `watchable` bindable (default `false`) is set, the path of the row holds only names, its `watchable` is `true` and its component or service exists. Bindables, Properties and custom-attribute bindables of the inspector and State in Services SHALL set it. The menu closes on Escape (focus returns to "More actions"), on Tab, when focus leaves it, and after an item runs; arrow keys, Home and End move between items (see "Row actions menu by keyboard").

#### Scenario: Escape closes the menu
- **WHEN** the row menu of `value` is open and the user presses Escape
- **THEN** the menu closes and focus returns to the `value` row

### Requirement: Watch state in words
A row with Watch or Break on SHALL show the badge "logs changes", "pauses on change" or both, also its `aria-describedby` text. While the line of the last change is known, the link "set from <file>:<line>" SHALL replace "logs changes", or follow "pauses on change" alone, with the title "<old> → <new>, <writer>. Also in the Console.", masked by Hide values. A section with such rows SHALL show "N watched" in its header, ellipsized with the full text in `title` below a 240px container width.

#### Scenario: Active row
- **WHEN** Watch is on for `value`
- **THEN** the row shows "logs changes" and the Bindables header reads "1 watched"

#### Scenario: Count hidden when nothing is active
- **WHEN** Watch and Break are off on every row of a section
- **THEN** the header shows no watched count and no row has a badge

#### Scenario: Very narrow container
- **WHEN** the inspector container is 230px wide with one active watch
- **THEN** the header text is "1 watched" (ellipsized when it does not fit) with `title` "1 watched" and the page has no horizontal scroll

#### Scenario: First change [unit]
- **WHEN** Log changes is on for `count` and `Basket.settle` in `voucher.ts:16` sets it from 3 to 1
- **THEN** the row reads "set from voucher.ts:16" with the title "3 → 1, Basket.settle. Also in the Console.", and a click opens that line

#### Scenario: Pause and the last writer [unit]
- **WHEN** the same change comes with Pause on too, and with Pause on alone
- **THEN** the row reads "set from voucher.ts:16, pauses on change" and "pauses on change, set from voucher.ts:16"

#### Scenario: Through a binding [unit]
- **WHEN** the value came through a binding from `App.increment`
- **THEN** the title is "0 → 1, App.increment, through a binding. Also in the Console."

#### Scenario: Hidden value [unit]
- **WHEN** Hide values matches the name of the property or of a parent on its path
- **THEN** the title begins with "[hidden] → [hidden]"

#### Scenario: No line known [unit]
- **WHEN** the page runs Aurelia 1, or the last change is an edit in the panel
- **THEN** the row reads "logs changes"

### Requirement: Watch interaction and hook reconciliation
Choosing "Log changes to console" or "Pause when it changes" (or pressing W or B) SHALL switch the state and the badge at once, call `setPropertyWatch` through the debug host with the full `{ log, break }` pair, and then take the hook's returned state as final. On success the shell's polite live region SHALL announce the change.

#### Scenario: Optimistic then confirmed
- **WHEN** the user chooses "Log changes to console" for `value` and the host resolves `{ log: true, break: false }`
- **THEN** the row shows "logs changes" immediately and keeps it, and the live region reads "Watching counter.value. Changes are logged in the page console."

#### Scenario: Other announcements
- **WHEN** Break is turned on, Watch is turned off, and Break is turned off, each confirmed by the host
- **THEN** the live region reads "Pause when it changes set for counter.value.", "Stopped watching counter.value." and "Pause when it changes removed from counter.value." in turn

### Requirement: Watch errors and timeout
When the hook returns `{ error }` or does not answer within 2 s, the state SHALL revert, and the row's `.property-error` line (`role="alert"`) SHALL show "Could not watch <prop>: <reason>" with a Retry button that repeats the same request. The line clears on the next successful change or on selection change.

#### Scenario: Error reverts with Retry
- **WHEN** the host resolves `{ error: 'value is not observed yet' }`
- **THEN** the row shows no badge, the alert "Could not watch value: value is not observed yet" with Retry, and pressing Retry calls `setPropertyWatch` again with the same pair

#### Scenario: Timeout reverts
- **WHEN** the host does not answer within 2 s
- **THEN** the badge goes and the row shows the error line

### Requirement: Unavailable watch
A row with `watchable: false` SHALL not offer "Log changes to console" or "Pause when it changes" in its menu, and W and B on it SHALL do nothing. The `title` of its name SHALL say why, unless the name already says how Aurelia observes the property.

#### Scenario: Unobserved property
- **WHEN** the inspector shows a getter that is not observed, with `watchable: false`
- **THEN** its menu has no watch items, and pressing W on the row calls no host method

#### Scenario: Getter in Computed [unit]
- **WHEN** Computed shows `label`, a getter with `observe: 'none'` and `watchReason: 'getter'`
- **THEN** its name has the title "label is a getter that nothing observes. Its changes can be logged once a binding reads it." and no "Not observed" mark

#### Scenario: Value of a service [unit]
- **WHEN** State shows `total`, a getter that nothing observes
- **THEN** its name has the title "total is a getter that nothing observes. Its changes can be logged once a binding reads it.", and the name `maxTotal` of an expanded frozen object "Changes of maxTotal cannot be logged: it is read-only, not enumerable or in a frozen object."

### Requirement: Detached watch
When the inspected component becomes stale (detached), the badges, the watch menu items and the watched counts SHALL disappear. The live region SHALL announce "Stopped N watches on <name>: it is no longer on the page." once when N > 0.

#### Scenario: Component detaches while watched
- **WHEN** a component with two active watches is removed from the page
- **THEN** the inspector shows the detached header, no row has a badge, and the live region reads "Stopped 2 watches on <name>: it is no longer on the page."

### Requirement: Row keyboard shortcuts
On a focused eligible property row, `W` and `B` with no Ctrl, Alt, Meta or Shift SHALL toggle "Log changes to console" and "Pause when it changes", matched on `event.key` lower-cased. The keys SHALL do nothing while the row editor is open or on unavailable rows. The row carries `aria-keyshortcuts="W B"`, and the menu items show W and B as their shortcuts. Only the focused row's row buttons are tabbable.

#### Scenario: Keyboard path
- **WHEN** the user selects the Main Counter in the tree, moves focus into Bindables, arrows to `value` and presses `W`
- **THEN** the `value` row shows "logs changes", one click on `+` logs one `[Aurelia DevTools] counter.value:` line, and pressing `W` again removes the badge

#### Scenario: Keys reach the panel inside real DevTools
- **WHEN** the same path runs in the real DevTools window
- **THEN** the badge changes and no DevTools shortcut action fires

#### Scenario: Editor swallows the key
- **WHEN** the value editor of `label` is open and the user types `w`
- **THEN** the editor text contains `w` and no host call is made

#### Scenario: Modifier ignored
- **WHEN** the user presses Ctrl+B or Alt+W on a focused row
- **THEN** nothing changes

### Requirement: Panel stays usable around a pause
While the inspected page is paused by Break, the UI SHALL keep its content and show no error or spinner. It SHALL have at most one outstanding hook call per refresh kind, and it SHALL answer again within 3 s after the page resumes.

#### Scenario: Resume after pause
- **WHEN** the page is paused by Break for 3 s and then resumed
- **THEN** the panel inspector shows the new `value` within 3 s of the resume and shows no error notice

#### Scenario: No call pile-up
- **WHEN** a refresh call is still pending and the periodic refresh fires again
- **THEN** no second call of the same kind is issued

### Requirement: Row actions menu by keyboard
The row "More actions" menu SHALL be fully usable by keyboard: Tab from a focused row SHALL reach Copy and then "More actions"; Enter, Space or ArrowDown on "More actions", and Shift+F10 or the ContextMenu key on the focused row, SHALL open the menu with focus on its first item; ArrowUp, ArrowDown, Home and End SHALL move between items; Escape SHALL close the menu and return focus to "More actions"; Tab SHALL close it and move focus on.

#### Scenario: Shift+F10 [unit]
- **WHEN** the `value` row of Main Counter has focus and the user presses Shift+F10
- **THEN** the menu is open and "Log to console" has focus

#### Scenario: Escape returns focus [unit]
- **WHEN** the menu is open and the user presses Escape
- **THEN** the menu is closed and "More actions for value" has focus

#### Scenario: Real DevTools [e2e]
- **WHEN** the user tabs to "More actions for value" in the panel inspector and presses Enter twice
- **THEN** "Log to console" runs

### Requirement: Nested and getter watches
`setPropertyWatch(instanceId, path, state)` SHALL accept a path of property names (a single name as before), resolve it once to the object holding the last name and subscribe to that object's observer as "Unobserved and unsupported properties" says. Logs SHALL be labelled `<component>.<path>:`, and the inspector's watched count SHALL include nested and Computed watches.

#### Scenario: Nested change logged [unit]
- **WHEN** Log changes is on for `selectedUser.name` and the name changes
- **THEN** the page console gets one line starting `toggled-panel.selectedUser.name:`

#### Scenario: Nested key not observed [unit]
- **WHEN** the path's last key has no observer on its holder and the holder is an ordinary object
- **THEN** the call with `create` creates one and returns the state; without it, or on a frozen holder, it returns `{ error: 'selectedUser.age is not observed yet' }`

#### Scenario: Both fixtures [e2e]
- **WHEN** Log changes is turned on for `selectedUser.name` of `toggled-panel` on the v2 and the Aurelia 1 fixture and the name changes in the page
- **THEN** one console line with the path appears

### Requirement: Nested watch stops when a parent is replaced
When a parent object on a watched path is replaced and its own observer reports it, the hook SHALL stop the watch and release its listeners, and the inspector SHALL announce "Stopped the watch on <path>: <segment> was replaced." once, where the detached message goes, and clear the row's badge. The watch SHALL NOT follow the new object.

#### Scenario: Parent replaced [unit]
- **WHEN** `selectedUser` is set to another object while `selectedUser.name` is watched
- **THEN** both listeners are released and the live region reads "Stopped the watch on selectedUser.name: selectedUser was replaced."

### Requirement: Watches end when DevTools closes
When the hook receives the DevTools-closed message, it SHALL end every live component watch and every Log and Break watch, remove their listeners and keep no reference to the watched controllers. An observer that a click made for a field SHALL stay, because the page may use it by then.

#### Scenario: Break watch then close [unit]
- **WHEN** a Break watch is set on `counter.value`, the devtools-closed message arrives and `value` is written
- **THEN** no pause or log happens and the property's descriptor is the one before the watch

#### Scenario: Live watch then close [unit]
- **WHEN** `watchComponent` is active for a component and the devtools-closed message arrives
- **THEN** every observer it subscribed was unsubscribed once

### Requirement: Watches are restored after a reload
When the page loads a new document on the same origin, each Log and Pause watch SHALL be set again, within 5 seconds, on the component with the same path of names (each step a name and its position among same-name siblings, as last read while a surface was shown) once that component exists and its property is observed. What is not found by then SHALL be dropped without a message. The record SHALL live only in memory while DevTools is open. Aurelia 1 and 2.

#### Scenario: Log and pause come back [unit]
- **GIVEN** `counter.value` logs and pauses
- **WHEN** a new document on the same origin reports a tree with `counter` at the same path
- **THEN** `setPropertyWatch` is called once with the new id, `value` and both switches on

#### Scenario: Tree read fails [unit]
- **WHEN** the page fails to read its component tree while a watch is set or its path is read again, and reads it again before the reload
- **THEN** the watch is kept and set again after the reload

#### Scenario: Component gone [unit]
- **WHEN** the new document has no component at that path for 5 seconds
- **THEN** the watch is dropped, nothing is announced and a later tree does not set it

#### Scenario: Removed before the reload [unit]
- **WHEN** the watched component was removed from the page and the page then reloads
- **THEN** its watch is not set again

#### Scenario: Turned off before the reload [unit]
- **WHEN** a watch was switched off, or stopped because a parent on its path was replaced, and the page then reloads
- **THEN** it is not set again

#### Scenario: Not observed at first [unit]
- **WHEN** the component is there but the page answers "value is not observed yet"
- **THEN** the watch is tried again until it is accepted or the 5 seconds end

#### Scenario: Reload in Chrome [e2e]
- **WHEN** `counter.value` logs changes on either fixture, the page reloads and the value changes
- **THEN** the console has the change line and the row says "logs changes"

### Requirement: A restored pause never surprises
A restored Pause watch SHALL show "pauses on change" on its row and count in the section's "N watched". Watches SHALL NOT be restored after a navigation to another origin, nor after DevTools was closed and opened again.

#### Scenario: Other origin [unit]
- **WHEN** the page navigates to another origin and back
- **THEN** no watch is set

#### Scenario: DevTools reopened [e2e]
- **WHEN** a Pause watch is on, DevTools closes, opens again and the page reloads
- **THEN** the page does not pause and the row shows no watch

### Requirement: Reload is no detach
While the panel looks for the selected component on the reloaded page, the "Stopped N watches on <name>: it is no longer on the page." message SHALL NOT be announced. When a watch is set again on the selected component, the inspector SHALL read that component again.

#### Scenario: Looking for the component [unit]
- **WHEN** the selected component has two watches and the page reloads
- **THEN** the badges hide while it is looked for and nothing about stopped watches is announced

#### Scenario: Badge after the restore [unit]
- **WHEN** the watch is set again after the selected component was read
- **THEN** the component is read once more, so its row shows the badge

### Requirement: Longer waits for a missing watch target
While a watched component is missing after a reload, the time between two reads of the component tree SHALL double from 100 ms to at most 1 second, within the 5 second limit.

#### Scenario: Missing component [unit]
- **WHEN** the component does not come back
- **THEN** the tree is read at most 9 times in 5 seconds

### Requirement: Pause says what it does
The menu item "Pause when it changes" SHALL have the title "Pauses in Sources; the call stack shows the code that set it" and keep its name.

#### Scenario: Title [unit]
- **WHEN** the menu of an eligible row opens
- **THEN** the item has that title and its accessible name is "Pause when it changes"

### Requirement: Log changes says what the row shows next
The menu item "Log changes to console" SHALL have the title "From the next change on, the row also names the line that set the value."

#### Scenario: Title [unit]
- **WHEN** the menu of a row that can be watched is open
- **THEN** the item has that title

### Requirement: Check mark on a watch that is on
In the row menu "Log changes to console" and "Pause when it changes" SHALL show a check mark before the words while they are on, and none while they are off, without moving the words. The mark SHALL be visible in forced colours.

#### Scenario: Log is on [e2e]
- **WHEN** Log changes is on for `value` and the user opens its menu
- **THEN** a check mark stands before "Log changes to console" and none before "Pause when it changes"

### Requirement: Right-click opens the row menu
A right-click on a value row that has "More actions" SHALL open the same menu with the same entries. In an open editor field, inside a text selection, on a link and everywhere else the native menu SHALL stay. The context-menu key sends the same event after it opened our menu; that SHALL open no second menu, so the event is also prevented inside the open menu.

#### Scenario: Right-click [unit]
- **WHEN** the user right-clicks the `value` row
- **THEN** the menu of "More actions for value" is open with the same entries, and the native menu is prevented

#### Scenario: Right-click in a field [unit]
- **WHEN** the user right-clicks the open editor field of the row, or selected text
- **THEN** our menu does not open and the event is not prevented

#### Scenario: Context-menu key [unit]
- **WHEN** the user presses the context-menu key on the focused `value` row and its event then reaches the open menu
- **THEN** one menu is open, "Edit value" keeps the focus, and the native menu is prevented

#### Scenario: Word selected by the click [unit]
- **WHEN** the right-click itself selects the word under it, as on macOS
- **THEN** our menu opens

### Requirement: Watch a value of a service
"Log changes to console" and "Pause when it changes" SHALL work on a State row of a created service, also a nested one, with the same words, keys and log lines as for a component, labelled `<service>.<path>:`. The watch SHALL stay when something else is selected and SHALL end when it is switched off, the owner of its container goes or DevTools closes. No watch SHALL create a service. Aurelia 1 and Aurelia 2.

#### Scenario: Change of a service [unit]
- **WHEN** Log changes is on for `user` of `SessionStore` and code sets it to null
- **THEN** the console gets one line that starts `SessionStore.user:`

#### Scenario: Owner gone [unit]
- **WHEN** the component that owns the container is removed
- **THEN** the observer has as many listeners as before the watch

#### Scenario: Service in Chrome [e2e]
- **WHEN** the user switches on Log changes for a State value on both fixtures and the page changes it
- **THEN** the console has the line, on Aurelia 2 with the place of the write

### Requirement: One value has one watch
A value SHALL have at most one listener of the hook, whichever row of a component or a service switched it on. Every row of that value SHALL show the same badge and be able to end the watch. The Console line SHALL name the row that switched it on, and the watch SHALL end with that component. When another row changes the watch, the answer of `setPropertyWatch` SHALL name the first one in `setBy`.

#### Scenario: Two ways to one value [unit]
- **WHEN** a component and Services both show `SessionStore.user`, the first switches on Log changes and the second switches it off
- **THEN** one line is logged per change before, and none after

### Requirement: Service watches are restored after a reload
After a reload on the same origin a watch of a service SHALL be set again when the same service exists within 5 seconds and its value is observed; otherwise it SHALL be dropped without a message. Aurelia 1 and Aurelia 2.

#### Scenario: Service created in time [unit]
- **WHEN** `SessionStore.user` logged changes and the service exists 2 seconds after the reload
- **THEN** its watch is set once

#### Scenario: Service created late [unit]
- **WHEN** the service is created 10 seconds after the reload
- **THEN** no watch is set and the service was not created for it

### Requirement: A watched field stays not observed
A field whose observer only the hook created SHALL keep the "not observed" text in Reactivity, the dotted name and the mark of the closed section, during the watch and after it, because no view follows it.

#### Scenario: During and after [unit]
- **WHEN** Log changes is switched on for `internalNote` and later off
- **THEN** its row has `observe: 'none'` and the dotted name each time

### Requirement: A reload creates no observer
A watch that comes back after a reload SHALL NOT create an observer. When the field is not observed on the new page within 5 seconds, the watch SHALL be dropped.

#### Scenario: Field without observer [unit]
- **WHEN** `internalNote` logged changes and the page reloads
- **THEN** the field of the new page is still a data property and its row has no badge
