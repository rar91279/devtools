# component-update-highlighting Specification

## Purpose

Flash a component on the inspected page, and count it in the Components tree, each time a binding in its template updates the DOM, so developers can see which components re-render and how often.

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
Each box SHALL be a 2px solid `#b6307f` outline with no fill on the host rect (or the `Range` rect for containerless components), with a name and `×N` label when the box is at least 40×20 px. It SHALL fade over its last 300 ms unless `prefers-reduced-motion: reduce`, and SHALL use `Highlight`, `Canvas` and `CanvasText` under `forced-colors: active`.

#### Scenario: Label on large boxes only [unit]
- **WHEN** one updated component is 200×50 px and another is 30×10 px
- **THEN** only the first box has a label with its name and `×1`

#### Scenario: Reduced motion and forced colours [manual]
- **WHEN** the OS has reduced motion on, or forced colours are active
- **THEN** the box shows without fading, or in the system Highlight colour

### Requirement: Update count hook contract
The hook SHALL expose `enableUpdateHighlight(on)`, `getUpdateCounts()`, `clearUpdateCounts()`, `getRecentUpdates(componentId)` and the read-only test seam `getUpdateFlashes()`, keyed by `aui-N` id. While enabled and streaming it SHALL push an `update-counts` event with the totals of the changed components at most once per animation frame. Counts of a component that leaves the tree SHALL be dropped.

#### Scenario: Counts pushed and pulled [unit]
- **WHEN** an owner updates three times in one frame with streaming on
- **THEN** one `update-counts` event carries `{ counts: { [id]: 3 } }` (plus `last`, see Last update in update counts) and `getUpdateCounts()` returns the same total

#### Scenario: Clear resets [unit]
- **WHEN** `clearUpdateCounts()` is called after updates
- **THEN** `getUpdateCounts()` returns `{}`

#### Scenario: v1 unsupported [unit]
- **WHEN** `enableUpdateHighlight(true)` is called on a v1 page
- **THEN** it returns `{ enabled: false, status: 'unsupported' }` and no prototype is patched

### Requirement: Tree update count badge
While the setting is on, each Components tree row with a count of at least 1 SHALL show an `×N` badge as its last badge (`×9999+` above 9999, exact number in the badge `title`, see Count badge names the last update in `component-tree-ui`). The badge SHALL be `aria-hidden` and not interactive, its count SHALL be in the row `aria-label` ("counter, updated 2 times"), and it SHALL use the `recent` modifier (`--accent-text`) for 600 ms after it changes. Search SHALL NOT match the badge. With the setting off no count badge SHALL show.

#### Scenario: Row shows the count [e2e]
- **WHEN** the setting is on and the user clicks counter `+` twice
- **THEN** the `counter` row shows `×1` and then `×2`, and its `aria-label` contains "updated 2 times"

#### Scenario: Single click on the badge only selects [e2e]
- **WHEN** the user clicks the `×2` badge on a row
- **THEN** the row is selected and the count is unchanged

#### Scenario: Narrow pane keeps the count [manual]
- **WHEN** the tree pane is narrower than 320 px
- **THEN** kind badges hide before the `×N` badge

### Requirement: Tree count refresh
The Components tab SHALL apply pushed counts at most every 250 ms, SHALL pull `getUpdateCounts()` when it is shown, and SHALL keep counts across tree refreshes by component id.

#### Scenario: Throttled apply [unit]
- **WHEN** 20 `update-counts` events arrive within 200 ms
- **THEN** the tree items are rebuilt at most once in that window and show the last totals

#### Scenario: Survives refresh [unit]
- **WHEN** a tree refresh arrives while `counter` has count 2
- **THEN** the `counter` row still shows `×2`

### Requirement: Clear counts
While the setting is on, the Components tree toolbar SHALL show a `Clear counts` `.tool-btn` that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared". It SHALL be `aria-disabled` while every count is 0, SHALL be absent while the setting is off, and SHALL collapse to `×0` with the same accessible name in a narrow pane.

#### Scenario: Clear [e2e]
- **WHEN** `counter` shows `×2` and the user activates `Clear counts`
- **THEN** no row shows a count badge, `getUpdateCounts()` is `{}` and the button is `aria-disabled="true"`

### Requirement: Alt+U toggles update highlighting
Pressing Alt+U (`event.code === 'KeyU'` with Alt, without Ctrl, Meta or Shift) while focus is anywhere in the visible panel or sidebar pane SHALL toggle the preference, apply it to the page and announce "Update highlighting on" or "Update highlighting off". Other modifier combinations SHALL be ignored. On Aurelia 1 it SHALL change nothing and announce "Not available for Aurelia 1".

#### Scenario: Handler toggles and ignores combos [unit]
- **WHEN** the shell receives keydown `KeyU` with Alt, then with Alt+Ctrl, then with Alt+Shift
- **THEN** the preference flips once and the two combinations change nothing

#### Scenario: v1 page [unit]
- **WHEN** Alt+U is pressed with `aureliaVersion === 1`
- **THEN** the preference is unchanged and the live region says "Not available for Aurelia 1"

#### Scenario: Real DevTools shortcut [cdp]
- **WHEN** the Aurelia panel is shown in real DevTools, a non-input element in it has focus, the user presses Alt+U and then clicks `+` in the page
- **THEN** the page has a flash for `counter`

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
When `enableUpdateHighlight` is missing or returns `{ error }`, the Settings page SHALL keep the checkbox checked and show a `.notice-error` with `role=alert` "Could not attach to bindings: <message>" and a Retry button that calls enable again, and tree count badges and `Clear counts` SHALL be hidden. On Aurelia 1 the checkbox SHALL be `aria-disabled="true"` with the hint "Not available for Aurelia 1.". Status `pending` SHALL show no error.

#### Scenario: Patch failure with Retry [unit]
- **WHEN** the debug host returns `{ error: 'boom' }` for enable
- **THEN** the dialog shows "Could not attach to bindings: boom" with Retry, and Retry calls enable again

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Settings page renders with `aureliaVersion === 1`
- **THEN** the update checkbox has `aria-disabled="true"` and the hint "Not available for Aurelia 1."

### Requirement: Recent updates per component
While update highlighting is enabled, the hook SHALL keep for each counted component its last 20 updates (time and binding, no values). Turning the setting off, Clear counts and removing the component SHALL discard them. Nothing SHALL be kept while the setting is off.

#### Scenario: Ring of 20 [unit]
- **WHEN** a component's bindings update 25 times while enabled
- **THEN** `getRecentUpdates` returns 20 entries, newest first

#### Scenario: Nothing while off [unit]
- **WHEN** bindings update while the highlighter is disabled
- **THEN** `getRecentUpdates` returns an empty list

### Requirement: Describe recent updates
`getRecentUpdates(componentId)` SHALL return the entries newest first as `{ t, target, expression }`: `target` is "text" for a text node, `<name>.<property>` for a child component's bindable and `<tag>.<property>` for an element; `expression` is the unparsed binding expression cut to 120 characters. On Aurelia 1 it SHALL return `{ error: 'unsupported' }`.

#### Scenario: Description [unit]
- **WHEN** a content binding for `${value}` and a property binding `value.bind="user.name"` on an `input` update
- **THEN** the entries read `{ target: 'text', expression: 'value' }` and `{ target: 'input.value', expression: 'user.name' }`

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update is `text ← value`
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value' }`
