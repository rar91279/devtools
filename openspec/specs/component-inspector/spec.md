# component-inspector Specification

## Purpose

Defines the single component inspector element that every DevTools surface renders, so the Elements sidebar and the Aurelia panel show the same sections with the same behavior.

## Requirements

### Requirement: One inspector element on every surface
The extension SHALL render the component inspector as one custom element, `<inspector-view>`, in both `sidebar.html` and `panel.html`; neither surface SHALL contain its own copy of the inspector sections markup.

#### Scenario: Same tag on both pages
- **WHEN** Playwright loads `sidebar.html` and `panel.html` (Components tab) with detection state "detected" and a selected component
- **THEN** `page.locator('inspector-view')` has a count of at least 1 on both pages

#### Scenario: Same sections on both pages
- **WHEN** the same component info is set on both pages
- **THEN** both render the same section header labels in the same order

### Requirement: Inspector sections
The inspector SHALL keep today's component sections (Bindables, Properties, Context, Controller, Custom attributes, Errors, Lifecycle, Computed, Reactivity, Dependencies, Route, Slots, Definition, Template, Evaluate) with their `aria-expanded` headers, counts, editing and expression evaluation, and SHALL render all key/value lists through `<property-list>`. The Reactivity section lists dependencies, not values, and renders through `<tree-view>` instead.

#### Scenario: Section toggle
- **WHEN** the user focuses a section header in the inspector and presses Space
- **THEN** the section body becomes visible and the header has `aria-expanded="true"`

#### Scenario: Existing inspector unit tests
- **WHEN** the unit suite runs
- **THEN** the inspector behaviors previously covered in `sidebar-app.spec.ts` pass against the inspector element

#### Scenario: Reactivity header is present
- **WHEN** any component is selected on either surface
- **THEN** a section header with `data-section="reactivity"` and the text "Reactivity" exists inside `inspector-view`

### Requirement: Property filter
The inspector SHALL show a filter field above its sections on both surfaces (placeholder and `aria-label` "Filter properties", the shared `search-input filter-input` look). A non-empty filter SHALL keep only rows whose property name contains the text, case-insensitively, in Bindables, Properties, Repeat context, Controller, Custom attributes and Computed; only names are matched, not nested values. Those section headers SHALL show `n of m`, sections without a match SHALL be hidden, and the non-property sections (Lifecycle, Reactivity, Dependencies, Route, Slots, Definition, Template) SHALL be hidden while the filter is non-empty; Evaluate stays. With no match at all the inspector SHALL show `No properties match "<text>".` and a "Clear filter" button. Escape in the field SHALL clear it. Ctrl/Cmd+F while focus is inside the inspector SHALL focus the field and SHALL NOT reach the Components tab's own Ctrl/Cmd+F. Selecting a different component SHALL clear the filter; a refresh of the same component SHALL keep it.

#### Scenario: Filter by name
- **WHEN** a component has bindables `value` and `label` and property `count`, and the user types `val`
- **THEN** only the `value` row is shown, the Bindables header shows `1 of 2` and the Properties section is hidden

#### Scenario: No match
- **WHEN** the user types `foo`
- **THEN** `No properties match "foo".` is shown and "Clear filter" restores every row

#### Scenario: Reset on a new selection
- **WHEN** the filter is `val` and another component is selected
- **THEN** the filter is empty

#### Scenario: Panel on the fixture
- **WHEN** the user selects `counter` in the panel, presses Ctrl+F inside the inspector and types `val`
- **THEN** the field has focus, Bindables shows `1 of 2`, `label` is hidden and `value` keeps updating live

### Requirement: Timeline is not part of the inspector
The inspector SHALL NOT render the per-component Timeline section; event timelines belong to the panel's Timeline tab.

#### Scenario: No timeline section
- **WHEN** a component is selected on either surface
- **THEN** no section header named "Timeline" exists inside `inspector-view`

### Requirement: Shared section expansion state
Section expanded/collapsed state SHALL be stored under the existing `au-devtools.sections` key and SHALL be shared by both surfaces.

#### Scenario: Expansion carries across surfaces
- **WHEN** the user collapses Bindables in the panel and then opens `sidebar.html`
- **THEN** Bindables is collapsed in the sidebar

### Requirement: Definition section
The inspector SHALL show a "Definition" section, collapsed by default, between Slots and Template, loaded through the hook's `getDefinition(id)`. It SHALL list, in order, Name, Aliases (comma-separated), Containerless (Yes/No), Shadow DOM (`open`, `closed` or `none`), Has slots (Yes/No), Capture (Yes/No), Dependencies (the count, with the resource names in the row's title) and Watches (the count), read only from public definition fields. For Aurelia 1 the hook SHALL read Name, Containerless and Shadow DOM from the behavior resource. A field that is missing or empty SHALL show "–". Custom attributes show "–" for the element-only fields.

#### Scenario: Aurelia 2 element [e2e]
- **WHEN** `shadow-card` is selected in the real DevTools panel and Definition is expanded
- **THEN** it shows "Name: shadow-card", "Containerless: No" and "Shadow DOM: open"

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note, Aliases –, Containerless Yes, Shadow DOM none, and – for Has slots, Capture, Dependencies and Watches

### Requirement: Compact header actions
The inspector header SHALL always end with a labelled "More actions" (`⋯`) menu button holding every header action plus "Scroll into view". When the inspector is narrower than 260px (sidebar) or the panel is narrower than 400px, the separate header action buttons SHALL be hidden, leaving only that menu.

#### Scenario: Actions collapse at 200px
- **WHEN** `sidebar.html` is shown at 200px wide with a selected component
- **THEN** the inspector header shows one "More actions" button instead of the separate action buttons, and its menu contains the same actions

### Requirement: Selection updates the inspector
Selecting a component (tree row in the panel, Elements `$0` or search result in either surface) SHALL show that component in the inspector, with a breadcrumb in the panel whose last crumb has `aria-current="true"`.

#### Scenario: Tree selection in the panel
- **WHEN** the user presses Enter on a tree row in the Components tab
- **THEN** the inspector header shows that component's name and the last breadcrumb crumb has `aria-current="true"`

#### Scenario: Empty selection
- **WHEN** detection is "detected" and no component is selected
- **THEN** the inspector area shows the empty notice "Select a component in the tree or pick one on the page."

### Requirement: One-line previews of objects and arrays
A collapsed object or array value SHALL show a console-style one-line preview of its first own data properties instead of a constructor name: class instances keep their class name as prefix, arrays show `Array(n)` before their items, nested objects and arrays show as `{…}` and `[…]`, and previews longer than 80 characters end in `…`. Maps show `Map(n) {key => value, …}` and Sets `Set(n) {item, …}`. The same preview SHALL be used at every depth: child rows of an expanded array or Set, and the value side of a Map entry row (`"ann" => {name: "Ann", …}`). Building the preview SHALL NOT call getters and SHALL skip functions and `_`-prefixed keys, like the expanded view; fields that Aurelia 2 (`$observers`) or Aurelia 1 (`__observers__`) turned into observed accessors SHALL be read from their observer, so bound objects do not preview as `{}`. The preview is display only: object and array rows stay non-editable.

The copy button of an object, array, Map or Set row SHALL copy pretty-printed JSON built in the page (Maps as objects of their entries, Sets as arrays, functions as `ƒ name`, repeated objects as `"[Circular]"`, at most 1 MB). If the value cannot be serialised, it SHALL copy the preview and title the button "Copied preview (value cannot be serialised)".

#### Scenario: Array of objects
- **WHEN** a component has `users = [{ name: 'User 6', role: 'user' }, { name: 'User 7', role: 'admin' }]`
- **THEN** the `users` row shows `Array(2) [{…}, {…}]` and, after expanding it, row `1` shows `{name: "User 7", role: "admin"}` without string quotes

#### Scenario: Observed array items
- **WHEN** the fixture `users` array is expanded after its items were bound in a template
- **THEN** row `0` shows `{name: "…", …}` and copying it writes the user as JSON

#### Scenario: Getters are not run
- **WHEN** a collapsed object has a getter property
- **THEN** the preview omits that property and the getter is not called

### Requirement: Template binding targets
Each binding row in the Template section SHALL name the binding's real target and SHALL NOT show `unknown`: the target property (property, interpolation part and let bindings), the attribute (`class.<name>` and `style.<name>` for class and style bindings), the event name for listeners, `text` for a `${…}` content binding in a text node (classified as interpolation), `ref` for ref bindings, and otherwise the binding class name without `Binding`, lowercased, or `binding`. The mode arrow SHALL read from the target's side: `←` to view (also the default), `→` from view, `⇄` two-way, and `→` for listeners (event to handler).

#### Scenario: Content binding
- **WHEN** `user-card` renders `${email}` in a text node
- **THEN** its binding row shows kind `${}`, target `text`, arrow `←` and expression `email`

#### Scenario: Fixture has no unknown targets
- **WHEN** the template snapshot of every fixture component is read on the dev and production builds
- **THEN** no binding target is `unknown`

### Requirement: Errors section
On both surfaces, when the selected component has recorded errors, the inspector SHALL show an "Errors" section after Custom attributes, open by default, listing them newest first with time, message and an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for each error with a site. Errors pushed for the shown component SHALL be added live. A "Clear errors" button SHALL call `clearErrors(componentId)`, empty the section (which then hides) and dispatch a bubbling `errors-cleared` event with the component id, which the Components tab uses to drop the tree badge.

#### Scenario: Clear errors
- **GIVEN** a selected component with two errors
- **WHEN** "Clear errors" is activated
- **THEN** `clearErrors` is called with its id, the Errors section is gone, and its tree badge is removed

### Requirement: Lifecycle hook row actions
Each implemented row of the Lifecycle hooks section SHALL have two buttons, `aria-label` "Open <hook> in Sources" (title "Open <name>.<hook>() in Sources") and "Open <hook> in editor" (title "Open <name>.<hook>() in your editor", or the editor's unavailable reason; like every Open in editor, a click then opens Settings at the missing field instead of being disabled). Rows that are not implemented SHALL have no buttons. Both buttons SHALL work on Aurelia 1 and 2. A failed Sources open SHALL show "Could not open <hook> in Sources. Reload the page with DevTools open and try again." (or "Could not open <hook> in Sources: <hook error>") with `role=alert` in the section; a failed editor open SHALL show "Could not open <hook> in your editor: <message>" there.

#### Scenario: Only implemented hooks [unit]
- **WHEN** the snapshot has `binding` implemented and `attached` not implemented
- **THEN** the `binding` row has both buttons and the `attached` row has none

### Requirement: Open in editor in the inspector header
The inspector header SHALL show "Open in editor" as an icon button directly after Open in Sources (title "Open the component class in your editor (Alt+Shift+O)", `aria-label` "Open component class in editor", `aria-keyshortcuts="Alt+Shift+O"`), with the same availability as the `⋯` menu item. Alt+Shift+O (matched by `KeyO`) SHALL run it on both surfaces when focus is not in a text field. The `⋯` menu SHALL show "Alt+E", "Alt+O" and "Alt+Shift+O" right-aligned next to Reveal in Elements, Open in Sources and Open in editor.

#### Scenario: Shortcut [unit]
- **WHEN** the inspector has focus outside a text field and the user presses Alt+Shift+O
- **THEN** the editor opener is called with the component target

#### Scenario: Shortcut in a text field [unit]
- **WHEN** focus is in the property filter and the user presses Alt+Shift+O
- **THEN** nothing is opened

### Requirement: Show an injected dependency in Services
In the Aurelia panel, each row of the Dependency injection section's "Injected" group (Aurelia 2) SHALL have a button "Show in Services" (`aria-label` "Show <key> in Services") that opens the Services tab at the component's container with that registration selected and focused. When the registration is only in an ancestor container, that container SHALL be selected instead; the registration's category chip SHALL be turned on and a text filter that hides it cleared; when none has it, the container stays selected and "<key> is not registered in this container or its parents." is announced. The Elements pane SHALL not show the button.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates "Show in Services" on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** no "Show in Services" button exists

### Requirement: Container owners link to Components
In the Dependency injection section's "Container hierarchy" (Aurelia 2), each ancestor container whose owner component the hook reports (`ContainerInfo.ownerId`) SHALL render its owner name (or "Root" for the root container) as a link button with `aria-label` and title "Select <name> in Components". In the panel it SHALL select that component in the Components tab and focus its tree row.

#### Scenario: Owner selected in the panel [e2e]
- **WHEN** the user selects a nested fixture component in the panel and activates its parent owner's link
- **THEN** the Components tab's selected row is that owner and the inspector shows it

### Requirement: Owner links in the pane and without an owner
In the Elements pane an owner link SHALL open the Aurelia panel with that component selected. Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page. Select it again.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane and the user activates an owner link
- **THEN** `openPanel` is called with that owner's id

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

### Requirement: Show the component's route in the Router
In the Aurelia panel, the Route section SHALL show a button "Show in Router" (`aria-label` "Show <path> in Router") after the route path. It SHALL open the Router tab's Routes view with the route node whose component is the inspected component selected and focused; when no node has it, the current route SHALL be selected and "This component has no route of its own. Showing the current route." announced. The Elements pane SHALL NOT show the button.

#### Scenario: Routed component [e2e]
- **WHEN** the user inspects the fixture's routed page component and activates "Show in Router"
- **THEN** the Router tab is active and its selected route row is that component's route

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane with a route
- **THEN** no "Show in Router" button exists

### Requirement: Reveal slot content in Elements
Each Slots row with projected content SHALL have an icon button with `aria-label` "Reveal <slot> slot content in Elements" and title "Reveal in Elements", on both surfaces. It SHALL select the slot's first projected element (else its first projected node) in the Elements panel and announce "Revealed the <slot> slot content in Elements". When nothing is projected anymore it SHALL announce "This slot has no content on the page anymore.". Empty slot rows SHALL have no button.

#### Scenario: Projected content revealed [e2e]
- **WHEN** the user inspects the fixture component with a filled default slot and activates its Reveal button
- **THEN** the Elements panel's selected node is the projected element

#### Scenario: Empty slot [unit]
- **WHEN** a slot row reports no content
- **THEN** the row has no Reveal button

#### Scenario: Content gone [unit]
- **WHEN** `getSlotNode` returns `{ error: 'empty' }`
- **THEN** "This slot has no content on the page anymore." is announced

### Requirement: Slots and Route found on real apps
The hook SHALL list a component's slots from its `au-slot` controllers (public `children`, `name` and `nodes`; `au-slot` is containerless, so it is not in the DOM) and from the native `slot` elements of its shadow root, or of its host when it has none. On Aurelia 2, when the view-model carries no route, the Route section SHALL show the path and params of the active route node that renders the component (the Router tab's tree, matched by `componentId`).

#### Scenario: Projected au-slot [unit]
- **WHEN** a component's controller has an `au-slot` child whose nodes include an element
- **THEN** the Slots section lists that slot as projected and `getSlotNode` returns the element

#### Scenario: Routed component [unit]
- **WHEN** the router tree has an active node with `componentId` `aui-17` and final path `users/2`
- **THEN** the inspector's route for `aui-17` is `/users/2` with its params

### Requirement: Recent updates section
The inspector SHALL show a section "Recent updates", collapsed by default, after "Bindables and properties". Expanded, it SHALL list the selected component's recent updates newest first as "<time> <target> ← <expression>" with the time as `HH:MM:SS.mmm`, and SHALL refresh when an `update-counts` event names the selected component, at most once per 250 ms.

#### Scenario: Rows after an update [e2e]
- **WHEN** "Flash components on update" is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Recent updates section lists a row with "text ← value"

### Requirement: Recent updates section states
With "Flash components on update" off the section SHALL say "Turn on Flash components on update to record why this component updates." with a "Turn on" button that turns the setting on. With no entries it SHALL say "No updates yet. They appear here when a binding of this component writes to the page.". On Aurelia 1 it SHALL say "Recent updates needs Aurelia 2. Property changes show in the Timeline." with a "Show in Timeline" link.

#### Scenario: Setting off [unit]
- **WHEN** the section is expanded while the setting is off and the user activates "Turn on"
- **THEN** the shell receives `updateHighlight = true`

#### Scenario: Aurelia 1 [unit]
- **WHEN** the inspector shows an Aurelia 1 component
- **THEN** the section says "Recent updates needs Aurelia 2. Property changes show in the Timeline." and offers "Show in Timeline"

### Requirement: Activation pending line
For a selected component with a pending activation the inspector SHALL show "Activation pending for <s> s." and, when a descendant is pending too, "Waiting for <child>." with <child> as a link (`aria-label` "Select <child> in Components") to the deepest pending descendant; it says "Activation pending." when the start is unknown. When the selected component settles it SHALL announce "<name> finished activating after <s> s".

#### Scenario: Waiting for a child [unit]
- **WHEN** the selected `app` is pending and its descendant `slow-panel` is pending
- **THEN** the inspector says "Waiting for slow-panel." and the link selects `slow-panel` in Components

#### Scenario: Settled announcement [unit]
- **WHEN** an `activation-settled` event for the selected `slow-panel` arrives with `after` 2300
- **THEN** "slow-panel finished activating after 2.3 s" is announced

### Requirement: Log result to console in Evaluate
Evaluate SHALL offer "Log result to console" after Run (`aria-label` "Log the result of the expression to the Console", enabled when Run is), which logs the expression's value to the page console and announces "Logged to the Console"; an error SHALL show as the Evaluate error. Under the field it SHALL show "For a full object viewer, use the Console: $au<n> is this component.", or "For a full object viewer, use Log result to console." when no `$auN` slot is available.

#### Scenario: Log [e2e]
- **WHEN** the user types `this.value` in Evaluate for Main Counter and activates "Log result to console"
- **THEN** the page console receives "[Aurelia DevTools] this.value" with the counter's value

#### Scenario: Hint [unit]
- **WHEN** the selected component holds Console slot 0
- **THEN** the hint reads "For a full object viewer, use the Console: $au0 is this component."

### Requirement: File choice buttons
When an Open in editor result has choices, the inspector's navigation notice SHALL show one button per file for the first 5 (text = path, `aria-label` "Open <path> in editor") and, for more, "and <n> more. Turn on source maps so the exact file can be found.". Activating a button SHALL open that file and show its outcome.

#### Scenario: Seven matches [unit]
- **WHEN** the result has 7 choices
- **THEN** 5 buttons show, followed by "and 2 more. Turn on source maps so the exact file can be found."

### Requirement: Select parent after a gone component
When Reveal in Elements or Scroll into view fails because the component is gone, the notice SHALL read "This component is no longer on the page." with a "Select parent" button. In the panel it SHALL select the nearest ancestor still in the tree; in the Elements pane it SHALL reveal the nearest ancestor host still on the page in Elements. With no such ancestor it SHALL say "Its parent is no longer on the page either. Select a component on the page.".

#### Scenario: Pane reveals the parent [e2e]
- **WHEN** in the Elements pane the user selects the `toggled-panel` host, clicks the fixture's Toggle Panel, activates Reveal in Elements and then "Select parent"
- **THEN** Elements selects the host of the nearest ancestor component that is still on the page

#### Scenario: No parent [unit]
- **WHEN** `selectParent` reports that no parent was found
- **THEN** the notice says "Its parent is no longer on the page either. Select a component on the page."

### Requirement: Header text labels in a wide panel
When the panel's inspector is at least 560 px wide (container query), the Reveal in Elements, Open in Sources and Open in editor header buttons SHALL show the text labels "Elements", "Sources" and "Editor" next to their icons, with unchanged accessible names. The Elements pane SHALL NOT show them.

#### Scenario: Wide panel [e2e]
- **WHEN** the panel is 1200 px wide with a selected component
- **THEN** the inspector header shows "Elements", "Sources" and "Editor"

#### Scenario: Pane [unit]
- **WHEN** the inspector renders in the pane
- **THEN** no header text label is shown

### Requirement: Copy as JSON in the menu only
The inspector header SHALL NOT show a separate Copy as JSON button; "Copy component as JSON" SHALL stay in the `⋯` menu, and copying SHALL announce "Copied component as JSON".

#### Scenario: Header buttons [unit]
- **WHEN** the inspector header renders with a selected component
- **THEN** there is no Copy as JSON icon button and the `⋯` menu contains "Copy component as JSON"
