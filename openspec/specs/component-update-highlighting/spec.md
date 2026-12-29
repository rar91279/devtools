# component-update-highlighting Specification

## Purpose

Flash a component on the inspected page, and count it in the Components tree, each time a binding in its template updates the DOM, so developers can see which components update and how often.

## Requirements

### Requirement: Update counting rule
While update highlighting is enabled, the page hook SHALL count one update for a component each time a binding in that component's own template writes to the DOM through `updateTarget` while the owning controller is activated (`state === 2`). Writes during activation (first render, an `if` turning on, a new repeat item) and two-way `fromView` writes (`updateSource`) SHALL NOT count.

#### Scenario: Counter click counts counter only [e2e]
- **WHEN** update highlighting is on and the user clicks the fixture's Main Counter `+`
- **THEN** `counter` has count 1 and `app` has no count

#### Scenario: First render does not count [e2e]
- **WHEN** update highlighting is turned on with the page idle, and then the fixture's `if` toggle shows `toggled-panel`
- **THEN** no component has a count and `getUpdateFlashes()` is empty

#### Scenario: Activating owner is skipped [unit]
- **WHEN** a patched `updateTarget` runs for a binding whose owner has `state === 1`
- **THEN** no count is recorded

### Requirement: Update owner attribution
An update from a binding in a template-controller view (`if`, `repeat`, `with`, `switch`, `au-slot`) SHALL count on the nearest custom-element ancestor. A parent-to-child bindable binding (`value.bind`) SHALL count on the parent. Owners SHALL be resolved through a binding-to-controller WeakMap filled during the tree walk, with a fallback for later bindings that SHALL NOT read mangled fields by name.

#### Scenario: Synthetic view counts on its custom element [unit]
- **WHEN** a patched `updateTarget` runs for a binding owned by a synthetic view whose parent chain reaches custom element `app`
- **THEN** the count is recorded on `app`'s `aui-N` id

#### Scenario: Binding created after the tree walk [unit]
- **WHEN** a binding not in the WeakMap fires and one of its own values is a controller with the root controller's constructor
- **THEN** that controller is used as owner and cached in the WeakMap

### Requirement: Patch reaches bindings without class names
The hook SHALL find the prototypes to patch by walking `Object.getPrototypeOf` from binding instances in walked controllers' `bindings` (including template-controller views) until a prototype owns `updateTarget`, SHALL patch each such prototype once, and SHALL NOT match binding classes by `constructor.name`. When no binding prototype is found, enabling SHALL return status `pending` and the hook SHALL retry on the next tree change.

#### Scenario: Prototypes found by shape [unit]
- **WHEN** enabling on fakes whose binding classes have mangled names and `updateTarget` on a grandparent prototype
- **THEN** that grandparent prototype is patched exactly once, also after a second enable

#### Scenario: Pending until bindings exist [unit]
- **WHEN** enabling with no bindings in the tree, and then a tree change adds a controller with bindings
- **THEN** enable returns `pending` and the new binding prototype is patched after the tree change

#### Scenario: Works on the mangled build [e2e-prod]
- **WHEN** the counter-click scenario runs against the fixture built with `vite build --mode production`
- **THEN** `getUpdateFlashes()` contains `counter` and not `app`

### Requirement: Zero work while disabled
With update highlighting disabled, a patched `updateTarget` SHALL perform one flag check and call the original, with no Map write, no `requestAnimationFrame` and no owner lookup. Disabling SHALL leave the patch in place, remove the flash host, drop all counts and cancel scheduled frames.

#### Scenario: Flag off is one check [unit]
- **WHEN** the patched `updateTarget` is called 1000 times with the flag off
- **THEN** the original ran 1000 times, `requestAnimationFrame` and the owner lookup were never called, and the counts map is empty

#### Scenario: Off in the page [e2e]
- **WHEN** the setting is off and the user clicks `+`
- **THEN** `getUpdateFlashes()` is empty and there is no `au-devtools-updates` element in the document

### Requirement: Flash overlay host
Flashes SHALL be drawn on a dedicated host `<au-devtools-updates>` appended to `document.documentElement` on first use, with `all:initial`, `position:fixed; inset:0; pointer-events:none; z-index:2147483646`, `aria-hidden="true"` and a closed shadow root holding all styles. The hook SHALL never modify page elements other than its own host.

#### Scenario: Page elements untouched [e2e]
- **WHEN** counts are cleared after several flashes
- **THEN** the counter host's `className`, `style` and attribute list equal their values before the setting was turned on

### Requirement: Flash coalescing and lifetime
The patched `updateTarget` SHALL only record the owner and schedule one animation frame; rects SHALL be read only in that frame. Each component SHALL have at most one box, kept 600 ms after its last update; a new update SHALL restart the timer and refresh the label instead of stacking a box. At most 50 boxes SHALL be drawn per frame, highest count first. Off-screen or zero-size rects SHALL get no box.

#### Scenario: Box matches the component and expires [e2e]
- **WHEN** update highlighting is on and the user clicks counter `+`
- **THEN** `getUpdateFlashes()` has one entry for `counter` whose rect equals the counter host rect within 1 px, and after 700 ms the list is empty

#### Scenario: Coalesced per frame [unit]
- **WHEN** `updateTarget` is called 100 times on one owner before the frame runs
- **THEN** one box is drawn, its count is 100, and no rect was read inside `updateTarget`

#### Scenario: Timer restarts instead of stacking [unit]
- **WHEN** a component updates, and updates again 400 ms later
- **THEN** there is one box, present 900 ms after the first update and gone 1100 ms after it

#### Scenario: Box cap [unit]
- **WHEN** 60 different owners update in one frame
- **THEN** 50 boxes are drawn, those with the highest counts, and all 60 counts are recorded

### Requirement: Flash appearance
Each box SHALL be a solid `#b6307f` outline on the host rect (or the `Range` rect for containerless components) that grows stronger with the component's updates since the box appeared (see "Strength by count"), with a name and `×N` label when the box is at least 40×20 px. It SHALL fade over its last 300 ms unless `prefers-reduced-motion: reduce`, and SHALL use `Highlight`, `Canvas` and `CanvasText` with no fill under `forced-colors: active`.

#### Scenario: Label on large boxes only [unit]
- **WHEN** one updated component is 200×50 px and another is 30×10 px
- **THEN** only the first box has a label with its name and `×1`

#### Scenario: Strength by count [unit]
- **WHEN** one component updates once and another 12 times in a frame, and after its box has gone the second updates 5 more times
- **THEN** the boxes have the classes `box` (2px, no fill) and `box hotter` (4px with a translucent fill of the same colour, label `×12`), and the second's new box `box hot` (3px, no fill) with the label `×17`, the total

#### Scenario: Hot flash [e2e]
- **WHEN** on the v2 fixture Track updates is on and the user clicks the counter 12 times quickly (one click per task)
- **THEN** a flash box in the page's overlay has the `hotter` class

#### Scenario: Aurelia 1 hot flash [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** a flash box in the page's overlay has the `hotter` class

#### Scenario: Reduced motion and forced colours [manual]
- **WHEN** the OS has reduced motion on, or forced colours are active
- **THEN** the box shows without fading, or in the system Highlight colour without a fill

### Requirement: Update count hook contract
The hook SHALL expose `enableUpdateHighlight(on)`, `getUpdateCounts()`, `clearUpdateCounts()`, `getRecentUpdates(componentId)` and the read-only test seam `getUpdateFlashes()`, keyed by `aui-N` id. While enabled and streaming it SHALL push an `update-counts` event with the totals of the changed components at most once per animation frame. Counts of a component that leaves the tree SHALL be dropped.

#### Scenario: Counts pushed and pulled [unit]
- **WHEN** an owner updates three times in one frame with streaming on
- **THEN** one `update-counts` event carries `{ counts: { [id]: 3 } }` (plus `last`, see Last update in update counts) and `getUpdateCounts()` returns the same total

#### Scenario: Clear resets [unit]
- **WHEN** `clearUpdateCounts()` is called after updates
- **THEN** `getUpdateCounts()` returns `{}`

#### Scenario: Aurelia 1 [unit]
- **WHEN** `enableUpdateHighlight(true)` is called on a v1 page
- **THEN** it returns `{ enabled: true, status: 'ok' }` once the page has bindings

### Requirement: Tree update count badge
While the setting is on, each Components tree row with a count of at least 1 SHALL show an "N updates" badge as its last badge ("9,999+ updates" above 9,999, "1 update" for one, exact number in the badge `title`, see Count badge names the last update in `component-tree-ui`). With the setting off no count badge SHALL show.

#### Scenario: Row shows the count [e2e]
- **WHEN** the setting is on and the user clicks counter `+` twice
- **THEN** the `counter` row shows "1 update" and then "2 updates", and its `aria-label` contains "updated 2 times"

#### Scenario: Narrow pane keeps the count [manual]
- **WHEN** the tree pane is narrower than 320 px
- **THEN** kind badges hide before the "N updates" badge

### Requirement: Tree update count badge is quiet
The update count badge SHALL be `aria-hidden` and not interactive, its count SHALL be in the row `aria-label` ("counter, updated 2 times"), and it SHALL use the `recent` modifier (`--accent-text`) for 600 ms after it changes. Search SHALL NOT match the badge.

#### Scenario: Single click on the badge only selects [e2e]
- **WHEN** the user clicks the "2 updates" badge on a row
- **THEN** the row is selected and the count is unchanged

### Requirement: Tree count refresh
The Components tab SHALL apply pushed counts at most every 250 ms, SHALL pull `getUpdateCounts()` when it is shown, and SHALL keep counts across tree refreshes by component id.

#### Scenario: Throttled apply [unit]
- **WHEN** 20 `update-counts` events arrive within 200 ms
- **THEN** the tree items are rebuilt at most once in that window and show the last totals

#### Scenario: Survives refresh [unit]
- **WHEN** a tree refresh arrives while `counter` has count 2
- **THEN** the `counter` row still shows "2 updates"

### Requirement: Update highlighting follows DevTools
`devtools.ts` SHALL apply the preference to the page hook after every hook install and re-install (including navigation) and whenever the preference changes, so it works with only the Elements sidebar shown. Hiding the Aurelia panel or the sidebar pane SHALL NOT stop flashing. When DevTools for the tab closes, the hook SHALL disable update highlighting. A new document SHALL start with zero counts.

#### Scenario: Closing DevTools stops flashing [cdp]
- **WHEN** flashing works for `counter` and DevTools for the tab is closed
- **THEN** a further click on `+` gives an empty `getUpdateFlashes()` evaluated from the page

#### Scenario: Close relay reaches the hook [unit]
- **WHEN** the content script receives the `au-devtools:devtools-closed` runtime message
- **THEN** it posts the close message to the page, and the hook's listener disables update highlighting

#### Scenario: Reapplied after navigation [unit]
- **WHEN** `devtools.ts` re-installs the hook after `onNavigated` with the preference on
- **THEN** it evaluates `enableUpdateHighlight(true)` on the new hook

#### Scenario: Hidden panel keeps flashing [manual]
- **WHEN** the setting is on and the user switches from the Aurelia panel to Console and clicks `+`
- **THEN** the counter flashes on the page

### Requirement: Update highlighting error states
When `enableUpdateHighlight` is missing or returns `{ error }`, the Settings page SHALL keep the checkbox checked and show a `.notice-error` with `role=alert` "Could not attach to bindings: <message>" and a Retry button that calls enable again, and tree count badges and `Clear counts` SHALL be hidden. Status `pending` SHALL show no error.

#### Scenario: Patch failure with Retry [unit]
- **WHEN** the debug host returns `{ error: 'boom' }` for enable
- **THEN** the dialog shows "Could not attach to bindings: boom" with Retry, and Retry calls enable again

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Settings page renders with `aureliaVersion === 1`
- **THEN** the "Track updates" checkbox is shown and there is no update error

### Requirement: Recent updates per component
While update highlighting is enabled, the hook SHALL keep for each counted component its last 20 updates (time, binding and the written values described in "Values of recent updates"). Turning the setting off, Clear counts and removing the component SHALL discard them. Nothing SHALL be kept while the setting is off.

#### Scenario: Ring of 20 [unit]
- **WHEN** a component's bindings update 25 times while enabled
- **THEN** `getRecentUpdates` returns 20 entries, newest first

#### Scenario: Nothing while off [unit]
- **WHEN** bindings update while the highlighter is disabled
- **THEN** `getRecentUpdates` returns an empty list

### Requirement: Describe recent updates
`getRecentUpdates(componentId)` SHALL return the entries newest first as `{ t, target, expression }`: `target` is "text" for a text node, `<name>.<property>` for a child component's bindable and `<tag>.<property>` for an element; `expression` is the unparsed binding expression cut to 120 characters. On Aurelia 1 the target SHALL come from the binding's `targetProperty`, with the name of the child for a bindable, and the expression from its `sourceExpression`.

#### Scenario: Description [unit]
- **WHEN** a content binding for `${value}` and a property binding `value.bind="user.name"` on an `input` update
- **THEN** the entries read `{ target: 'text', expression: 'value' }` and `{ target: 'input.value', expression: 'user.name' }`

#### Scenario: Aurelia 1 description [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` on a text node updates
- **THEN** the entry reads `{ target: 'text', expression: 'count' }`

#### Scenario: Aurelia 1 child [unit]
- **WHEN** `count.bind="value"` on `counter-badge` updates on Aurelia 1
- **THEN** the target is `counter-badge.count`

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression, value?, previous? }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update wrote 4 after 3 for `value` in `text`
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value', value: '4', previous: '3' }`

### Requirement: Clear counts in place
While Track updates is on, the Components search row SHALL show a "Clear counts" icon button after the expand button that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared"; it SHALL be disabled while every count is 0. While tracking is off it SHALL NOT be rendered. This SHALL hold on Aurelia 1 and Aurelia 2.

#### Scenario: Tracking off [unit]
- **WHEN** tracking is off on an Aurelia 2 page
- **THEN** there is no "Clear counts" button

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Components tab renders for a shell reporting Aurelia 1 with tracking on
- **THEN** "Clear counts" is present

### Requirement: Alt+U toggles Track updates
Alt+U (`event.code === 'KeyU'` with Alt, without Ctrl, Meta or Shift) anywhere in the visible panel or pane SHALL toggle the setting and announce "Track updates on" or "Track updates off", on Aurelia 1 and Aurelia 2.

#### Scenario: Toggle [unit]
- **WHEN** the shell receives keydown `KeyU` with Alt, then with Alt+Ctrl
- **THEN** the setting flips once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1 and receives Alt+U
- **THEN** the setting flips and "Track updates on" is announced

### Requirement: Aurelia 1 update counting
On Aurelia 1, the hook SHALL find binding prototypes by walking `Object.getPrototypeOf` from the bindings in controllers' views (and template-controller views) until a prototype owns `updateTarget`, patch each once inside `try`, and count one update per `updateTarget` call while the owner component is attached. `call` SHALL NOT be counted separately.

#### Scenario: Patched once [unit]
- **WHEN** update tracking is enabled twice on Aurelia 1 fakes whose binding class has a mangled name
- **THEN** the prototype owning `updateTarget` is patched exactly once

#### Scenario: Only while attached [unit]
- **WHEN** a patched `updateTarget` runs for a binding whose owner has `isAttached` false, then true
- **THEN** only the second call is counted

#### Scenario: Counter click [e2e]
- **WHEN** Track updates is on and the user clicks Increment on the v1 fixture
- **THEN** `counter` flashes and its tree row shows a count badge

### Requirement: Aurelia 1 update owner
On Aurelia 1 an update SHALL count on the nearest custom-element controller whose view, or a template-controller view below it, holds the binding. A binding with no known owner SHALL cause one re-index on the next tree change and SHALL NOT be counted until it has an owner.

#### Scenario: Repeat view [unit]
- **WHEN** a binding inside a `repeat` view below `user-list` updates
- **THEN** the count is recorded on `user-list`

#### Scenario: Unknown binding [unit]
- **WHEN** a binding not in the owner map updates
- **THEN** nothing is counted and the next tree change re-indexes once

### Requirement: Aurelia 1 rows without a tree change
On Aurelia 1, when added views hold no component (for example plain `repeat` rows) and no tree change follows, a miss on a binding whose target is in the document SHALL re-index at once, at most once per task, and a binding still unknown after that walk SHALL cause no other.

#### Scenario: Plain repeat row added while tracking [unit]
- **WHEN** Track updates is on, three plain `repeat` rows without a component are added below `user-list` without a tree change, and each row's binding updates
- **THEN** the hook re-indexes once and each update counts on `user-list`

### Requirement: Counting without the outline
`enableUpdateHighlight(on, outline)` SHALL count updates and keep recent updates whenever `on` is true; it SHALL draw boxes only when `outline` is not `false`. With outline off the hook SHALL create no flash host, read no component rect and keep no box; switching outline off SHALL remove the host. Aurelia 1 and Aurelia 2.

#### Scenario: Outline off counts [unit]
- **WHEN** tracking is on with outline off and a component updates 3 times
- **THEN** its count is 3, `getRecentUpdates` lists the updates, `getUpdateFlashes()` is empty and the rect function was never called

#### Scenario: Outline off in the page [e2e]
- **WHEN** on the v2 and the v1 fixture Track updates is on, Outline updates is off and the user clicks the counter
- **THEN** the tree count of the counter rises and there is no `au-devtools-updates` element in the document

### Requirement: Causes of recent updates
A binding write recorded while a cause is held SHALL keep that cause in the component's recent updates and in `update-counts` `last`. The inspector's Updates SHALL name the cause on the head line of its updates, `event` or else `label`: a link that shows the causing row in the Timeline in the Aurelia panel when the cause has a recorded row, otherwise and in the Elements and Sources panes plain text. Aurelia 1 and Aurelia 2.

#### Scenario: Write keeps its cause [unit]
- **WHEN** a binding of a component writes while the cause `{ rowId: 'tl-4', label: 'click button.save' }` is held
- **THEN** `getRecentUpdates` returns the entry with that cause, and the next `update-counts` `last` for the component carries it

#### Scenario: Link in the panel, text in the panes [unit]
- **WHEN** an entry with a cause is shown in the panel's Components tab and in the Elements pane
- **THEN** the head line shows "click button.save", in the panel as a link that calls `showTimelineRow('tl-4')`, and the Elements pane shows the same words without a link

#### Scenario: After a click in Chrome [e2e]
- **WHEN** Track updates is on, the Timeline records and the user clicks a button that changes a bound value, on both fixtures
- **THEN** the head line in Updates reads "click → <handler>", and in the panel its link selects the click row in the Timeline

### Requirement: Causes without a recording
While DevTools is open, events, messages and navigations SHALL be followed as causes, whether or not the Timeline records or Track updates is on. Without a recording no Timeline row SHALL be stored or sent for them. Exclude rules SHALL apply. Once DevTools is closed nothing SHALL be followed, unless an agent records updates.

#### Scenario: Without a recording [unit]
- **WHEN** Track updates is on, the Timeline does not record and a click handler changes a bound value, on Aurelia 1 and 2
- **THEN** the recent update names the click, the Timeline holds no new row and the inspector shows the words without a link to a row

#### Scenario: Off means no work [unit]
- **WHEN** DevTools closes
- **THEN** a handled event follows no cause

#### Scenario: Profiler unchanged [unit]
- **WHEN** a cause without a Timeline row is held
- **THEN** Profiler activities have no cause

#### Scenario: Excluded [unit]
- **WHEN** an exclude rule names the event, the message or the component of the handler
- **THEN** updates made in that handler get no cause from it

#### Scenario: Without a recording in Chrome [e2e]
- **WHEN** Track updates is on and the Timeline does not record, on both fixtures
- **THEN** the head line in Updates reads "click → <handler>" after a click, and no hint asks to record

#### Scenario: One read per refresh [unit]
- **WHEN** the Recent updates section refreshes
- **THEN** the inspector makes one host call (`getRecentUpdates`) and no `configureTimeline` call

#### Scenario: Older hook [unit]
- **WHEN** `getRecentUpdates` returns a plain array (a hook from an older build)
- **THEN** the updates show

### Requirement: Values of recent updates
Each recent update SHALL hold the value its binding wrote and the value the same binding wrote before; for its first write what the target held, read without a getter of the app, or none where that is not sure. A primitive SHALL be held as it is (strings cut to 200 characters), an object or function through a weak reference. A write that passes no value SHALL hold none (`let`), or what "Result of a write without a value" says (an Aurelia 2 attribute interpolation). On Aurelia 1 and Aurelia 2.

#### Scenario: Previous value of the same binding [unit]
- **WHEN** the `${count}` binding writes 3 and then 4 while enabled
- **THEN** the newest entry has `value: '4'` and `previous: '3'`

#### Scenario: First write [unit]
- **WHEN** the text shows 3 and `${count}` writes 1 for the first time since tracking started
- **THEN** the entry has `previous: '3'` and `value: '1'`, without quotes around the text, because a text node holds a number as text too

#### Scenario: First write to an element or a child [unit]
- **WHEN** the first write goes to `input.value`, to `disabled` or to a bindable that Aurelia observes
- **THEN** `previous` is what the property held, not an older attribute

#### Scenario: Not sure [unit]
- **WHEN** the text was empty and a number is written, a radio button's `checked` gets a text, the binding switches one class, or a text in the page gives way to an object
- **THEN** the entry has no `previous`

#### Scenario: First write after typing [unit]
- **WHEN** the user types into a field with `value.bind` or ticks a box with `checked.bind`, so the target already holds what is written (a field with "5" for the number 5 too)
- **THEN** the entry of the field has no `previous`, and the entry of a text bound to the same property has the old value

#### Scenario: First update in Chrome [e2e]
- **WHEN** Track updates is turned on and the user clicks increment once, on both fixtures
- **THEN** the row reads "value in text: 0 → 1", and one row names `counter-badge.count`

#### Scenario: Getter on the target [unit]
- **WHEN** the target property is a getter of the app
- **THEN** the entry has no `previous` and the getter did not run

### Requirement: Value previews in the recent-updates read
`getRecentUpdates(componentId)` entries SHALL add `value` and `previous` as one-line previews cut to 60 characters; a `value` no longer alive SHALL preview as "(gone)", and a `previous` that is no longer alive or the same as the value, also `NaN`, SHALL be left out. Previews SHALL be made when read, not per write.

#### Scenario: Collected object [unit]
- **WHEN** a binding wrote an object that has since been collected
- **THEN** the entry's `value` is "(gone)"

#### Scenario: Aurelia 1 value [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` writes 2
- **THEN** the entry reads `{ target: 'text', expression: 'count', value: '2' }`

#### Scenario: NaN twice [unit]
- **WHEN** a binding writes `NaN` and its target or its last write held `NaN`
- **THEN** the entry has `value: "NaN"` and no `previous`

#### Scenario: Old object collected [unit]
- **WHEN** the old value was an object that has since been collected
- **THEN** the entry has no `previous`

### Requirement: Values in Recent updates
The inspector's Recent updates SHALL read "<expression> in <target>: <previous> → <value>", without "<previous> → " when the old value is not known, or "<expression> in <target>" without a value, on all three surfaces. An old value SHALL never be guessed. For template text around values <expression> SHALL be only the names in it. The title SHALL hold the template text and the whole line. Values SHALL NOT be masked, like other values the inspector shows.

#### Scenario: Row words [unit]
- **WHEN** the entries `{ target: 'text', expression: 'count', value: '4', previous: '3' }` and `{ target: 'text', expression: 'label', value: '"Hi"' }` are shown
- **THEN** the rows read "count in text: 3 → 4" and "label in text: "Hi""

#### Scenario: Old value that is gone, equal or undefined [unit]
- **WHEN** `items` wrote `Array(3)` after a value previewed as "(gone)", as `Array(3)` and as `undefined`
- **THEN** the rows read "items in text: Array(3)", "items in text: Array(3) → Array(3)" and "items in text: undefined → Array(3)"

#### Scenario: Values in Chrome [e2e]
- **WHEN** Track updates is on and the user clicks counter + twice on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the counter's newest Recent updates row shows the old and the new count around an arrow

#### Scenario: Text around a value [unit]
- **WHEN** the update wrote `title="Doubled: ${doubled}"` of a `span` and the result is "Doubled: 2"
- **THEN** the row reads `doubled in span.title: "Doubled: 2"` and its title holds the template text

### Requirement: Write time on outlines while profiling
While the Profiler records, an outline label SHALL add the summed time of the component's binding writes (the `updateTarget` calls) in that frame as ` · <n.n> ms` after `×N`, only when the sum rounds to at least 0.1 ms. Without a Profiler recording, labels SHALL stay `<name> ×N`. The time SHALL come from the clock reads the Profiler already makes per write, so it includes the work a write starts, such as a child component's own writes; the docs SHALL say so. Aurelia 1 and 2.

#### Scenario: Label with time [unit]
- **WHEN** the Profiler records and a labelled component's two writes take 0.3 ms and 0.2 ms in one frame
- **THEN** its label reads `<name> ×2 · 0.5 ms`

#### Scenario: Label without recording [unit]
- **WHEN** the Profiler is idle and the same writes happen
- **THEN** the label reads `<name> ×2`

#### Scenario: Time too small to show [unit]
- **WHEN** the Profiler records and the two writes take 0.01 ms and 0.02 ms in one frame
- **THEN** the label reads `<name> ×2`

#### Scenario: Time in Chrome [e2e]
- **WHEN** on both fixtures Track updates is on, the Profiler records and the user clicks increment
- **THEN** the counter's outline label matches `counter ×\d+`, optionally followed by ` · \d+\.\d ms` that is never `0.0 ms`

### Requirement: Flashes above a modal dialog
Where the page supports popovers the flash host SHALL be a manual popover, shown again when a modal dialog opened since the last draw, so flashes are painted above the dialog. It SHALL stay under `document.documentElement`.

#### Scenario: Flash above a modal dialog [unit]
- **WHEN** a modal dialog opens and a component inside it updates
- **THEN** the host is shown again as a popover once, and not on the next draw while the same dialog is open

### Requirement: Tracking for an agent
Updates SHALL also be tracked while an agent's Timeline recording runs, whatever Track updates says (see agent-tools). Tracked for the agent only, they SHALL draw no outline and push no `update-counts` event. Counting SHALL start anew when the user turns Track updates on, and turning it off SHALL not end the agent's tracking.

#### Scenario: Only the agent [unit]
- **WHEN** Track updates is off, an agent records and a component updates
- **THEN** its recent updates have the cause, and no outline is drawn and no count is pushed

#### Scenario: User joins [unit]
- **WHEN** the user turns Track updates on during that recording
- **THEN** the counts start at 0, and they stay on after the agent stops

### Requirement: Result of a write without a value
When Aurelia 2 writes an attribute interpolation, which passes no value, the hook SHALL keep what the target property or attribute holds right after the write as the value of the update. It SHALL read nothing else and run no getter of the app: a component's property SHALL be read only when it is a plain value or Aurelia's own observer stores it, and a web component only through its attributes. A failing read SHALL leave the value out.

#### Scenario: Attribute interpolation [unit]
- **WHEN** the binding of `title="Doubled: ${doubled}"` writes twice, for 2 and then for 4
- **THEN** the newest update has the value "Doubled: 4" and the previous value "Doubled: 2"

#### Scenario: No getter of the app [unit]
- **WHEN** the target is a component whose property is a getter, or a web component without such an attribute
- **THEN** the getter is not called and the update has no value

#### Scenario: Bindable of a child [unit]
- **WHEN** the binding of `label="Hi ${name}"` on `user-card` writes for "Ann"
- **THEN** the update has the target "user-card.label" and the value "Hi Ann"

### Requirement: Event and time of a cause
For an event whose handler can be read the cause SHALL also hold `event`, "<event> → <handler>" cut to 60 characters, and the component whose template holds the handler; causes of Timeline rows and Profiler activities SHALL not. All updates of one cause SHALL carry the time of its first write. When the head line shows `event`, its title SHALL hold the label, which names the element. The component tree's update badge title SHALL end with " after <label>" when the last update has a cause.

#### Scenario: Handler of the event [unit]
- **WHEN** a click on `button.increment` runs `increment()` and a binding writes, on Aurelia 1 and 2
- **THEN** the cause of the update is `{ label: 'click button.increment', event: 'click → increment()', componentId, componentName: 'counter' }`

#### Scenario: One time per cause [unit]
- **WHEN** two writes of one cause are 1 ms apart
- **THEN** both updates carry the time of the first

### Requirement: Hidden names in a cut expression
An expression is cut to 120 characters. While Hide values has a pattern, the values of an update whose expression was cut SHALL be hidden for agents and on the Performance track, because the name of a hidden value can stand behind the cut.

#### Scenario: Name behind the cut [unit]
- **WHEN** the expression of an update names `password` after 120 characters
- **THEN** the agent and the Performance track get "[hidden]" for its values

### Requirement: Dispatch in the event of a cause
The `event` of a cause SHALL name a handler that dispatches an action object with a text `type` as "dispatch <type>", before it is cut to 60 characters. A call of the component's own `dispatch` method that fits in 60 characters SHALL stay as it is written: the panel shows it with the same words and can open the method. Aurelia 1 and Aurelia 2.

#### Scenario: Type behind other fields [unit]
- **WHEN** a click runs `dispatch({ product: item.product, amount: 1, type: 'addLine' })`
- **THEN** the cause has `event: "click → dispatch addLine"`

#### Scenario: Call that fits [unit]
- **WHEN** a click runs `dispatch({'type':'addLine'})`
- **THEN** the cause keeps this call, the panel reads "click → dispatch addLine" and *Sources* opens `dispatch`
