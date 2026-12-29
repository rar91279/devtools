# component-tree-ui Specification

## Purpose

Defines how the Aurelia panel's Components tab presents the component tree: an accessible keyboard-operable tree with in-place search, persistent selection, stale and error states, plus the accessible search combobox in the Elements sidebar.

## Requirements

### Requirement: Tree renders as a WAI-ARIA tree
The Components tab SHALL render the snapshot in an element with `role=tree` and `aria-label="Components"`, one `role=treeitem` per visible node with id `tree-<componentId>`, `aria-level`, `aria-setsize`, `aria-posinset`, explicit `aria-selected` on every row, and `aria-expanded` only on rows that have children.

#### Scenario: Fixture tree in the panel
- **WHEN** `panel.html` is loaded with the debug host and the fixture's snapshot
- **THEN** rows exist for the containerless CE, `if`, `repeat` and the shadow-DOM CE, each with `aria-level` one greater than its parent's row, and leaf rows have no `aria-expanded` attribute

#### Scenario: Badge words in accessible name
- **WHEN** the tree shows the shadow-DOM child and the containerless CE
- **THEN** their `aria-label`s include "shadow DOM" and "no host element" respectively, and template controller rows carry no kind word

### Requirement: Exactly one row is tabbable
The tree SHALL keep exactly one `treeitem` with `tabindex="0"` (all others `-1`) after first load, refresh, sibling insertion, node removal, search and clearing search. On first entry the tabbable row SHALL be the selected row, else the first row.

#### Scenario: Roving tabindex after updates
- **WHEN** the tree is loaded, then a snapshot with an added sibling is applied, then one with the focused row removed, then a search is typed and cleared
- **THEN** after each step `[role=treeitem][tabindex="0"]` has count 1

#### Scenario: Focus moves off a removed row
- **WHEN** the focused (not selected) row is removed by a new snapshot
- **THEN** focus moves to its next sibling, else previous sibling, else parent, and never to `document.body`

### Requirement: Tree keyboard navigation
With focus on a row, Down/Up SHALL move to the next/previous visible row, Right SHALL expand a collapsed row or move to the first child of an expanded one, Left SHALL collapse an expanded row or move to the parent, Home/End SHALL move to the first/last visible row, PageUp/PageDown SHALL move by one visible page, `*` SHALL expand all siblings, and Enter/Space SHALL select. Arrow keys SHALL move focus only, not selection.

#### Scenario: Arrow and Home/End keys
- **WHEN** the first row is focused and the user presses Down, Right, Left, End, Home
- **THEN** `document.activeElement.id` after each key is respectively the second row, the expected child or expanded row, its parent, the last visible row, and the first row

#### Scenario: Focus is not selection
- **WHEN** the user presses Down twice and then Enter
- **THEN** no `select` occurs for the intermediate row, and after Enter that row has `aria-selected="true"`, the inspector loads it and has the focus ("List and detail keyboard")

#### Scenario: Page keys [unit]
- **WHEN** the first of 100 rows is focused, ten rows fit and the user presses PageDown, then PageUp
- **THEN** the focus is on the eleventh row, then on the first

### Requirement: Type-ahead
Printable characters typed on a focused row SHALL move focus to the next visible row whose name starts with the typed buffer, searching from the row after focus and wrapping. The buffer SHALL reset after 500 ms. Keys with Ctrl, Alt or Meta SHALL be ignored.

#### Scenario: Type-ahead to user-card
- **WHEN** the first row is focused and the user types `u`
- **THEN** focus is on the first `user-card` row, and typing `u` again focuses the next `user-card` row

### Requirement: Selection persists by component id
Selection, focus and expanded state SHALL be keyed by `componentId` and SHALL survive refresh and sibling insertion. The selected row SHALL keep its position in the viewport when siblings are inserted above it.

#### Scenario: Add user keeps selection
- **WHEN** the second `user-card` is selected and a snapshot with a third `user-card` is applied
- **THEN** the same `tree-<id>` row is still `aria-selected="true"` and the inspector still shows it

#### Scenario: Refresh keeps expanded state
- **WHEN** the user collapses `repeat` and presses the refresh button
- **THEN** `repeat` is still collapsed after the new snapshot is applied

### Requirement: Shell selects a component by id
The panel shell SHALL expose `selectComponent(componentId)` for other tabs. It SHALL switch to the Components tab and select, reveal and focus the tree row with that `componentId`; an id that is not in the current tree SHALL wait for one more tree read. The Router and Timeline tabs SHALL use only this method to link to a component, and the panel's open request (handed over by the devtools page for `inspectAurelia()`) SHALL call it with the request's `componentId`.

#### Scenario: Another tab selects a component
- **WHEN** the Timeline tab is shown and `selectComponent(id)` is called with the id of the second `user-card`
- **THEN** the Components tab has `aria-selected="true"` and the row `tree-<id>` is `aria-selected="true"` and focused

#### Scenario: Open in Aurelia panel selects the tree row
- **WHEN** `panel-app` gets the open request `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'aui-N' }` through its window event (unit test with a fake debug host whose snapshot contains `aui-N`)
- **THEN** it calls `selectComponent('aui-N')`, row `tree-aui-N` has `aria-selected="true"` with its ancestors expanded, `document.activeElement.id` is `tree-aui-N`, and `selectComponentByKey` is called once with `'aui-N'`

### Requirement: Tree follows page changes without manual refresh
On a `tree-changed` push the tab SHALL re-read the tree at most once per 100 ms, scheduled by the first push and not moved by later ones, and apply it by id. While the Components tab is not the shown tab, or the panel is hidden, it SHALL instead mark the tree out of date and re-read it once when shown, and SHALL stop its pending ticker. When the count changed, the polite live region SHALL announce "Tree updated, N components." at most once per 2 s.

#### Scenario: if toggle updates the panel tree
- **WHEN** the panel shows the fixture tree and the host delivers a `tree-changed` batch followed by a snapshot without the `if` child
- **THEN** the `if` row loses its child row without the refresh button being pressed

#### Scenario: Manual end-to-end check
- **WHEN** a tester opens real DevTools on the fixture, opens the Aurelia panel and clicks the fixture's panel toggle button
- **THEN** the `if` child row disappears and reappears on the next click (manual checklist item)

#### Scenario: Inactive tab reads once on activation [unit]
- **GIVEN** the Timeline tab is shown
- **WHEN** three `tree-changed` pushes arrive and the user then shows Components
- **THEN** no tree read happens before the switch and exactly one after it

#### Scenario: Rows added while another tab is shown [e2e]
- **WHEN** Timeline is shown, 20 rows are added on the fixture and the user shows Components
- **THEN** the 20 new rows are in the tree

#### Scenario: Continuous pushes [unit]
- **WHEN** a `tree-changed` push arrives every 50 ms for 1 s while Components is shown
- **THEN** the tree is read 9 or 10 times during that second

### Requirement: Detached selection shows a stale header
When the selected component is listed in a `tree-changed` `removed` list or is absent from a new snapshot, the inspector SHALL keep its last values read-only, call `unwatchComponent`, show "This component is no longer on the page." with a "Select parent" button, and announce "This component is no longer on the page." If the same id reappears, the header SHALL clear and watching SHALL resume.

#### Scenario: Toggle off selected if child
- **WHEN** the `if`-guarded CE is selected and a snapshot without it is applied
- **THEN** the text "This component is no longer on the page." is visible and values are not editable

#### Scenario: Select parent
- **WHEN** the stale header is shown and the user activates "Select parent"
- **THEN** the nearest ancestor still present (the `if` row) becomes selected and focused

### Requirement: Panel search filters the tree in place
The panel search SHALL be an `input type=search` (`role=searchbox`) with `aria-controls` pointing at the tree and `aria-describedby` pointing at the count in its search row. After a 150 ms debounce it SHALL filter case-insensitively by name and badge words: matching rows get a `<mark>`, their ancestors stay visible and all other rows get `hidden`. The match count SHALL be in the search row, not in the status bar. Clearing SHALL restore the previous expanded state.

#### Scenario: Search for user
- **WHEN** the user types `user` into the panel search and waits 150 ms
- **THEN** `user-card` rows contain `mark`, the `repeat` and `app` rows are visible, the `counter` rows have `hidden`, and the count in the search row reads "2 matches" for the two fixture users

#### Scenario: No matches
- **WHEN** the user searches for `zzz`
- **THEN** the text `No components match "zzz".` and a "Clear search" button are shown, the count reads "No matches" and the step buttons are `aria-disabled`

#### Scenario: Keyboard from search
- **WHEN** the user presses Down in the search
- **THEN** focus moves to the current match row, else the first match, else the tree's tab stop

### Requirement: Find component steps through matches
While the search has text, the Components tab SHALL show ↑ and ↓ buttons (`aria-label` "Previous match" / "Next match", titles "Previous match (Shift+Enter)" / "Next match (Enter)"). Enter in the search box and the ↓ button SHALL select the match after the current one, Shift+Enter and ↑ the one before, wrapping at both ends (the shared `nextMatch` helper used by Find route).

#### Scenario: Cycling three matches
- **WHEN** three rows match and the user presses Enter four times, then Shift+Enter
- **THEN** the selection goes 1, 2, 3, 1 and then 3, and the count in the search row reads "1 of 3", "2 of 3", "3 of 3", "1 of 3"

#### Scenario: Empty search
- **WHEN** the search box is empty
- **THEN** no step buttons are rendered and the status bar shows the component count

### Requirement: Each match step selects and announces
Each step through Find component matches SHALL select the component, scroll its row into view, keep focus in the search box and announce "Match 2 of 5: user-card". Changing the search text SHALL restart at the first match.

#### Scenario: Enter twice on the fixture
- **WHEN** the user types `card` in the panel on the v2 fixture and presses Enter twice
- **THEN** the second match is selected, the count reads "2 of …" and the search box keeps focus

### Requirement: Ctrl/Cmd+F focuses panel search
Pressing Ctrl+F (Cmd+F on macOS) anywhere in the Components tab outside the inspector SHALL focus the panel search and prevent the default action. Inside the inspector it focuses the inspector's property filter instead.

#### Scenario: Ctrl+F from a row
- **WHEN** a tree row is focused and the user presses Ctrl+F
- **THEN** the search input is `document.activeElement` and the keydown event was default-prevented

### Requirement: Tree pane states
The tree pane SHALL show "Looking for components…" when no tree arrived within 300 ms, "No components found in this app." with a Refresh button for an empty app, and on `{ error }` a `role=alert` notice "Could not read the component tree." with the error's first line and a Retry button, keeping the last good tree dimmed. During refresh it SHALL set `aria-busy="true"` on the tree without moving focus or selection.

#### Scenario: Error with retry
- **WHEN** the host returns `{ error: 'TypeError: x' }` for the tree and the user activates Retry
- **THEN** the alert shows "Could not read the component tree." and the tree is requested again

#### Scenario: Busy during refresh
- **WHEN** a refresh is in flight
- **THEN** the tree has `aria-busy="true"` and the focused row keeps focus

### Requirement: Sidebar search is an accessible combobox
The Elements-sidebar search input SHALL have `role=combobox`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` pointing at a `role=listbox`, and `aria-activedescendant` set to the active option. Options SHALL have `role=option` and stable ids `search-opt-<componentId>`. Up/Down SHALL change the active option while focus stays in the input.

#### Scenario: Arrow down sets active descendant
- **WHEN** `sidebar.html` is loaded with search results and the user presses ArrowDown in the search input
- **THEN** the input is still focused and its `aria-activedescendant` equals the id of an element with `role=option`

### Requirement: Selection stays visible in forced colors
The selected row SHALL remain visually distinguishable when `forced-colors: active` is on, using an outline rather than background alone.

#### Scenario: Forced colors outline
- **WHEN** the panel is rendered with Playwright `forcedColors: 'active'` and a row is selected
- **THEN** the selected row's computed `outline-style` is not `none`

### Requirement: Streaming follows DevTools visibility
The extension SHALL turn hook streaming on while the Aurelia panel or the Elements sidebar pane is visible, SHALL turn it off only when both are hidden, and SHALL turn it on again after the hook is reinstalled while either is visible.

#### Scenario: Hiding the panel keeps the sidebar live
- **WHEN** the panel and the sidebar pane are both shown and then the panel is hidden
- **THEN** `setStreaming(false)` is not evaluated, and it is evaluated once the sidebar pane is hidden too

#### Scenario: Reload while visible
- **WHEN** the panel is shown and the inspected page reloads, so the hook is installed again
- **THEN** `setStreaming(true)` is evaluated again after the install

### Requirement: Alt+Enter opens the focused row
In every tree rendered by the shared tree component, Alt+Enter on the focused row SHALL perform the same "open" action as double-clicking that row, and plain Enter/Space SHALL keep selecting. The key SHALL be handled on the focused tree only, never on `window`, so it does not fire outside the tree and does not take any Chrome or DevTools shortcut. In the panel Components tree, open is Reveal in Elements.

#### Scenario: Alt+Enter equals double click
- **WHEN** a row is focused and the user presses Alt+Enter
- **THEN** the tree's open callback is called once with that row's id and the select callback is not called

#### Scenario: Plain Enter still selects
- **WHEN** a row is focused and the user presses Enter without modifiers
- **THEN** the select callback is called and the open callback is not

#### Scenario: Components tree reveals on Alt+Enter
- **WHEN** a component row in the panel tree is focused and the user presses Alt+Enter
- **THEN** `debugHost.revealInElements(id)` is called once with that row's id, exactly as for a double click

#### Scenario: Alt+Enter outside a tree does nothing
- **WHEN** focus is in the panel search box and the user presses Alt+Enter
- **THEN** no tree open callback is called

### Requirement: Tree settings hide rows
The Settings page of the panel SHALL have, in its Components group, a group "Hide in the tree" with the checkboxes "Hide template controllers (if, repeat, with…)", "Hide custom attributes" and "Hide framework elements (router-view, au-viewport, au-compose, au-slot)", all off by default and stored as one JSON object under `au-devtools.tree.hide`, synced through `storage`. The sidebar has no such group, and the Elements-pane search is not affected.

#### Scenario: Group in the panel only
- **WHEN** the user opens Settings in the panel and in the Elements pane
- **THEN** the panel shows the "Hide in the tree" group with three unchecked boxes and the pane shows no such group

### Requirement: Hidden rows keep the tree usable
Framework elements are `au-viewport`, `au-compose`, `au-slot` and, for Aurelia 1, `router-view` and `compose`. A hidden row's children SHALL move up to its nearest shown ancestor, so `aria-level`, roving tabindex, keyboard and the in-place filter follow the shown rows. The tree has no synthetic view rows (the hook folds them into their parent), so there is no setting for them.

#### Scenario: Template controllers hidden [e2e]
- **WHEN** `repeat` is selected in the real DevTools panel on Aurelia 2 and the user checks "Hide template controllers"
- **THEN** no `if` or `repeat` row is left, `user-card` rows sit one `aria-level` higher, the hidden-selection note shows and the inspector still shows `repeat`

#### Scenario: Framework elements hidden [e2e]
- **WHEN** the user checks "Hide framework elements" on Aurelia 2 or Aurelia 1
- **THEN** the `au-viewport` (Aurelia 1: `router-view`) row is gone and `au-devtools.tree.hide` holds `"framework":true`

### Requirement: Selected component hidden by a tree setting
When the selected component is hidden by a tree setting, the tree SHALL show "The selected component is hidden by a tree setting." (`role=status`) above the rows and the inspector still shows it.

#### Scenario: Selection hidden
- **WHEN** an `if` row is selected and "Hide template controllers" is turned on
- **THEN** "The selected component is hidden by a tree setting." shows above the rows and the inspector still shows the `if` controller

### Requirement: Error badge
A component with recorded errors SHALL get a red "N errors" badge ("1 error" for one) after its other badges, with the title "N errors. Select to see them" ("1 error. Select to see it" for one), and "N errors" in the row's accessible name. The badge SHALL show whether or not the Timeline records and whether or not update counting is on. Badge words are not searchable.

#### Scenario: Two errors
- **WHEN** a component has two recorded errors
- **THEN** its row shows "2 errors" with the title "2 errors. Select to see them" and its accessible name contains "2 errors"

### Requirement: Error badge counts
The panel SHALL read the error badge counts with `getErrorCounts()` when the Components tab is attached, add pushed `error` events, drop them on page navigation, and drop one component's count when its inspector clears its errors.

#### Scenario: Pushed error
- **WHEN** an `error` event for component `a2` arrives
- **THEN** the row of `a2` shows "1 error" and its accessible name contains "1 error"

### Requirement: Large trees render a window of rows
When a `<tree-view>` has more than 300 visible rows, it SHALL render only the rows inside its scroll viewport plus 20 rows above and below, positioned over one `aria-hidden` spacer element whose height keeps the full scroll height. With 300 visible rows or fewer it SHALL render every visible row and no spacer. Rows hidden by the filter SHALL NOT be rendered once the tree is virtual.

#### Scenario: Large tree keeps the DOM small [e2e]
- **WHEN** the v2 fixture is opened with `?many=1000` and the real DevTools panel shows the Components tree
- **THEN** the tree contains at most 120 `role=treeitem` elements
- **AND** the scroll height equals the visible row count times the row height
- **AND** a refreshed snapshot is painted within 300 ms of arriving

#### Scenario: Small tree is unchanged [unit]
- **WHEN** the tree has 300 visible rows
- **THEN** 300 rows are rendered and there is no `.tree-spacer`

#### Scenario: Scrolling does not rebuild the rows [unit]
- **WHEN** a 2,000-row tree is scrolled ten times
- **THEN** the flat row list is not rebuilt and the rendered rows follow the scroll position

### Requirement: Off-screen rows are reachable
Selecting, revealing, Find component stepping, picker hover and keyboard moves SHALL scroll an off-screen row into view before focusing or highlighting it, through `TreeView.scrollToRow(id)`.

#### Scenario: End reaches the last row [e2e]
- **WHEN** focus is on the first row of the `?many=1000` tree and the user presses End
- **THEN** the last row (`last-item`) is rendered, in view, focused and has `tabindex="0"`

#### Scenario: Find component steps to a far match [e2e]
- **WHEN** the user types `many-item` in Find component (1,001 matches, so the tree stays virtual) and presses Shift+Enter twice
- **THEN** the last `many-item` row is rendered, in view and selected

#### Scenario: Selection from the page scrolls the tree [e2e]
- **WHEN** the user picks `last-item` on the page with the picker while the tree shows its top rows
- **THEN** its row is marked while hovered, then rendered in view and selected

### Requirement: One tab stop in a virtual tree
A virtual tree SHALL keep exactly one tabbable element. When the tabbable row is outside the rendered window, the tree body SHALL be tabbable and SHALL move focus to that row, scrolled into view, when it receives focus.

#### Scenario: Tab returns to the selected far row [e2e]
- **WHEN** the selected row is far below the viewport and the tree is scrolled to the top
- **THEN** the tree body has `tabindex="0"`, no row does, and focusing the body focuses the selected row in view

### Requirement: Tree settings and virtualisation combine
Rows removed by the "Hide in the tree" settings and by the filter SHALL reduce the row count used for the 300-row threshold and the window, and switching between plain and virtual mode SHALL keep the focused row.

#### Scenario: Hiding template controllers in a large tree [e2e]
- **WHEN** "Hide template controllers" is on with `?many=1000`
- **THEN** no `if` or `repeat` row is left, `many-item` rows move up past the hidden `if` and `repeat`, and End still reaches the last row

#### Scenario: Filter switches to plain mode [unit]
- **WHEN** the filter leaves 300 rows or fewer of a 2,000-row tree
- **THEN** the tree renders plainly with no spacer

### Requirement: Count badge names the last update
The tree's update count badge title SHALL read "Updated <n> times. Last: <expression> in <target>" when the last update is known, followed by ": <value>" when the value is known and ": <previous> → <value>" when both are, with only the names in template text around values as <expression>, "Last: <target>: <value>" when it has no readable name, and "Updated <n> times." otherwise ("time" for one).

#### Scenario: Badge title [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: value in text"

#### Scenario: Badge title with values [unit]
- **WHEN** the counts give `aui-3` 4 updates with last `{ target: 'text', expression: 'value', value: '4', previous: '3' }`
- **THEN** the row's count badge title is "Updated 4 times. Last: value in text: 3 → 4"

#### Scenario: Badge title with text around a value [unit]
- **WHEN** the last update is `{ target: 'span.title', expression: 'No. ${value}', value: '"No. 4"' }`
- **THEN** the row's count badge title ends with `Last: span.title: "No. 4"`

#### Scenario: Badge title in the panel [e2e]
- **WHEN** the user clicks + on Main Counter with the setting on
- **THEN** the counter row's "N updates" badge title names the last of its bindings that wrote, for example "Last: value in text"

### Requirement: Promise branch badge
A `promise` template controller row SHALL show its branch ("pending", "resolved", "rejected") with the title "Promise state as shown by promise.bind".

#### Scenario: Promise row [e2e]
- **WHEN** the fixture's `promise.bind` block is waiting and then resolves
- **THEN** its row shows "pending", then "resolved"

### Requirement: Badges in plain words
Template controller rows SHALL show no kind badge; a repeat SHALL show "<n> items", or "1 item"; custom attributes "attribute" (title "Custom attribute"); containerless components "no host element" (title "Renders without a host element"); components in a shadow root "shadow DOM" (title "Rendered inside a shadow root"). Tree search SHALL match the new and the old words.

#### Scenario: Badges [unit]
- **WHEN** `badgesOf` runs for a containerless component in a shadow root and for a repeat with 2 views and one with 1
- **THEN** the badges read "no host element" and "shadow DOM", "2 items" and "1 item"

### Requirement: Activating badges
A row whose activation is still running SHALL show "activating <s> s" (one decimal, updated every second) with the title "Still activating after <s> s. A lifecycle hook (binding, attaching, loading …) is waiting.", or "activating" with the title "Still activating." when the start is unknown. Promise branch badges keep "pending", "resolved" and "rejected".

#### Scenario: Activating then settled [e2e]
- **WHEN** the user clicks the fixture's "Show slow panel" and then "Finish loading"
- **THEN** `slow-panel` shows an "activating" badge, which is gone after the click

### Requirement: Still activating toggle
The Components toolbar SHALL show a toggle "Still activating (<n>)" (`aria-label` "Still activating (<n>): show only these components", `aria-pressed`) only while at least one row is activating; on, the tree SHALL show those rows and their ancestors. When the last one settles the toggle SHALL turn off and go. On Aurelia 1 it SHALL never render.

#### Scenario: Nothing activating [unit]
- **WHEN** no row is activating
- **THEN** there is no "Still activating" toggle

#### Scenario: Filter keeps ancestors [unit]
- **WHEN** the toggle is on and only `slow-panel` is activating
- **THEN** the tree shows `slow-panel` and its ancestors only

### Requirement: Component count in words
The Components status bar SHALL count custom elements as "<n> components" and custom attributes, without template controllers, as a second item ("19 components" and "4 attributes"), left out when there are none. Only rows that the tree lists without a search SHALL count, so neither router attributes that are not selected nor rows hidden by a tree setting. The tree announcement SHALL use the element count. The tree search field SHALL have the `aria-label` "Find component".

#### Scenario: Count [unit]
- **WHEN** the tree has 32 custom elements and nothing else
- **THEN** the status bar reads "32 components"

#### Scenario: Mixed tree [unit]
- **WHEN** the tree has 3 custom elements, 2 custom attributes and 1 template controller
- **THEN** the status items are "3 components" and "2 attributes"

#### Scenario: Elements only [unit]
- **WHEN** the tree has 1 custom element and 1 custom attribute
- **THEN** the status items are "1 component" and "1 attribute"

#### Scenario: Both fixtures [e2e]
- **WHEN** the Components tab shows the Aurelia 2 or the Aurelia 1 fixture
- **THEN** the status bar reads "<elements> components", followed by "<attributes> attributes" with the number of listed custom-attribute rows when there are any

#### Scenario: Hidden rows [unit]
- **WHEN** the three Hide settings are on
- **THEN** the status bar counts neither framework elements nor custom attributes

### Requirement: Unknown id waits for one more tree
For an id that is not in the current tree, `selectComponent` SHALL keep the id as the pending selection and read the tree once more. When the new tree has the id it SHALL select that row; otherwise it SHALL keep the current selection and announce "This component is no longer on the page.".

#### Scenario: Link right after a navigation [unit]
- **GIVEN** the tree snapshot does not contain `aui-9`
- **WHEN** `selectComponent('aui-9')` is called and the next tree read contains `aui-9`
- **THEN** the tree is read exactly once more and row `tree-aui-9` is `aria-selected="true"`

#### Scenario: Gone after the retry [unit]
- **WHEN** `selectComponent('aui-9')` is called and the next tree read does not contain it
- **THEN** the selected row is unchanged and the live region says "This component is no longer on the page."

#### Scenario: Timeline link after a click on User 1 [e2e]
- **WHEN** the user clicks User 1 in the app and within 100 ms activates the "Navigated to /users/1" row's component link in the Timeline
- **THEN** the Components tab selects `user-detail`

### Requirement: Selection is restored after a reload
When the inspected page loads a new document, the Components tab SHALL select the component with the same path of names (name and position among same-name siblings) as the one selected last, also in Elements, as soon as a tree with it arrives within 5 seconds, and announce "Selected <name> again after the page reloaded.". A selection by the user or another tab inside the 5 seconds SHALL end the restore. Hot module reloads and same-document navigations SHALL NOT trigger it.

#### Scenario: Same component after reload [unit]
- **GIVEN** the second `user-card` (in the `repeat` under `app`) is selected
- **WHEN** a new document is reported and the next tree has the same structure with new ids
- **THEN** the second `user-card` row is `aria-selected="true"` and the live region says "Selected user-card again after the page reloaded."

#### Scenario: User selects first [unit]
- **WHEN** the user selects a row before the path appears
- **THEN** the later tree with the path does not change the selection

#### Scenario: Reload in Chrome [e2e]
- **GIVEN** the panel shows the fixture with the second `user-card` selected
- **WHEN** the page is reloaded
- **THEN** within 5 s the selected tree row is the second `user-card` and the live region says "Selected user-card again after the page reloaded." (the new document may reuse the same ids)

#### Scenario: Late selection report [unit]
- **WHEN** DevTools reports the element it selects itself on the new document within 5 seconds after the restore, while the Aurelia panel is shown
- **THEN** the restored component stays selected

#### Scenario: Picked in Elements before the reload [unit]
- **GIVEN** the `app` row was clicked in the tree
- **WHEN** the second `user-card` is picked in Elements, no tree is read after that, and the page reloads
- **THEN** the second `user-card` is selected again and the live region says "Selected user-card again after the page reloaded."

#### Scenario: Startup of a component picked in Elements [unit]
- **GIVEN** the `app` row was clicked in the tree
- **WHEN** the second `user-card` is picked in Elements and Measure startup is pressed
- **THEN** the startup of the second `user-card` is measured, not the one of `app`

### Requirement: Selection is restored after a frame reload
When only the frame of the selected component loads a new document, the Components tab SHALL restore the selection in that frame by the rules of a page reload, with the same words, and SHALL look for the path only among the components of that frame. The 5 seconds SHALL start when the frame has its app again. A selection outside that frame and the rest of the tree SHALL stay as they are. A frame that counts as gone SHALL end the restore.

#### Scenario: Same component in the frame [unit]
- **WHEN** the frame of the selected second `user-card` loads a new document in which other components have the old ids
- **THEN** the second `user-card` of that frame is selected and the live region says "Selected user-card again after the page reloaded."

#### Scenario: Selection in the top page [unit]
- **WHEN** a frame reloads while a component of the top page is selected
- **THEN** the selection and the open rows of the top page do not change

#### Scenario: App of the frame starts late [unit]
- **WHEN** the app of the frame starts 7 seconds after the reload
- **THEN** the component is still selected again

#### Scenario: Frame gone [unit]
- **WHEN** the frame counts as gone while the restore runs
- **THEN** only "The frame of the selected component is gone." is said

#### Scenario: Iframe in Chrome [e2e]
- **WHEN** only the iframe with the selected component reloads, on both fixtures
- **THEN** the same component is selected again

### Requirement: Closest ancestor when the component is gone
When no tree within the 5 seconds has the path, the Components tab SHALL select the deepest component on the path that is still there and show above the inspector "<name> is not on the reloaded page. Selected its parent <parent>." or, for a further ancestor, "<name> is not on the reloaded page. Selected its closest ancestor <ancestor>.". The line SHALL go away on the next selection.

#### Scenario: Ancestor [unit]
- **GIVEN** `user-detail` under `app` is selected
- **WHEN** a new document is reported and no tree within 5000 ms (fake timers) contains `user-detail`
- **THEN** `app` is selected and the note reads "user-detail is not on the reloaded page. Selected its closest ancestor app." unless `app` is its parent, then "… Selected its parent app."

### Requirement: Components only switch
The panel's Components search row SHALL hold a chip "Components only" (`aria-pressed`, title "Components only: hide template controllers, custom attributes and framework elements"), as an icon only where the field would get narrower than 80 px beside its words. It SHALL be pressed when all three tree Hide settings are on; pressing or releasing it SHALL switch all three, stored in `au-devtools.tree.hide` like the Settings checkboxes. The Elements pane SHALL NOT show it.

#### Scenario: Narrow row [e2e]
- **WHEN** the search has text in a 280 px wide pane and "Components only" is pressed
- **THEN** the button stays in sight as its icon

#### Scenario: Check [unit]
- **WHEN** the user presses "Components only"
- **THEN** `au-devtools.tree.hide` is `{"templateControllers":true,"attributes":true,"framework":true}` and the chip has `aria-pressed="true"`

#### Scenario: Partly hidden [unit]
- **WHEN** only "Hide custom attributes" is on
- **THEN** "Components only" has `aria-pressed="false"`

#### Scenario: In Chrome [e2e]
- **WHEN** the user presses "Components only" on the Aurelia 2 fixture
- **THEN** no `if`, `repeat` or `au-viewport` row is left

### Requirement: Expand all and Collapse all
The Components search row SHALL hold one icon button (not while `sort:updates` is on) that is named "Expand all" while any row with children is collapsed, and "Collapse all" otherwise, with the name as its title, like the other trees. They SHALL change only which rows are expanded, without a call to the page, and announce "All rows expanded" or "All rows collapsed". When Collapse all hides the selected row, the selection SHALL move to its app root row.

#### Scenario: Expand all [unit]
- **WHEN** the user presses "Expand all"
- **THEN** every row with children has `aria-expanded="true"`, no host method was called and "All rows expanded" is announced

#### Scenario: Collapse all with a deep selection [unit]
- **WHEN** a `user-card` is selected and the user presses "Collapse all"
- **THEN** only app root rows are expanded and the app root row is selected

### Requirement: Expand all and Collapse all in the other trees
The search rows of Services, Resources, Messaging (Subscribers) and Router SHALL hold the same icon button while a row can expand, and the open Reactivity section SHALL hold one for its rows. Where nothing below the roots can collapse, Collapse all SHALL collapse the roots. In every pane the button SHALL always be visible while it applies.

#### Scenario: Flat groups [unit]
- **WHEN** only root rows have children and the user presses "Collapse all"
- **THEN** the roots are collapsed and the button reads "Expand all"

#### Scenario: Reactivity rows [unit]
- **WHEN** every Reactivity row is open and the user presses the button in the section header
- **THEN** every row is closed and the button reads "Expand all"

#### Scenario: With text [unit]
- **WHEN** the Services filter has text and the pane is wide
- **THEN** the button is still there and acts on the shown rows

### Requirement: Show a hidden selection
The note "The selected component is hidden by a tree setting." SHALL have a button "Show it" (aria-label "Show it: the selected component in the tree"). Pressing it SHALL turn off only the Hide settings that hide the selected row (a kind setting and the name rule when both match) and focus that row.

#### Scenario: Hidden repeat [unit]
- **GIVEN** `repeat` is selected and template controllers, custom attributes and framework elements are hidden
- **WHEN** the user presses "Show it"
- **THEN** `templateControllers` is false, the two other flags are still true and row `repeat` is focused

### Requirement: Aurelia 1 template controller rows and shadow badge
On Aurelia 1 the Components tree SHALL show template-controller rows and the "shadow DOM" badge as on Aurelia 2, with the same Hide settings and defaults.

#### Scenario: v1 fixture rows [e2e]
- **WHEN** the v1 fixture is open in real DevTools
- **THEN** the tree shows `repeat` with two `user-card` rows under it and `if` with `toggled-panel` under it, and `shadow-child` carries the "shadow DOM" badge while `shadow-card` does not

#### Scenario: Components only on v1 [e2e]
- **WHEN** the user turns on "Components only" on the v1 fixture
- **THEN** the `repeat` and `if` rows are gone and the `user-card` rows are shown under `app`

### Requirement: Reload note is announced
When the Components tab shows the "<name> is not on the reloaded page. …" note, it SHALL announce the same text once through the shared live region, and the visible note SHALL NOT be a live region of its own.

#### Scenario: Note announced [unit]
- **WHEN** the note "counter is not on the reloaded page. Selected its parent app." is shown
- **THEN** the announcer received that text once and the rendered note has no `role` attribute

### Requirement: No detached notice while a reload restore runs
While the Components tab is still looking for the selected component after a page reload, it SHALL NOT show "This component is no longer on the page." and SHALL show the inspector note "Finding <name> on the reloaded page…" with the selected component's name. When the restore ends without the component or any ancestor, the tab SHALL drop the earlier tree choice and show the shell's selection, so no "This component is no longer on the page." notice names an id from the earlier page.

#### Scenario: Reload with a selection [unit]
- **WHEN** `user-card` is selected, the page reloads and the first snapshot does not contain it yet
- **THEN** the tab shows "Finding user-card on the reloaded page…" and no "This component is no longer on the page."

#### Scenario: Restore finds the component [unit]
- **WHEN** a later snapshot within the restore time contains `user-card`
- **THEN** `user-card` is selected and neither note is shown

#### Scenario: Restore gives up [unit]
- **WHEN** the restore time passes without `user-card` or an ancestor
- **THEN** the finding note is gone, the earlier tree choice is dropped and "This component is no longer on the page." is not announced

### Requirement: Rows re-measured when their size changes
A virtual list (the component tree and the Timeline) SHALL re-measure its row height when a rendered row changes size, such as after a font size or zoom change, and SHALL recompute its window and spacer with the new height.

#### Scenario: Font size change [unit]
- **WHEN** a rendered row's height changes from 20 px to 24 px
- **THEN** the spacer height becomes the visible row count times 24

### Requirement: Failed activation keeps its row
A component shown after the panel opened SHALL get its Components row within one tree refresh even when one of its activation hooks throws, as it does when it is already shown when the panel opens. The Components tab SHALL read the tree once more when a pushed error names a component that has no row.

#### Scenario: Error for a component without a row [unit]
- **WHEN** a pushed error names a component id the tree does not hold
- **THEN** the tab reads the tree once after the tree-changed debounce; an error for a shown component reads nothing

#### Scenario: Widget broken after the panel opened [e2e]
- **WHEN** Break widget is checked as soon as the panel app runs, in each of 25 fresh panels on the v2 fixture (Throw in attached in 5 on the v1 fixture)
- **THEN** every panel shows the component's row with its error badge within 3 s of the tree showing

### Requirement: Aurelia 1 rows after the panel opens and after navigation
On an Aurelia 1 app, a component that exists when the panel opens, or that a router navigation creates after it opened, SHALL have its Components row within one tree refresh after the tree first shows, also when the app record appears after the panel's first tree read.

#### Scenario: Panel opened on a routed page [e2e]
- **WHEN** 25 fresh panels are opened on the Aurelia 1 fixture's `/about` (opt-in loop, `ROW_LOOP=1`)
- **THEN** every panel shows the `message-log` row within 3 s of the tree showing

#### Scenario: Row wait names its cause [e2e]
- **WHEN** an e2e wait for a component row times out
- **THEN** the test output holds the hook's tree ids and names, the app record versions and the tree-changed count before the test fails

### Requirement: First tree read on open retries
When the Components tab's first tree read after it opens gets no answer (no hook yet) or no app, the tab SHALL read the tree again every 500 ms, up to 20 reads, and stop at the first read that answers with an app, on Aurelia 1 and Aurelia 2; it SHALL show the error or empty state only after the last read.

#### Scenario: Hook answers on the second read [unit]
- **WHEN** the first `getComponentTreeV2` answers `null` and the second answers one app with a `counter` row
- **THEN** after 500 ms the tree shows the `counter` row and no error is shown

#### Scenario: Page without Aurelia [unit]
- **WHEN** every read answers with no app
- **THEN** the tab reads 21 times in total and then shows its empty state, and reads no more

#### Scenario: Answer on the first read [unit]
- **WHEN** the first read answers with an app
- **THEN** no further read is scheduled

#### Scenario: Panel opened before the hook answers [e2e]
- **WHEN** 25 fresh panels are opened on the Aurelia 1 fixture as the page navigates (opt-in loop, `ROW_LOOP=1`)
- **THEN** every panel shows the `counter` row within 3 s of the hook answering

### Requirement: Starred components
The inspector header SHALL offer a Star toggle (`aria-pressed`, accessible name "Star <name>", title "Star every <name> on this site" / "Unstar every <name> on this site") in the panel and the Elements pane; stars SHALL be kept per inspected origin and component name in the extension's local storage, at most 200; every tree row of a starred component SHALL carry a ★ badge with the word "starred".

#### Scenario: Toggle and badge [unit]
- **WHEN** the user presses Star on `user-card`
- **THEN** the button's `aria-pressed` is true, the store for the origin holds `user-card`, and `user-card` rows carry the starred badge

#### Scenario: Cap [unit]
- **WHEN** a 201st name is starred
- **THEN** the oldest name is dropped

#### Scenario: Stars survive reopening DevTools [e2e]
- **WHEN** the user stars `user-card` on either fixture, closes and reopens DevTools and searches `is:starred`
- **THEN** only `user-card` rows (and their ancestors) are shown

### Requirement: Components search qualifiers
The Components search SHALL read `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `has:dirty`, `is:updated` and, outside regex mode, `-word` (exclude rows whose label or badge words match) as separate words, combined with the text search by AND, in one pass over the rows; an unknown `is:`/`has:` word SHALL show "Unknown filter <word>".

#### Scenario: Parser [unit]
- **WHEN** the search text is `is:starred -compose user`
- **THEN** the query has the qualifier `is:starred`, the exclusion `compose` and the text `user`

#### Scenario: Errors and updates [unit]
- **WHEN** the search is `has:errors`, then `is:updated`
- **THEN** only rows with an error badge, then only rows with an update count, match

#### Scenario: Exclusion keeps matching children [unit]
- **WHEN** the search is `-au-compose user`
- **THEN** `au-compose` rows are not matches but stay visible as ancestors of matching `user-card` rows

#### Scenario: Unknown qualifier [unit]
- **WHEN** the search is `is:foo`
- **THEN** "Unknown filter is:foo" is shown

#### Scenario: Errors in real DevTools [e2e]
- **WHEN** the user breaks `broken-widget` on the Aurelia 2 fixture and searches `has:errors`
- **THEN** the `broken-widget` row is a match

### Requirement: Search cost stays flat
Repeating a Components search in one panel SHALL NOT get slower or keep more memory with each search; a tree with more rows than the virtual threshold (300) SHALL render only its shown rows while a search hides the others, and what matches, the order of matches and keyboard steps SHALL NOT change.

#### Scenario: Seven searches [e2e]
- **WHEN** the user sets the same search seven times on the v2 fixture's `?many=1000` page in one panel
- **THEN** the median of searches 5 to 7 is at most twice the median of searches 1 to 3 plus 10 ms, and the median search takes under 60 ms (the starting commit took 258 ms or more)

#### Scenario: Only shown rows rendered [unit]
- **WHEN** a 2 000-node tree view gets 20 search changes and then a search that shows 12 rows
- **THEN** exactly those 12 rows are rendered and the 11 matches are counted

#### Scenario: Rendered rows keep their names [unit]
- **WHEN** a search matches a row that is then scrolled into the rendered window
- **THEN** the row has its `mark` around the match and its full `aria-label`

### Requirement: Show hidden (cached) components setting
The panel's Settings "Components" group SHALL have, after "Hide in the tree", a checkbox "Show hidden (cached) components", off by default, stored as a boolean under `au-devtools.tree.cached` and kept across sessions; the Elements pane SHALL have no such setting.

#### Scenario: Default and stored [unit]
- **WHEN** the panel opens Settings with no stored value and the user checks the box
- **THEN** the box was unchecked and `au-devtools.tree.cached` holds `true`

### Requirement: Cached rows
While the setting is on, the Components tree SHALL show each cached component as a muted row (class `inactive`) with the badge word "cached" and an accessible name ending ", cached", under the template controller that keeps it, with no hover overlay and no Reveal in Elements.

#### Scenario: Muted row [unit]
- **WHEN** the tree renders a node with `inactive: true`
- **THEN** the row has class `inactive`, the "cached" badge and an `aria-label` ending ", cached"

#### Scenario: Aurelia 1 toggled panel [e2e]
- **WHEN** the setting is on and the user clicks Toggle Panel on the Aurelia 1 fixture
- **THEN** `toggled-panel` stays as a muted cached row under its `if`, selecting it shows the read-only inspector with the "Hidden by if" note, and it turns into a normal row when toggled back

#### Scenario: Aurelia 2 toggled panel and no cache [e2e]
- **WHEN** the setting is on and the user hides `toggled-panel` on the Aurelia 2 fixture
- **THEN** it stays as a muted cached row, and `home-page`'s `leaky-panel` (`cache: false`) never shows as cached

### Requirement: is:cached qualifier
The Components search SHALL read `is:cached` as a qualifier matching only cached rows, combined with the other qualifiers and the text by AND.

#### Scenario: Only cached rows [unit]
- **WHEN** the search text is `is:cached` and the tree has one cached row
- **THEN** only that row and its ancestors are shown

### Requirement: Cached switch and promise branches
With "Show hidden (cached) components" on, a component in an inactive `switch` case or `promise` branch view that Aurelia keeps SHALL show as a muted cached row, as an inactive `if` view does.

#### Scenario: Inactive switch case [e2e]
- **WHEN** the setting is on and the Aurelia 2 fixture's `switch` moves to another case
- **THEN** a component of the case it left shows as a cached row, if Aurelia kept that view

### Requirement: Row label with the written tag
A tree row whose node has a `tag` SHALL show the tag as its name and "as <registered name>" muted after it, and its accessible name SHALL read both.

#### Scenario: Label parts [unit]
- **WHEN** a node has `name` "user-card" and `tag` "person-card"
- **THEN** the row reads "person-card as user-card" with "as user-card" muted and its `aria-label` is "person-card, registered as user-card"

#### Scenario: Aurelia 1 row [e2e]
- **WHEN** the Aurelia 1 fixture renders an element required as `person-card`
- **THEN** its Components row reads "person-card as user-card"

#### Scenario: Aurelia 2 row [e2e]
- **WHEN** the Aurelia 2 fixture renders `role-chip` imported as `team-chip`
- **THEN** its Components row reads "team-chip as role-chip" and a plain `role-chip` row reads "role-chip"

### Requirement: Search matches the written tag
Components search, Find and the `-word` qualifier SHALL match a row by its tag or its registered name; Find marks the tag when the tag matched.

#### Scenario: Either name [unit]
- **WHEN** the user searches "person-card" or "user-card", or leaves out `-person-card` or `-user-card`
- **THEN** the row matches both searches and both words leave it out

#### Scenario: Search selects it [e2e]
- **WHEN** the user searches the written tag on the Aurelia 1 fixture
- **THEN** the row is found and can be selected

### Requirement: Rows hidden by the name rule
While the name rule is on and valid, a row whose name or written tag matches SHALL be hidden like the other tree settings, its children moved up to the nearest shown row; the "hidden by a tree setting" note's Show it SHALL turn the rule off and keep its text.

#### Scenario: Rule hides and moves children up [unit]
- **WHEN** the rule `^ux-` is on and `ux-card` has a child `user-card`
- **THEN** `ux-card` is hidden and `user-card` shows under `ux-card`'s parent

#### Scenario: Written tag [unit]
- **WHEN** the rule `person` is on and a `user-card` row is written as `<ux-person>`
- **THEN** that row is hidden

#### Scenario: Components only keeps the rule [unit]
- **WHEN** the rule is on and the user ticks or clears Components only
- **THEN** the rule's text and its on/off state are unchanged

#### Scenario: Rule off or invalid [unit]
- **WHEN** the rule is off, or its text is not a valid expression
- **THEN** no row is hidden by it

#### Scenario: Show it [unit]
- **WHEN** the selected component is hidden by the rule and the user presses Show it
- **THEN** the rule is off, its text is kept and the row shows

#### Scenario: Aurelia 2 rule [e2e]
- **WHEN** the user sets the rule to a fixture element's name on the Aurelia 2 fixture
- **THEN** the row is gone, its children sit under its parent, and selecting it from the Elements pane then Show it brings it back

#### Scenario: Aurelia 1 rule [e2e]
- **WHEN** the user sets the rule to a fixture element's name on the Aurelia 1 fixture
- **THEN** the row is gone and its children sit under its parent

### Requirement: Find marks the registered name
When a component row matches the Find or search text only in its muted registered-name part, the tree SHALL mark the matched text inside that part as it marks a match in the label.

#### Scenario: Match only on the registered name [unit]
- **WHEN** the row "person-card as user-card" is searched for `user-card`
- **THEN** the row matches, the label has no mark and the registered-name part marks "user-card"

#### Scenario: Aurelia 1 row [e2e]
- **WHEN** on the v1 fixture the user types `user-card` into Find in Components
- **THEN** the `person-card as user-card` row shows "user-card" marked in its registered-name part

### Requirement: Star key with the written tag
A star SHALL be kept under "tag (name)" for a component written under another tag and under its name otherwise, so that starring one does not star the other; stars saved as plain names SHALL keep marking the rows whose written tag is that name.

#### Scenario: Star on a written tag [unit]
- **WHEN** the user stars the selected `person-card (user-card)` row
- **THEN** the stored key is "person-card (user-card)", that row shows the star and a plain `user-card` row does not

#### Scenario: Stored plain star [unit]
- **WHEN** the stored stars hold `user-card`
- **THEN** plain `user-card` rows show the star and a `person-card (user-card)` row does not

#### Scenario: Aurelia 1 star [e2e]
- **WHEN** on the v1 fixture the user stars `person-card` from the inspector header
- **THEN** `is:starred` lists the `person-card (user-card)` row and no plain `user-card` row

### Requirement: Most updated order
The Components search SHALL accept the qualifier `sort:updates`, which lists the rows that pass the rest of the search and have an update count as a flat list ordered by count, highest first (ties in tree order), and leaves out rows without a count; the unknown-filter message SHALL name it.

#### Scenario: Ordered flat [unit]
- **WHEN** rows `a`, `b` and `c` have update counts 1, 7 and 3 and the search is `sort:updates`
- **THEN** the tree shows `b`, `c`, `a`, all at the first level, each counted as a match

#### Scenario: Rows without updates left out [unit]
- **WHEN** the search is `is:updated sort:updates` or `sort:updates` and row `d` has no count
- **THEN** `d` is not listed

#### Scenario: Most updated first [e2e]
- **WHEN** on the v2 fixture with Track updates on the user clicks the counter 5 times and searches `sort:updates`
- **THEN** the first row is the counter component

#### Scenario: Aurelia 1 most updated first [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the first row is the counter component

### Requirement: Forced badge
While a template controller is forced from the inspector, its tree row SHALL show the badge "forced" with the title "Branch forced by Aurelia DevTools; Restore in the inspector", and the badge SHALL go when the controller is restored.

#### Scenario: Badge follows the force [unit]
- **WHEN** an `if` row is forced and then restored
- **THEN** the row shows "forced" while forced and no "forced" badge after Restore

### Requirement: Tree selection follows the inspected component
The Components tab's tree highlight, breadcrumb and Select parent SHALL name the component the inspector shows. A tree choice SHALL NOT outlive a later selection of another component (Elements pick, custom-attribute row) or a reload after which the earlier component was not restored.

#### Scenario: Elements pick after a tree choice [unit]
- **WHEN** `counter` is chosen in the tree and then `user-card` is selected through the shell
- **THEN** the selected tree row is `user-card` and the breadcrumb ends with its parent

#### Scenario: Reload with nothing restored [unit]
- **WHEN** `aui-5` is chosen in the tree, the page reloads and the restore finds no matching component
- **THEN** no tree row is selected because of `aui-5`

#### Scenario: Shell selection after a tree choice [unit]
- **WHEN** `panel` is chosen in the tree and the shell then selects a custom attribute `tooltip` before or after it caught up with `panel`
- **THEN** the tab's selected key is `tooltip`

#### Scenario: Elements pick of the earlier element after a tree choice [unit, e2e]
- **WHEN** the first `user-card` is picked in Elements, the second is chosen in the tree and the first is then picked in Elements again
- **THEN** the selected tree row is the first `user-card`

#### Scenario: Reload forgets the panel's selection [unit]
- **WHEN** the inspected page navigates
- **THEN** the panel's shell selection is empty, so a restore that finds nothing shows no component from the earlier page

### Requirement: The last tree choice wins
When components are chosen in quick succession, the inspector SHALL show the last one chosen; an answer for an earlier choice that arrives later SHALL be dropped.

#### Scenario: First answer last [unit]
- **WHEN** `aui-1` and then `aui-2` are selected by key and the `aui-2` answer arrives before the `aui-1` answer
- **THEN** `onElementPicked` is called once, with `aui-2`

### Requirement: Known parents stay bounded
The Components tab SHALL remember parents only for the components of the current tree and for the ancestor chain of the selected component, and SHALL forget all of them when the page navigates. "This component is no longer on the page." and "Select parent" SHALL work as before.

#### Scenario: Old components are forgotten [unit]
- **WHEN** 50 trees each with 100 new component ids are applied and none of them is selected
- **THEN** the tab knows at most the parents of the last tree

#### Scenario: Detached selection keeps its chain [unit]
- **GIVEN** `user-detail` under `app` is selected
- **WHEN** a tree without `user-detail` is applied and the user activates "Select parent"
- **THEN** `app` is selected

#### Scenario: Navigation [unit]
- **WHEN** the page navigates
- **THEN** no parent of the old page is known and an `aui-3` of the new page is never reported as detached because of the old page

### Requirement: Frame rows
Each iframe with an Aurelia app and a distinct URL SHALL show as a row "iframe <host/path>" (title the full URL, badge with its Aurelia version) after the children of the component that renders the iframe, or at the end of the top level when no owner is found. At most 8 frame rows SHALL be listed, then "<n> more frames not listed". Frames DevTools cannot evaluate SHALL show "(cannot inspect)" and not expand. Frame rows SHALL start collapsed, except when the top frame has no app.

#### Scenario: Owner placement [unit]
- **GIVEN** `getFrameHosts()` reports the iframe `http://localhost:4174/` inside component `aui-2`
- **WHEN** the tree renders
- **THEN** the row "iframe localhost:4174/" is the last child of `aui-2`

#### Scenario: Lazy read [unit]
- **WHEN** a frame row is collapsed
- **THEN** no tree is read in that frame; expanding it reads it once and shows its components

#### Scenario: Top frame without an app [e2e]
- **WHEN** the panel opens on `frames-v1.html`, then on `frames.html`
- **THEN** the frame rows are expanded and show the iframe apps' components

### Requirement: Selected frame row
A selected frame row SHALL show "This row is an iframe. Expand it to see its app." in place of the inspector and select no component. Selecting the row "<n> more frames not listed" SHALL hide the inspector, select no component and say "The tree lists the first 8 frames only."

#### Scenario: Frame row selected [unit]
- **WHEN** the user selects the row "iframe localhost:4173/"
- **THEN** the inspector area shows "This row is an iframe. Expand it to see its app." and no component is selected

#### Scenario: More-frames row selected [unit]
- **WHEN** the user selects the row "2 more frames not listed"
- **THEN** the inspector area shows "The tree lists the first 8 frames only." and no component is selected

### Requirement: Components in frames
Selecting a component inside a frame row SHALL inspect it in its frame (inspector, editing, hover highlight, Reveal in Elements, console references) without mounting the Components tab again. Rows inside a frame SHALL have the key `aui-N@<frame URL>`; top-frame keys SHALL stay `aui-N`.

#### Scenario: Inspect the iframe app
- **WHEN** the user expands the same-origin iframe's row on `frames.html` and selects `counter`
- **THEN** the inspector shows `counter`, editing `value` updates the iframe, hovering its row highlights it inside the iframe, and the toolbar shows "App in localhost:4192/"

#### Scenario: Cross-origin iframe
- **WHEN** the user expands the cross-origin iframe's row and selects a component
- **THEN** the hook is installed in that frame and the inspector shows the component

#### Scenario: Same ids in two frames [unit]
- **WHEN** the top frame and an iframe both have `aui-3`
- **THEN** the rows have the keys `aui-3` and `aui-3@http://localhost:4173/` and selecting either inspects the right component

### Requirement: Other tabs follow the selected frame
The tabs other than Components SHALL follow the frame of the selected component, mounting again when it changes. While that frame is not the top frame the toolbar SHALL show "App in <host/path>" (title the full URL), and a change SHALL be announced as "Other tabs now show the app in <host/path>." ("... in the top frame." back in the top frame). When the top frame has no app, the other tabs SHALL follow the first iframe app.

#### Scenario: Other tabs follow [unit]
- **WHEN** a component in `http://localhost:4174/` is selected after one in the top frame
- **THEN** every tab except Components mounts again against that frame and the announcement is made

### Requirement: Latest tree read wins
The Components tab SHALL apply only the answer of the latest tree read it started; an answer that arrives after a later read started SHALL be dropped. A new frame list SHALL start a tree read only when the listed frame rows change, so a page without iframes reads its tree only on tree changes and the navigation retries.

#### Scenario: Earlier answer arrives last [unit]
- **GIVEN** a reload restore of the second `user-card` is running
- **WHEN** a tree read with only the first `user-card` answers after a later read with both, which finished the restore
- **THEN** the second `user-card` row stays `aria-selected="true"`

#### Scenario: Top frame entry changes [unit]
- **WHEN** the frame list of a page without iframes changes only in the top frame's title or app count
- **THEN** no tree read starts and no pending tree read is moved earlier

#### Scenario: Reload in Chrome, repeated [e2e]
- **WHEN** `keep-selection-devtools` "a reload keeps the second user-card selected" runs 30 times on each fixture
- **THEN** it passes 30 of 30

### Requirement: Click on the previous page's tree
From a new document until the first tree of that document is applied, a row click SHALL replace the reload restore's path with the clicked row's path instead of ending the restore, and the first new tree with that path SHALL select it as the reload restore does ("Selected <name> again after the page reloaded."). A click on a row of the new tree SHALL end the restore.

#### Scenario: Click before the new tree [unit]
- **GIVEN** the page reloaded and the tree still shows the previous document's rows
- **WHEN** the user clicks the `user-card` row and the new tree arrives with new ids
- **THEN** the new `user-card` row is `aria-selected="true"` and no reload note is shown

#### Scenario: First click after a navigation in Chrome [e2e]
- **WHEN** `site-access-devtools` clicks the component row once right after the navigation, 16 times
- **THEN** the inspector shows that component each time

### Requirement: No tree announcement after an own edit
The Components tab SHALL NOT announce "Tree updated, N components." for a component count change within 1 s after the panel wrote a value; later count changes SHALL be announced as before.

#### Scenario: Edit changes the count [unit]
- **WHEN** the panel writes a value and the tree count changes 300 ms later
- **THEN** nothing is announced

#### Scenario: Later change [unit]
- **WHEN** the tree count changes 1.5 s after the last write
- **THEN** "Tree updated, N components." is announced

### Requirement: Hiding the tab cancels a scheduled tree read
When the Components tab or the panel is hidden while a tree read is scheduled, the tab SHALL cancel that read and mark the tree out of date, so it is read once when shown again. A navigation retry after a page load keeps running.

#### Scenario: Reload scheduled before hiding [unit]
- **WHEN** a `tree-changed` push arrives and the user shows another tab within 100 ms
- **THEN** no tree read happens while the other tab is shown and exactly one happens when Components is shown again

### Requirement: Quick hide and show keeps the row
A component hidden and shown again by a template controller SHALL have its row in the tree after the show, however close together the two changes are.

#### Scenario: Quick hide and show [e2e]
- **WHEN** the selected `toggled-panel` is hidden and shown again on both fixtures
- **THEN** its row is in the tree and selected within 5 s in 10 of 10 runs

### Requirement: No-match text names the filter syntax
When the Components search matches nothing, the empty state SHALL read `No components match "<filter>". Try is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word.` with Clear search.

#### Scenario: No match [unit]
- **WHEN** the search is `zzz` and nothing matches
- **THEN** the empty state contains "has:errors" and a Clear search button

### Requirement: Tree indent
Every `tree-view` row SHALL indent 12 px per level.

#### Scenario: Level 3 [unit]
- **WHEN** a tree renders a row at level 3
- **THEN** its left padding is 28 px

### Requirement: Warning badge
A component with recorded Aurelia warnings SHALL get a "N warnings" badge ("1 warning" for one) in the warning colour after its error badge, titled "N Aurelia warnings recorded by the Timeline" ("1 Aurelia warning recorded by the Timeline"), with "N warnings" in the row's accessible name. Counts SHALL be read with `getWarningCounts()` when the Components tab attaches, follow pushed Timeline warning rows, and be dropped on Timeline Clear and page navigation. Badge words are not searchable.

#### Scenario: Two warnings [unit]
- **WHEN** a pushed `warnings` row for component `a2` has `count: 2`
- **THEN** the row of `a2` shows "2 warnings" with that title and its accessible name contains "2 warnings"

#### Scenario: Repeat raises the count [unit]
- **WHEN** the same row id is pushed again with `count: 3`
- **THEN** the badge reads "3 warnings", not "5 warnings"

#### Scenario: Timeline Clear [unit]
- **WHEN** the user clears the Timeline
- **THEN** no row shows a warning badge

#### Scenario: Warning badge in Chrome [e2e]
- **WHEN** the Timeline records on the v2 and v1 fixtures and the user presses "Warn twice", then opens Components
- **THEN** the `app` row shows "2 warnings"

### Requirement: Component search ignores case and hyphens
The Components search, Find, the `-word` exclusion and the Elements pane's Find component SHALL use one component-name matcher that ignores case and hyphens in the query and the name, so `UserCard` finds `<user-card>`. It SHALL match the written tag, the registered name and badge words, and mark the matched characters of the label. Regex mode SHALL NOT fold. Other tree filters SHALL keep plain matching. Aurelia 1 and 2.

#### Scenario: Class name finds the element [unit]
- **WHEN** the user searches `UserCard`, `userCard` or `user-card` in Components
- **THEN** the `user-card` rows match and the `<mark>` covers all of `user-card`

#### Scenario: Exclusion folds too [unit]
- **WHEN** the user searches `-UserCard`
- **THEN** the `user-card` rows are left out

#### Scenario: Regex unchanged [unit]
- **WHEN** regex is on and the user searches `UserCard`
- **THEN** `user-card` does not match

#### Scenario: Elements pane uses the same matcher [unit]
- **WHEN** the Elements pane's Find component searches `PersonCard` and the tree holds a component named `user-card` written as `person-card`
- **THEN** that component is listed, and the results are the first 20 matches in tree order

#### Scenario: Class name in Chrome [e2e]
- **WHEN** the user types `UserCard` in the Components search and in the Elements pane's Find component, on both fixtures
- **THEN** both list `user-card`

### Requirement: File search word
The Components search SHALL read `file:<text>` as a qualifier that keeps rows whose component name is the file name of a page source-map source whose path contains `<text>` (case-insensitive, `\` read as `/`), combined with the other words by AND, on Aurelia 1 and 2. For a source whose file name is `index`, the folder name SHALL stand for the file name. The Unknown filter and no-match hints SHALL name `file:<path>`.

#### Scenario: Folder [unit]
- **WHEN** the map sources are `src/users/user-card.ts` and `src/app.ts` and the search is `file:users/`
- **THEN** `user-card` rows match and `app` does not

#### Scenario: Pascal file name [unit]
- **WHEN** the map source is `src/users/UserCard.ts` and the search is `file:users`
- **THEN** `user-card` rows match

#### Scenario: Index file in a component folder [unit]
- **WHEN** the map sources are `src/components/user-card/index.ts` and `src/app.ts` and the search is `file:components/`
- **THEN** `user-card` rows match and `app` does not

#### Scenario: File word in Chrome [e2e]
- **WHEN** on both fixtures the user types `file:` followed by the folder of one fixture component in the Components Find component box
- **THEN** that component's row matches and the root does not

### Requirement: File search reads the source maps once
The source maps SHALL be read on the first `file:` word and kept until the page reloads; while they load the search SHALL show its busy state. With no source map on the page the search SHALL say "file: needs source maps; none were found on this page.".

#### Scenario: Read once [unit]
- **WHEN** the search is `file:a`, then `file:ab`
- **THEN** the maps are read once

#### Scenario: No maps [unit]
- **WHEN** no source map loads and the search is `file:users`
- **THEN** "file: needs source maps; none were found on this page." is shown

### Requirement: Star title says its scope
The Star toggle's title SHALL read "Star every <name> on this site" or "Unstar every <name> on this site"; its accessible name SHALL stay "Star <name>".

#### Scenario: Title [unit]
- **WHEN** `user-card` is selected and not starred
- **THEN** the Star title reads "Star every user-card on this site" and the accessible name "Star user-card"

### Requirement: has:warnings qualifier
`has:warnings` SHALL match rows with the warnings badge. When it matches nothing, the no-match line SHALL end "Warnings are counted only while the Timeline records them."

#### Scenario: Warnings [unit]
- **WHEN** the search is `has:warnings` and one row has a "2 warnings" badge
- **THEN** only that row matches

#### Scenario: No warnings recorded [unit]
- **WHEN** the search is `has:warnings` and no row has a warnings badge
- **THEN** the no-match line ends "Warnings are counted only while the Timeline records them."

### Requirement: has:dirty qualifier
`has:dirty` in Find component SHALL match the components with a property that Aurelia polls (dirty checking), on Aurelia 1 and 2. The page SHALL be read only while the word is in the field: once when it is typed and after tree changes, in the top frame and in every expanded iframe. No getter SHALL run for it. When no component has such a property, the line SHALL say "No component has a dirty-checked property."

#### Scenario: Polled getter [unit]
- **WHEN** one of three components has a dirty-checked getter and the search is `has:dirty`
- **THEN** only that row matches

#### Scenario: Without the word [unit]
- **WHEN** the tree changes while the search is `user`
- **THEN** the hook call is not made

#### Scenario: Nothing polled [unit]
- **WHEN** the search is `has:dirty` and no component has a dirty-checked property
- **THEN** the line says "No component has a dirty-checked property."; with `has:dirty zzz` and a component that has one, the usual no-match line stays

#### Scenario: Page not readable [unit]
- **WHEN** the search is `has:dirty` and no frame answers
- **THEN** the line says "Could not read which components have a dirty-checked property."

#### Scenario: Names the inspector does not mark [unit]
- **WHEN** only a property whose name starts with `$` or `_` is polled
- **THEN** its component does not match

#### Scenario: Both fixtures [e2e]
- **WHEN** the user types `has:dirty` on the Aurelia 1 fixture and on the Aurelia 2 fixture
- **THEN** the matches are the components whose inspector marks a dirty-checked property

### Requirement: One search hint list
The search title, the unknown-filter line and the no-match line SHALL list the same search words, taken from one list.

#### Scenario: One hint list [unit]
- **WHEN** the search title, the line for `is:foo` and the no-match line for `zzz` are read
- **THEN** each lists `is:starred`, `is:activating`, `is:cached`, `has:errors`, `has:warnings`, `has:dirty`, `is:updated`, `sort:updates`, `file:<path>` and `-word`

### Requirement: No Expand toggle in the flat list
While the search holds `sort:updates`, the Components search row SHALL NOT render the Expand all / Collapse all button.

#### Scenario: Sorted by updates [unit]
- **WHEN** the search is `sort:updates`
- **THEN** there is no "Expand all" or "Collapse all" button, and it returns when the word is removed

### Requirement: Registered name words
A tree row and the inspector header of a component written under another tag SHALL show the registered name as "as <name>" after the written name, muted, not in parentheses. Stored star keys SHALL keep their format.

#### Scenario: Written tag [unit]
- **WHEN** a node has `name` "user-card" and `tag` "person-card"
- **THEN** its row reads "person-card" then "as user-card", and starring it stores the key `person-card (user-card)`

### Requirement: Host tag on attribute rows
A custom attribute row in the component tree SHALL read `<host tag>[<attribute name>]`, for example `a[load]`, on Aurelia 1 and Aurelia 2. Template controllers SHALL keep their label. Search SHALL find the row by the attribute name alone and by the shown text. Stars and the selection after a reload SHALL keep using the attribute name. Without a known host tag the row SHALL show the attribute name.

#### Scenario: Attribute on a link [unit]
- **WHEN** the tree holds the attribute `load` on an `a` element
- **THEN** its row reads `a[load]`, and the searches `load` and `a[load]` both find it

#### Scenario: Template controller [unit]
- **WHEN** the tree holds an `if`
- **THEN** its row has no brackets

#### Scenario: Both fixtures [e2e]
- **WHEN** the tree is shown on both fixtures
- **THEN** each custom attribute row names the tag it stands on in the template

### Requirement: Condition behind if and switch
An `if` row, and on Aurelia 2 a `switch` row, SHALL show its condition muted behind the name, cut to the row with the whole text of the snapshot in the title and the accessible name. Badges SHALL keep their room. The component search SHALL NOT match it.

#### Scenario: Fixture [e2e]
- **WHEN** the Components tree shows the `if` around `toggled-panel`
- **THEN** its row reads "if" and "showPanel", with the title and accessible name "if, showPanel", on both Aurelia versions

#### Scenario: Narrow [unit]
- **WHEN** the condition is longer than the row
- **THEN** it is cut and the title holds all of it

### Requirement: Router attributes stay out of the tree
The tree SHALL leave out the router's own link attributes (`href` and `load` on Aurelia 2, `route-href` on Aurelia 1, by the version of the frame), except while the search matches one or one is selected. No setting SHALL exist for it, and no note SHALL speak of one. Template controllers and all other custom attributes SHALL stay. The agent tools SHALL still list them, the command palette once something is typed. An app's own attribute with such a name is left out too: the tree knows only names.

#### Scenario: First open [e2e]
- **WHEN** the panel opens on the Aurelia 2 or the Aurelia 1 fixture
- **THEN** no row reads `a[href]`, `a[load]` or `a[route-href]`

#### Scenario: Search [unit]
- **WHEN** the user searches `href`
- **THEN** the `a[href]` rows are matches

#### Scenario: Selected on the page [unit]
- **WHEN** a link with such an attribute is selected from outside the tree
- **THEN** its row is shown and no note about a tree setting appears

#### Scenario: Row in a closed parent [unit]
- **WHEN** a link in the panel selects such an attribute whose parent row is closed
- **THEN** the parent opens and the attribute's row has the focus

#### Scenario: Own attribute [unit]
- **WHEN** a component's template uses the app's attribute `tooltip`
- **THEN** its row is listed

### Requirement: Item text behind a repeated component
A row whose component has an item text SHALL show it muted behind the name, in the title and the accessible name, and badges SHALL keep their room. The tree search and the command palette SHALL find the row by it. The panel SHALL ask for the texts after it has listed the rows, only in frames whose tree repeats a component, and SHALL keep the texts it has until the answer arrives.

#### Scenario: User list [e2e]
- **WHEN** the tree shows the repeated `user-card` rows of either fixture
- **THEN** they read "John Doe" and "Jane Smith" behind the name, and nothing once Hide values holds `name`

#### Scenario: Search [unit]
- **WHEN** the user searches "john"
- **THEN** the row `user-card` with "John Doe" is a match

#### Scenario: Command palette [e2e]
- **WHEN** the user presses Ctrl+K and types "john"
- **THEN** the row `user-card` is listed with "John Doe" in its detail

### Requirement: Mark of a dialog row
The row of a component that a dialog shows SHALL have the muted word "dialog" beside its name. Its children SHALL NOT have it.

#### Scenario: Dialog row [unit]
- **WHEN** the snapshot holds `fixture-dialog` with `dialog: true`
- **THEN** its row shows the muted word "dialog", and the accessible name holds it

### Requirement: Template controllers are quiet
In the Components tree the names of template controllers and `au-slot` SHALL have the grey of their condition; components and attributes keep their colour, and the selected row keeps its accent. No row SHALL be hidden or marked by this.

#### Scenario: Colours [unit]
- **WHEN** the tree shows `counter` below `if`
- **THEN** the row of `if` has the class of the quiet name and `counter` has not

### Requirement: The only match is selected
When Find component has exactly one match and no component is selected, the match SHALL be selected as by Enter ("1 of 1") and the focus SHALL stay in the field. An existing selection SHALL never be replaced by typing. A match in another frame than the one the other tabs read SHALL wait for Enter, because going there builds those tabs again.

#### Scenario: Nothing selected [unit]
- **WHEN** the user types a text with one match
- **THEN** its row is selected and the field has the focus

#### Scenario: Something selected [unit]
- **WHEN** `app` is selected and the user types a text with one match
- **THEN** `app` stays selected
