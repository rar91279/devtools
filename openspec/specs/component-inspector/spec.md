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

### Requirement: Property filter
The inspector SHALL show a filter field above its sections on both surfaces (placeholder and `aria-label` "Filter properties", the shared search row of `ui-theme`, with the number of kept rows as its count). A non-empty filter SHALL keep only rows whose property name or shown one-line value contains the text, case-insensitively, in Bindables, Properties, Repeat context, Controller, Custom attributes and Computed. Computed rows match by name only.

#### Scenario: Filter by name
- **WHEN** a component has bindables `value` and `label` and property `count`, and the user types `val`
- **THEN** only the `value` row is shown, the Bindables header shows `1 of 2` and the Properties section is hidden

#### Scenario: Filter by value [unit]
- **WHEN** a component has properties `name` = `"Alice"` and `count` = `3`, and the user types `alic`
- **THEN** only the `name` row is shown and the match in its value is marked

#### Scenario: Panel on the fixture
- **WHEN** the user selects `counter` in the panel, presses Ctrl+F inside the inspector and types `val`
- **THEN** the field has focus, Bindables shows `1 of 2`, `label` is hidden and `value` keeps updating live

### Requirement: Property filter on loaded children
Loaded children of an expanded row SHALL match the filter the same way and keep their parent row; a parent kept only for its children SHALL show only its matching children, and a parent that matches by its own name or value SHALL show all its loaded children. Values that were never loaded SHALL NOT be fetched for the filter.

#### Scenario: Loaded child keeps its parent [unit]
- **WHEN** the expanded `user` row has a loaded child `email` = `"a@b.c"` and the user types `a@b`
- **THEN** the `user` row is shown with only its `email` child

#### Scenario: Parent matching itself keeps its children [unit]
- **WHEN** the expanded `user` row has loaded children `email` and `age` and the user types `user`
- **THEN** the `user` row is shown with both children

#### Scenario: Nothing fetched [unit]
- **WHEN** the user types into the filter
- **THEN** the debug host is not called

### Requirement: Property filter hides sections
Those section headers SHALL show `n of m`, sections without a match SHALL be hidden, and the non-property sections (Lifecycle, Reactivity, Dependencies, Route, Slots, Definition, Template) SHALL be hidden while the filter is non-empty; Evaluate stays. With no match at all the inspector SHALL show `No properties match "<text>".` and a "Clear filter" button.

#### Scenario: No match
- **WHEN** the user types `foo`
- **THEN** `No properties match "foo".` is shown and "Clear filter" restores every row

### Requirement: Property filter keys and reset
Escape SHALL clear the field and, when it is empty, move the focus to the first row. Ctrl/Cmd+F while focus is inside the inspector SHALL focus the field and SHALL NOT reach the Components tab's own Ctrl/Cmd+F. Selecting a different component SHALL clear the filter; a refresh of the same component SHALL keep it.

#### Scenario: Reset on a new selection
- **WHEN** the filter is `val` and another component is selected
- **THEN** the filter is empty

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
The inspector SHALL show a "Definition" section, collapsed by default, between Slots and Template, read through the hook's `getDefinition(id)` from public definition fields only. Rows in order: Name, Aliases, Containerless, Shadow DOM (`open`, `closed`), Server HTML, Native <slot>, Capture, Registered resources (template resources count; names in the title), Watches and Template. No row SHALL be labelled "Dependencies".

#### Scenario: Aurelia 2 element [e2e]
- **WHEN** `shadow-card` is selected in the real DevTools panel and Definition is expanded
- **THEN** it shows "Name: shadow-card" and "Shadow DOM: open" and no Containerless row

#### Scenario: Row label [unit]
- **WHEN** Definition renders for a component with two template resources
- **THEN** it has a "Registered resources" row reading 2 and no row labelled "Dependencies"

### Requirement: Definition section on Aurelia 1 and missing fields
Aurelia 1 SHALL read Name, Containerless and Shadow DOM from the behavior resource, Native <slot> of an element from the native `<slot>` elements left in its compiled template (emulated light DOM slots do not count), and Registered resources of an element from its own view resources (what it `<require>`s; none with only the global resources). Missing or empty fields, and element-only fields of attributes, SHALL have no row.

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note and Containerless Yes, and no other row but Template shows

#### Scenario: Aurelia 1 local resource [e2e]
- **WHEN** `service-scope` is selected on the Aurelia 1 fixture
- **THEN** Registered resources reads 1 and its title names `local-tag`

#### Scenario: Aurelia 1 dependencies from fakes [unit]
- **WHEN** `definitionInfo` reads a v1 element whose view resources hold a converter and differ from the global resources
- **THEN** `dependencies` lists the converter's name; with the global resources it is `[]`

### Requirement: Selection updates the inspector
Selecting a component (tree row in the panel, Elements `$0` or search result in either surface) SHALL show that component in the inspector. The panel SHALL show a breadcrumb of the selected component's ancestors only (the inspector header names the component itself), each a button that selects it; with no ancestor there SHALL be no breadcrumb.

#### Scenario: Tree selection in the panel
- **WHEN** the user presses Enter on a `user-card` tree row under `app` › `user-list` in the Components tab
- **THEN** the inspector header shows "user-card" and the breadcrumb reads "app › user-list ›" with no `user-card` crumb

#### Scenario: Empty selection
- **WHEN** detection is "detected" and no component is selected
- **THEN** the inspector area shows the empty notice "Select a component in the tree or pick one on the page."

#### Scenario: Root selection
- **WHEN** the user selects an app root
- **THEN** no breadcrumb is rendered

### Requirement: One-line previews of objects and arrays
A collapsed object or array value SHALL show a console-style one-line preview of its first own data properties instead of a constructor name: class instances keep their class name as prefix, arrays show `Array(n)` before their items, nested objects and arrays show as `{…}` and `[…]`, and previews longer than 80 characters end in `…`. Maps show `Map(n) {key => value, …}` and Sets `Set(n) {item, …}`.

#### Scenario: Array of objects
- **WHEN** a component has `users = [{ name: 'User 6', role: 'user' }, { name: 'User 7', role: 'admin' }]`
- **THEN** the `users` row shows `Array(2) [{…}, {…}]` and, after expanding it, row `1` shows `{name: "User 7", role: "admin"}` without string quotes

### Requirement: Previews at every depth
The same preview SHALL be used at every depth: child rows of an expanded array or Set, and the value side of a Map entry row (`"ann" => {name: "Ann", …}`). The preview is display only: object and array rows stay non-editable.

#### Scenario: Map entry value
- **WHEN** a Map entry whose value is `{ name: 'Ann', role: 'admin' }` is shown
- **THEN** the entry row reads `"ann" => {name: "Ann", role: "admin"}` and has no edit control

### Requirement: Previews read no getters
Building the preview SHALL NOT call getters and SHALL skip functions and `_`-prefixed keys, like the expanded view; fields that Aurelia 2 (`$observers`) or Aurelia 1 (`__observers__`) turned into observed accessors SHALL be read from their observer, so bound objects do not preview as `{}`.

#### Scenario: Getters are not run
- **WHEN** a collapsed object has a getter property
- **THEN** the preview omits that property and the getter is not called

### Requirement: Copy an object as JSON
The copy button of an object, array, Map or Set row SHALL copy pretty-printed JSON built in the page (Maps as objects of their entries, Sets as arrays, functions as `ƒ name`, repeated objects as `"[Circular]"`, at most 1 MB). Values under a key that Hide values matches SHALL be hidden before the text is cut. If the value cannot be serialised, it SHALL copy the preview and title the button "Copied preview (value cannot be serialised)".

#### Scenario: Observed array items
- **WHEN** the fixture `users` array is expanded after its items were bound in a template
- **THEN** row `0` shows `{name: "…", …}` and copying it writes the user as JSON

#### Scenario: Large object with a hidden key [unit]
- **WHEN** an object of more than 1 MB holds `token: { value: 7 }` and is copied
- **THEN** the text has `"token": "[hidden]"` and no `value: 7`

### Requirement: Template binding targets and modes
Each binding row in the Template section SHALL name the binding's real target and SHALL NOT show `unknown`: the target property, `class.<name>` or `style.<name>`, the event name for listeners, `text` for a `${…}` content binding, `ref`, and otherwise the binding class name without `Binding`, lowercased, or `binding`.

#### Scenario: Content binding [unit]
- **WHEN** `user-card` renders `${email}` in a text node
- **THEN** its binding row shows kind `${}`, target `text`, mode `toView` and expression `email`

#### Scenario: Fixture has no unknown targets [e2e]
- **WHEN** the template snapshot of every fixture component is read on the dev and production builds
- **THEN** no binding target is `unknown`

### Requirement: Binding mode words in the inspector
The Template mode column and the Bindables rows of bound bindables SHALL read `oneTime`, `toView`, `fromView` or `twoWay` with the titles of the data flow chains; listener rows SHALL show no mode, since their kind already reads "event".

#### Scenario: fromView is not twoWay [e2e]
- **WHEN** a component's template has `value.from-view="x"` on a child bindable
- **THEN** the Template row shows `fromView`

### Requirement: Errors section
On both surfaces, when the selected component has recorded errors, the inspector SHALL show an "Errors" section as its first section, open by default, listing them newest first with time, message and an "Open in Sources" button (`aria-label` "Open <file>:<line> in Sources") for each error with a site. Errors pushed for the shown component SHALL be added live.

#### Scenario: Errors listed first
- **WHEN** the selected component has two recorded errors, one with a site
- **THEN** the Errors section is the first section, open, newest first, and only the error with a site has "Open in Sources"

### Requirement: Clear a component's errors
A "Clear errors" button in the Errors section SHALL call `clearErrors(componentId)`, empty the section (which then hides) and dispatch a bubbling `errors-cleared` event with the component id, which the Components tab uses to drop the tree badge.

#### Scenario: Clear errors
- **GIVEN** a selected component with two errors
- **WHEN** "Clear errors" is activated
- **THEN** `clearErrors` is called with its id, the Errors section is gone, and its tree badge is removed

### Requirement: Lifecycle hook row actions
Each row of the Lifecycle hooks section (it lists only implemented hooks) SHALL have two buttons, `aria-label` "Open <hook> in Sources" (title "Open <name>.<hook>() in Sources") and "Open <hook> in editor" (title "Open <name>.<hook>() in <program>" as "Editor title names the program" says, or the editor's unavailable reason; like every Open in editor, a click then opens Settings at the missing field instead of being disabled). Both buttons SHALL work on Aurelia 1 and 2.

#### Scenario: Only implemented hooks [unit]
- **WHEN** the snapshot has `binding` implemented and `attached` not implemented
- **THEN** only the `binding` row is listed, and it has both buttons

### Requirement: Lifecycle hook open failures
A failed Sources open of a lifecycle hook SHALL show "Could not open <hook> in Sources. Reload the page with DevTools open and try again." (or "Could not open <hook> in Sources: <hook error>") with `role=alert` in the section; a failed editor open SHALL show "Could not open <hook> in your editor: <message>" there.

#### Scenario: Sources open fails
- **WHEN** opening the `binding` hook in Sources returns `false`
- **THEN** the Lifecycle section shows "Could not open binding in Sources. Reload the page with DevTools open and try again." with `role=alert`

### Requirement: Open in editor in the inspector header
The inspector header SHALL show "Editor" as an icon and text button directly after "Sources" (title "Open the component class in <program> (Alt+Shift+O)" as "Editor title names the program" says, `aria-label` "Open in editor", `aria-keyshortcuts="Alt+Shift+O"`). Alt+Shift+O (matched by `KeyO`) SHALL run it on both surfaces when focus is not in a text field.

#### Scenario: Shortcut [unit]
- **WHEN** the inspector has focus outside a text field and the user presses Alt+Shift+O
- **THEN** the editor opener is called with the component target

#### Scenario: Shortcut in a text field [unit]
- **WHEN** focus is in the property filter and the user presses Alt+Shift+O
- **THEN** nothing is opened

### Requirement: Shortcuts in the narrow header menu
Below 320 px, where the inspector header buttons move into the `⋯` menu, the menu SHALL show "Alt+E", "Alt+O" and "Alt+Shift+O" right-aligned next to Reveal in Elements, Open in Sources and Open in editor.

#### Scenario: Narrow header
- **WHEN** the inspector is narrower than 320 px and the user opens the `⋯` menu
- **THEN** Open in editor shows "Alt+Shift+O" right-aligned, and Reveal in Elements and Open in Sources show "Alt+E" and "Alt+O"

### Requirement: Show an injected dependency in Services
In the Aurelia panel, the name of each dependency in the Dependency injection section's "Injected services" list (Aurelia 1 and Aurelia 2) SHALL be a link (title and `aria-label` "Show <name> in Services") that opens the Services tab at the container the row names as its owner (the component's container when it names none) with that registration selected and focused; the row SHALL have no separate "Show in Services" button. The Elements pane SHALL show the name as plain text.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates the dependency's name on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Name link calls Show in Services [unit]
- **WHEN** the inspector renders an injected dependency with `registrationName` `ScopedCounter` and name `NewInstance.of(ScopedCounter)` in the panel and the user clicks the name
- **THEN** `showRegistration` receives `ScopedCounter`, the row has one tab stop and no `dep-show` button exists

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** the dependency name is plain text and no "Show <name> in Services" control exists

#### Scenario: Link follows the from line [unit]
- **WHEN** a row names Root container as its owner with the owner id of the app root and the user clicks its name
- **THEN** `showRegistration` is called with the app root's id, so the root container's registration is selected

### Requirement: Show in Services finds the registering container
When the injected registration is only in an ancestor container, Show in Services SHALL select that container instead; the registration's category chip SHALL be turned on and a text filter that hides it cleared; when none has it, the container stays selected and "<key> is not registered in this container or its parents." is announced.

#### Scenario: Not registered
- **WHEN** no container on the chain has the injected key
- **THEN** the component's container stays selected and "<key> is not registered in this container or its parents." is announced

### Requirement: Container owners link to Components
In the Dependency injection section's "Container hierarchy" (Aurelia 2), each ancestor container whose owner component the hook reports (`ContainerInfo.ownerId`) SHALL render its owner name (or "Root container") as a link button with `aria-label` and title "Select <name> in Components". In the panel it SHALL select that component in the Components tab and focus its tree row.

#### Scenario: Owner selected in the panel [e2e]
- **WHEN** the user selects a nested fixture component in the panel and activates its parent owner's link
- **THEN** the Components tab's selected row is that owner and the inspector shows it

### Requirement: Owner links in the pane and without an owner
In the Elements pane and the Sources pane an owner link, a declaring-component link, a child link, a Data flow hop and a slot frame link, labelled "Select <name>", SHALL bring up that component as requirement "Pane links select in Elements" says. Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane with Follow Elements selection on and the user activates an owner link whose host is an element
- **THEN** the host of that owner is revealed in Elements, `selectComponentByKey` is not called and no open-panel message is sent

#### Scenario: Containerless target [unit]
- **WHEN** the same link targets a component whose host reveal answers `false`
- **THEN** `selectComponentByKey` is called with that component's id

#### Scenario: Follow off [unit]
- **WHEN** Follow Elements selection is off and the user activates an owner link in the Elements pane
- **THEN** no reveal is made and `selectComponentByKey` is called with that owner's id

#### Scenario: Sources pane [unit]
- **WHEN** the inspector renders in the Sources pane and the user activates an owner link
- **THEN** `selectComponentByKey` is called with that owner's id and no reveal is made

#### Scenario: Labels per surface [unit]
- **WHEN** the declared-in link renders in the Elements pane and in the panel
- **THEN** its `aria-label` is "Select app" in the pane and "Select app in Components" in the panel

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

#### Scenario: Owner link in Chrome [e2e]
- **WHEN** the user selects `user-card` in Elements and activates, on the v2 fixture, its container owner link "Select app" and, on the v1 fixture (whose containers name no owner), its Scope chain link "Select app view-model" in the pane
- **THEN** with Follow Elements selection on, `$0` is the host element of `app` and the pane's header names `app`; with it off, `$0` stays on `user-card`'s host and the pane's header names `app`

### Requirement: Show the component's route in the Router
In the Aurelia panel, the Route section SHALL show a button "Show in Router" (`aria-label` "Show in Router: <path>") after the route path. It SHALL open the Router tab's Routes view with the route node whose component is the inspected component selected and focused; when no node has it, the current route SHALL be selected and "This component has no route of its own. Showing the current route." announced. The Elements pane SHALL NOT show the button.

#### Scenario: Routed component [e2e]
- **WHEN** the user inspects the fixture's routed page component and activates "Show in Router"
- **THEN** the Router tab is active and its selected route row is that component's route

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane with a route
- **THEN** no "Show in Router" button exists

### Requirement: Reveal slot content in Elements
Each Slots row with content SHALL read "filled" and have an icon button with `aria-label` "Reveal <slot> slot content in Elements" and title "Reveal in Elements", on both surfaces. It SHALL select the slot's first projected element (else its first node) in the Elements panel and announce "Revealed the <slot> slot content in Elements". When the slot is empty by then it SHALL announce "This slot has no content on the page anymore.". A row without content SHALL read "empty" and have no button.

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
- **THEN** the Slots section lists that slot as filled and `getSlotNode` returns the element

#### Scenario: Routed component [unit]
- **WHEN** the router tree has an active node with `componentId` `aui-17` and final path `users/2`
- **THEN** the inspector's route for `aui-17` is `/users/2` with its params

### Requirement: File choice buttons
When an Open in editor result has choices, the inspector's navigation notice SHALL show one button per file for the first 5 (text = path, `aria-label` "Open <path> in editor") and, for more, "and <n> more. Turn on source maps so the exact file can be found.". Activating a button SHALL open that file and show its outcome.

#### Scenario: Seven matches [unit]
- **WHEN** the result has 7 choices
- **THEN** 5 buttons show, followed by "and 2 more. Turn on source maps so the exact file can be found."

### Requirement: Select parent after a gone component
When Reveal in Elements or Scroll into view fails because the component is gone, the notice SHALL read "This component is no longer on the page." with a "Select parent" button. In the panel it SHALL select the nearest ancestor still in the tree; in the Elements pane it SHALL reveal the nearest ancestor host still on the page in Elements. With no such ancestor it SHALL say "Its parent is no longer on the page either. Select a component on the page.".

#### Scenario: Pane reveals the parent [e2e]
- **WHEN** in the Elements pane, not following the Elements selection, the user selects the `toggled-panel` host, clicks the fixture's Toggle Panel, picks Scroll into view in More actions and then "Select parent" while following again
- **THEN** Elements selects the host of the nearest ancestor component that is still on the page

#### Scenario: Host left the page [unit]
- **WHEN** Scroll into view runs for a component whose host element is no longer connected
- **THEN** the hook answers `{ error: 'gone' }` and does not scroll, so the gone notice is shown

#### Scenario: No parent [unit]
- **WHEN** `selectParent` reports that no parent was found
- **THEN** the notice says "Its parent is no longer on the page either. Select a component on the page."

### Requirement: Header actions in words
The inspector header SHALL show the buttons "Elements", "Sources" and "Editor" with icon and text (accessible names "Reveal in Elements", "Open in Sources", "Open in editor"), followed by "More actions" (`⋯`) whose menu holds "Log to console", "Scroll into view", "Copy as JSON" and, in the panel, "Show in Services". The Elements pane SHALL leave out "Elements" and the Sources pane "Sources". Below 320 px inspector width the shown buttons SHALL move into the menu, right after "Log to console".

#### Scenario: Pane header [e2e]
- **WHEN** a component is inspected in the Elements pane at the default width
- **THEN** the header shows "Sources" and "Editor" as text and no "Elements"

#### Scenario: Menu items [unit]
- **WHEN** the user opens "More actions" in the panel at 600 px
- **THEN** the menu lists exactly "Log to console", "Scroll into view", "Copy as JSON", "Show in Services"

### Requirement: Inspector section order
The inspector SHALL show, in order: Errors (only when present), Bindables, Properties, Computed (if any), Dependency injection, Custom attributes, Context, Route, Slots, Updates, Reactivity, plugin sections, a group "Internals" and Evaluate. Default states are in "Default section states". "Internals" SHALL name its sections in the header title and contain Controller, Lifecycle hooks, Scope chain, Definition and Template. The order SHALL be the same on every surface.

#### Scenario: Default view [unit]
- **WHEN** Main Counter is selected for the first time
- **THEN** no Controller or Lifecycle hooks header is visible, "Reactivity" follows "Updates" with `aria-expanded="false"`, "Internals" has `aria-expanded="false"` and the "Computed" header follows "Properties" and is expanded, and "Dependency injection" follows it with `aria-expanded="false"`

#### Scenario: Internals remembered [e2e]
- **WHEN** the user expands "Internals" and selects another component
- **THEN** "Internals" is still expanded

#### Scenario: Reactivity without Internals [unit]
- **WHEN** the stored sections hold `reactivity: true` and `internals: false`
- **THEN** Reactivity is expanded and its data flow is loaded, and Internals is collapsed

#### Scenario: No getters [unit]
- **WHEN** a component has no getters
- **THEN** no Computed header is shown and "Dependency injection" follows "Properties"

### Requirement: Implemented lifecycle hooks only
The Lifecycle hooks section SHALL list only the hooks the component implements or that a `@lifecycleHooks` class runs for it, with their count in the header, and SHALL say "This component implements no lifecycle hooks." when there are none.

#### Scenario: No hooks [unit]
- **WHEN** the snapshot has no implemented hook and no hook class
- **THEN** the header reads "Lifecycle hooks 0" and the body says "This component implements no lifecycle hooks."

#### Scenario: Class-only hook [unit]
- **WHEN** the component has no `loading` method and a `@lifecycleHooks` class runs `loading` for it
- **THEN** `loading` is listed and the header count includes it

### Requirement: Updates section
The inspector SHALL show a section "Updates" (collapsed by default) on Aurelia 1 and Aurelia 2. While the update-tracking setting is on it SHALL show its rows by cause, as "Updates by cause" says, with the refresh and the empty text of the former "Recent updates" section. While the setting is off its body SHALL be "Track updates is off. Turn it on, then repeat the action." and a button "Turn on" (aria-label "Turn on Track updates") that turns the setting on like Alt+U.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off on Aurelia 2 and the user expands "Updates"
- **THEN** it says "Track updates is off. Turn it on, then repeat the action." and shows the "Turn on" button

#### Scenario: Turn on [unit]
- **WHEN** the user presses "Turn on"
- **THEN** the shell's Track updates toggle was called once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1
- **THEN** the "Updates" section exists

#### Scenario: Rows after an update [e2e]
- **WHEN** the setting is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Updates section lists a row that starts with "value in text: "

#### Scenario: Aurelia 1 rows [e2e]
- **WHEN** the setting is on, `counter` is selected on the v1 fixture and the user clicks Increment
- **THEN** the expanded Updates section lists a row that starts with "value in text: "

### Requirement: Evaluate with one button
Evaluate SHALL have one "Run" button. After a result it SHALL show a link button "Log to console" (`aria-label` "Log to console: the result of the expression") that logs the value to the page console and announces "Logged to console". There SHALL be no hint paragraph.

#### Scenario: Log after a result [unit]
- **WHEN** the user runs `this.value` and activates "Log to console"
- **THEN** `logExpression` is called with that expression and "Logged to console" is announced

### Requirement: Still activating line
For a selected component whose activation is still running the inspector SHALL show "Still activating (<s> s)." or "Still activating." when the start is unknown, and, when a descendant is activating too, "Waiting for <child>." with <child> as a link (`aria-label` "Select <child> in Components") to the deepest one. When the selected component settles it SHALL announce "<name> finished activating after <s> s".

#### Scenario: Waiting for a child [unit]
- **WHEN** the selected `app` and its descendant `slow-panel` are activating
- **THEN** the inspector says "Still activating" and "Waiting for slow-panel.", and the link selects `slow-panel`

### Requirement: Evaluate on a strict CSP page
Evaluate SHALL keep working on a page whose Content Security Policy blocks `new Function` for page scripts, because DevTools runs the hook call with eval allowed. When creating the function still throws an `EvalError`, `evaluateInComponentContext` SHALL return `{ success: false, error: 'csp' }` and the inspector SHALL show "This page's Content Security Policy blocks Evaluate." in a `role=alert` element. Other evaluation errors SHALL keep their text.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** the inspector shows "This page's Content Security Policy blocks Evaluate."

#### Scenario: Strict CSP in Chrome [e2e]
- **GIVEN** the Aurelia 2 fixture is served with `Content-Security-Policy: script-src 'self'; object-src 'none'`, so page code gets an `EvalError` from `new Function`
- **WHEN** the user selects `app`, runs `this.users.length` and presses Log to console
- **THEN** the result is `2` with no alert, "Logged to console" is announced, the Components tree lists `user-card` and the Timeline records a click

### Requirement: Nested rows start under their group header
Every nesting level SHALL indent exactly one step (`--space-4`, 12 px). In every inspector section (each top-level section, each Internals group, and any section inside another), the first visible content of each child row SHALL start one indent step right of the left edge of its header's disclosure (12 px, ± 2 px), never flush with it.

#### Scenario: Controller rows under their header [e2e]
- **GIVEN** the inspector shows a component with Internals and Controller open
- **WHEN** the first Controller row and the Controller header's disclosure are measured
- **THEN** the row's content starts one indent step right of the disclosure's left edge (12 px, ± 2 px)

#### Scenario: Every section and Internals group [e2e]
- **GIVEN** Internals is open and each section and group with rows on the fixture is open
- **WHEN** each child's first visible content and its header disclosure are measured, at sidebar width and at a wide panel width
- **THEN** each child starts 12 px (± 2 px) right of its disclosure

#### Scenario: Aurelia 1 [e2e]
- **GIVEN** the Aurelia 1 fixture and Internals > Controller open
- **THEN** the first Controller row starts one indent step right of the Controller header's disclosure

### Requirement: One indent rule per nesting level
A nesting level SHALL indent its header and its body from one rule, the same on the Elements sidebar and the Aurelia panel, at narrow and wide widths, on Aurelia 2 and Aurelia 1.

#### Scenario: Both surfaces [e2e]
- **GIVEN** Internals > Controller is open in the Elements sidebar and in the Aurelia panel for the same component
- **THEN** the offset between the Controller header disclosure and its first row is the same on both (± 1 px)

### Requirement: One indent step per property depth
Nested property rows SHALL step exactly 12 px right per depth level relative to their parent row, in every section, on both surfaces.

#### Scenario: Expanded object [e2e]
- **WHEN** the user expands an object property and one of its object children
- **THEN** the child row starts 12 px (± 1 px) right of its parent row and the grandchild 12 px (± 1 px) right of the child

### Requirement: Turn on only turns on
The "Turn on" button in the inspector's Updates section SHALL set Track updates on and never off, on the Elements sidebar and the Aurelia panel. Alt+U SHALL keep toggling.

#### Scenario: Pressed twice [unit]
- **GIVEN** Track updates is off
- **WHEN** the "Turn on" handler runs twice
- **THEN** Track updates is on

#### Scenario: Already on [unit]
- **GIVEN** Track updates was turned on in another surface and the inspector has not re-rendered yet
- **WHEN** the "Turn on" handler runs
- **THEN** Track updates stays on

### Requirement: Built-in values are readable
The inspector, the Store and Messaging payloads and Copy SHALL show a `Date` as `Date <ISO text>` (an invalid date as `Invalid Date`), a `RegExp` as its source with flags, a `URL` as `URL <href>` and an `Error` as `<name>: <message>` (only the name when the message is empty), also inside one-line previews of objects, on Aurelia 1 and Aurelia 2.

#### Scenario: Preview texts [unit]
- **WHEN** `previewValue` gets `new Date(Date.UTC(2026, 11, 7, 10))`, `/a+/g`, `new URL('https://example.com/a?b=1')`, `new TypeError('boom')` and `new Error('')`
- **THEN** it returns `Date 2026-12-07T10:00:00.000Z`, `/a+/g`, `URL https://example.com/a?b=1`, `TypeError: boom` and `Error`

#### Scenario: Invalid date [unit]
- **WHEN** `previewValue` gets `new Date('x')`
- **THEN** it returns `Invalid Date`

#### Scenario: Nested preview [unit]
- **WHEN** `previewValue` gets `{ created: new Date(0) }`
- **THEN** it returns `{created: Date 1970-01-01T00:00:00.000Z}`

#### Scenario: Payload and Copy [unit]
- **WHEN** `sanitizeForTransport(new Date(0))`, `toJson(/a/g)` and `toJson(new TypeError('x'))` run
- **THEN** they give `"1970-01-01T00:00:00.000Z"`, `"/a/g"` and JSON with `name` "TypeError" and `message` "x"

### Requirement: Built-in value rows
Date, RegExp and URL rows SHALL NOT be expandable. RegExp and URL rows SHALL NOT be editable; a Date row (Invalid Date included, also from another realm) SHALL have the type `date` and `canEdit: true` with its value text unchanged, and is edited as component-live-state "Date values are edited with a date and time field" describes. An Error row SHALL expand to read-only rows `name`, `message`, `stack` and, when set, `cause`.

#### Scenario: Date row is a leaf [unit]
- **WHEN** a component property holds `new Date(0)` and the hook describes it
- **THEN** the row has `canExpand: false`, `canEdit: true`, the type `date` and the value `Date 1970-01-01T00:00:00.000Z`

#### Scenario: Invalid and other-realm dates [unit]
- **WHEN** a property holds `new Date('x')`, and another holds a `Date` from an iframe
- **THEN** both rows have the type `date` and `canEdit: true`, with the values `Invalid Date` and `Date <ISO>`

#### Scenario: Error row expands [unit]
- **WHEN** a property holds `new TypeError('boom', { cause: 'x' })` and the user expands it
- **THEN** the rows are `name`, `message`, `stack` and `cause`, none editable

#### Scenario: In Chrome [e2e]
- **WHEN** the user selects the fixture component `plain-note` (Aurelia 1 and 2) whose `createdAt` is `new Date(Date.UTC(2026, 11, 7, 10))`
- **THEN** the inspector row `createdAt` reads `Date 2026-12-07T10:00:00.000Z`, has no expand arrow and has the title "Click to edit" on its value

### Requirement: Large collections in groups
An array, Map or Set with more than 100 entries SHALL expand into group rows of 100 named `[<first> … <last>]`, and with more than 10 000 entries into groups of 10 000 that open into groups of 100. A Map or Set SHALL keep its `size` row first. Expanding a group SHALL return only the rows of its range. This SHALL work on Aurelia 1 and Aurelia 2.

#### Scenario: Three groups [unit]
- **WHEN** a property holds an array of 250 numbers and the user expands it
- **THEN** the rows are `[0 … 99]`, `[100 … 199]` and `[200 … 249]`

#### Scenario: One group's rows [unit]
- **WHEN** the user expands `[100 … 199]`
- **THEN** exactly 100 rows named `100` to `199` are returned

#### Scenario: Two levels [unit]
- **WHEN** an array has 25 000 items
- **THEN** the rows are `[0 … 9999]`, `[10000 … 19999]` and `[20000 … 24999]`

#### Scenario: Small arrays unchanged [unit]
- **WHEN** an array has 100 items
- **THEN** it expands to 100 item rows and no group

#### Scenario: Map [unit]
- **WHEN** a Map has 150 entries
- **THEN** the rows are `size`, `[0 … 99]` and `[100 … 149]`

#### Scenario: In Chrome [e2e]
- **WHEN** the user selects the fixture component `plain-note` (Aurelia 1 and 2), expands its 250-item `bigList`, then `[200 … 249]`
- **THEN** a row `249` is shown, and editing item `150` to 7 shows 7 when the component is selected again

### Requirement: Group rows
A group row SHALL show its name and disclosure only (no value, edit control, More actions, copy or Log to console), with the title "Items <first> to <last>", and SHALL add no segment to the edit path of the rows inside it.

#### Scenario: Edit path through a group [unit]
- **WHEN** the user edits item `150` inside `[100 … 199]` of `items`
- **THEN** the write uses the path `['items', 150]`

#### Scenario: No actions on a group [unit]
- **WHEN** a group row renders
- **THEN** it has no edit control and no More actions button

### Requirement: Show in Services on Aurelia 1
On Aurelia 1, a custom element's DI rows SHALL offer Show in Services, and the More actions item "Show in Services" (Alt+S) SHALL be shown, as on Aurelia 2.

#### Scenario: Shown [unit]
- **WHEN** the selected component is an attached Aurelia 1 custom element and the panel provides `showContainer`
- **THEN** the More actions menu has "Show in Services" and Alt+S calls it

#### Scenario: Dependency [e2e]
- **WHEN** on the v1 fixture the user selects `counter` and presses Show in Services on `EventAggregator`
- **THEN** the Services tab shows Root container with `EventAggregator` selected

#### Scenario: Own container [e2e]
- **WHEN** on the v1 fixture the user selects `service-scope` and presses Alt+S
- **THEN** the Services tab selects the `service-scope` container, which lists `ScopedCounter`

### Requirement: Scope chain section
Internals SHALL have a "Scope chain" subsection after Lifecycle hooks, loaded through `getScopeChain` with the other Internals sections (an Elements selection that is not a component asks with `{ nodeId }`) and hidden when the chain has only the component's own frame. It SHALL start with "Bindings on <name> look up names in these scopes, nearest first. …" and show one disclosure per frame at the same level, rows one indent step in, read-only, with Copy and Log to console as on other values.

#### Scenario: Hidden with one frame [unit]
- **WHEN** the chain has only the component's own frame
- **THEN** no "Scope chain" subsection is rendered

#### Scenario: Fixture user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture (default and production builds) and Internals > Scope chain is expanded
- **THEN** it lists `user-card view-model`, `repeat.for="user of users" · item 2 of 2` (the fixture has two users) and `app view-model`

#### Scenario: Copy and log a value [unit]
- **WHEN** a value row of a frame has the focus and the user presses Alt+L, or presses its Copy button
- **THEN** the page's live value is logged to its console, or copied

### Requirement: Scope chain frame marks
The own frame SHALL carry the tag "this component" (not expandable, title "Its values are under Properties"); other component frames the tag "boundary" and a "Select" text button. A divider "Reached only with $parent" SHALL come before the first frame past the first boundary that bindings on the element reach (the component's own frame does not count), with the frames below dimmed.

#### Scenario: Frames and Select [unit]
- **WHEN** the chain is user-card, `repeat.for="user of users" · item 2 of 4`, app (boundary) and a Context object past app
- **THEN** the labels render in that order with the divider before the Context object, and "Select" on app selects app's component id

### Requirement: Scope chain hidden rows and errors
A shadowed row SHALL carry the tag "hidden" (title "A nearer scope also has <name>; bindings read that one."). A failed load SHALL show the shared state notice with retry label "Scope chain".

#### Scenario: Hidden row [unit]
- **WHEN** app's frame lists `user` in `hidden`
- **THEN** its `user` row carries the tag "hidden" with that title and has no More actions

#### Scenario: Retry [unit]
- **WHEN** `getScopeChain` returns an error and the user activates Retry
- **THEN** the subsection loads again

### Requirement: Repeat context reads the nearest item scope
The "Repeat context" section SHALL show the rows of the nearest repeat or `with` frame of the selected component or node, on Aurelia 2 from the scopes above the component's own scope and on Aurelia 1 including the item local.

#### Scenario: Aurelia 2 user-card [e2e]
- **WHEN** the second user-card is selected on the v2 fixture
- **THEN** Repeat context shows `user` and `$index` with the value 1

#### Scenario: Aurelia 1 user-card [e2e]
- **WHEN** the second user-card is selected on the v1 fixture
- **THEN** Repeat context shows `user` and `$index` with the value 1

### Requirement: Repeat context of an element inside a repeat view
On Aurelia 2, when the Elements selection is an element inside a repeat view with no binding that targets it, Repeat context SHALL show the item of the innermost repeat or `with` view that holds the element, looked up from the nearest custom element above it, the same view Scope chain starts from; a binding that targets the element SHALL keep deciding the item first. On Aurelia 1 the item found through the owning view SHALL include its item local, not only `$index` and the other repeat values.

#### Scenario: Element without bindings in a repeat [unit]
- **WHEN** the selected node is a `div` in the second view of `repeat.for="team of teams"` with no binding of its own and no custom element between it and the repeat
- **THEN** the override context has `team` (the second team) and `$index` 1

#### Scenario: Bound element keeps the binding's scope [unit]
- **WHEN** the selected node is the target of a binding in a repeat view
- **THEN** the result is the binding's scope item, as before

#### Scenario: Repeat inside a child element [unit]
- **WHEN** the selected node is in a repeat inside a child custom element that itself sits in an outer repeat
- **THEN** the item is the child's inner repeat item, not the outer one

#### Scenario: Outside any repeat [unit]
- **WHEN** the selected node is in no repeat or `with` view
- **THEN** no item is returned

#### Scenario: Elements pane on the scopes page [e2e]
- **WHEN** on the v2 fixture with `?scopes` the user selects the second `div.team` in the Elements panel
- **THEN** the Aurelia pane's Repeat context shows `team` with the second team's name and `$index` 1

#### Scenario: Aurelia 1 element names the item [unit]
- **WHEN** on Aurelia 1 the selected node is an `li` in the second view of `repeat.for="message of messages"`, found through its owning view
- **THEN** Repeat context has `message` next to `$index` 1

### Requirement: Custom attribute bindables are editable
The Custom attributes section SHALL be editable like Bindables (single click, Enter, F2, More actions > Edit, nested Add and Delete), writing through the attribute's instance id, and read-only when the component is detached.

#### Scenario: Editable state [unit]
- **WHEN** the selected component has a `highlight` attribute and is attached, then detached
- **THEN** the attribute's property-list is editable, then read-only

#### Scenario: Edit highlight color [e2e]
- **WHEN** `shadow-card` is selected on the v2 fixture and its `highlight` `color` is edited to `red`
- **THEN** the attribute's host outline colour becomes red

### Requirement: Native slot row title
The Definition row Native <slot> SHALL carry the title "Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.", and no Definition row SHALL read "Has slots".

#### Scenario: Native slot row [unit]
- **WHEN** the definition of a component that projects into `<au-slot>` and has no shadow-DOM `<slot>` is shown
- **THEN** there is no Native <slot> row and no row reads "Has slots"

#### Scenario: Native slot used [unit]
- **WHEN** the definition of a component with a shadow DOM `<slot>` is shown
- **THEN** the row reads "Native <slot>: Yes" with the title above

### Requirement: Aurelia 1 literal keys in template values
The hook SHALL evaluate Aurelia 1 constant nodes (`LiteralPrimitive`, `LiteralString`) like Aurelia 2 `PrimitiveLiteral` when it reads a binding's member value, so a keyed access with a constant key has a value in the Template section on both versions.

#### Scenario: Aurelia 1 keyed access [unit]
- **WHEN** the hook reads the value of an Aurelia 1 binding `items[0].name` whose key node is a `LiteralPrimitive` 0
- **THEN** the binding's member value is `items[0]`

### Requirement: Errors section keeps the newest 200
The inspector SHALL keep at most 200 errors for the shown component, the newest ones, newest first, and SHALL add pushed errors without rebuilding the rows already shown.

#### Scenario: 300 errors [unit]
- **WHEN** 300 errors are pushed for the selected component
- **THEN** the Errors section lists 200, newest first

### Requirement: Errors pushed during a load are kept
When an error for the shown component is pushed while the inspector is loading the component's error log, the inspector SHALL keep it: the shown list SHALL be the loaded errors plus the pushed ones not in them, each once, newest first, at most 200.

#### Scenario: Push during the load [unit]
- **WHEN** an error is pushed after the error log read started and before it answered, and the answer does not hold it
- **THEN** the Errors section shows it on top after the answer

#### Scenario: Push also in the answer [unit]
- **WHEN** a pushed error is also in the answer
- **THEN** it is shown once

### Requirement: Element values on the page
A property row whose value is a DOM element SHALL draw the page overlay around that element while the pointer is over the row, when Hover highlight is on, and clear it when the pointer leaves. The row menu of a row whose value is a DOM node SHALL offer "Reveal in Elements", which selects the node in the Elements panel and announces the result. Rows of other types SHALL NOT offer it.

#### Scenario: Hover an element row [e2e]
- **WHEN** the pointer moves over the row of a component property holding an element
- **THEN** the overlay box covers that element, and it goes when the pointer leaves

#### Scenario: Reveal an element value [e2e]
- **WHEN** the user picks Reveal in Elements on that row
- **THEN** the Elements panel selects that element

#### Scenario: Menu only on node rows [unit]
- **WHEN** the row menu opens on a string row
- **THEN** it has no Reveal in Elements item

### Requirement: Route section from the router on Aurelia 1
When a view-model has no `routeConfig`, the Route section SHALL take the route path and params from the router snapshot node whose `componentId` is the inspected component, on Aurelia 1 as on Aurelia 2. A `routeConfig` set by the app SHALL still be read first.

#### Scenario: Without routeConfig [unit]
- **WHEN** a v1 routed controller without `routeConfig` is the component of the active `users/:id` node at `/users/1`
- **THEN** `extractRouteInfo` returns `currentRoute: '/users/1'` and the param `id` = `1`

#### Scenario: With routeConfig [unit]
- **WHEN** the view-model has `routeConfig.route` `users/:id`
- **THEN** `currentRoute` is `users/:id` as before

#### Scenario: Fixture [e2e]
- **WHEN** the user selects `user-detail` on `/users/1` of the Aurelia 1 fixture
- **THEN** the Route section shows `/users/1` and `id 1`

### Requirement: Router hooks in the Lifecycle hooks list
The Lifecycle hooks list SHALL also list the router hooks the view-model implements, after the lifecycle hooks, each marked "(router)" with Open in Sources and Open in editor: `canLoad`, `loading`, `loaded`, `canUnload`, `unloading` on Aurelia 2 and `canActivate`, `activate`, `canDeactivate`, `deactivate` on Aurelia 1. Router hooks that are not implemented SHALL NOT be listed, and the header count SHALL cover both kinds.

#### Scenario: Aurelia 2 [unit]
- **WHEN** a v2 view-model implements `attached` and `loading`
- **THEN** the snapshot lists `attached` and then `loading` with `router: true`, and no other router hook

#### Scenario: Aurelia 1 source [unit]
- **WHEN** Open in Sources is asked for `activate` of a v1 routed component
- **THEN** `lifecycleHookSource` returns the view-model's `activate` function

#### Scenario: Fixtures [e2e]
- **WHEN** the user selects `user-detail` on the Aurelia 2 and on the Aurelia 1 fixture
- **THEN** its router hook row shows "(router)" and Open in Sources opens the hook

### Requirement: Watches list in Definition
On Aurelia 2, a Definition Watches row with a count above 0 SHALL expand to one line per watch: its expression (or "function") and Open in Sources and Open in editor for its callback. Without a watch, and on Aurelia 1, there SHALL be no Watches row.

#### Scenario: Watches list [e2e]
- **WHEN** `counter` is selected on the v2 fixture and Definition › Watches is expanded
- **THEN** it lists `value` and Open in Sources opens its `logValue` callback

#### Scenario: Watch rows [unit]
- **WHEN** the definition has two watches, one with a member-name callback and one with a function callback
- **THEN** the Watches row shows 2 and expands to two lines whose buttons ask `openMemberSource` and `openWatchSource`

### Requirement: Computed rows open their source
Each Computed row SHALL have Open in Sources and Open in editor at the right end of the row (shared `open-actions`), opening the getter, or the setter when the property has no getter, on Aurelia 1 and 2. A failure SHALL show "Could not open <name> in Sources: <reason>" where the Lifecycle hooks show theirs.

#### Scenario: Getter in Sources [unit]
- **WHEN** Open in Sources is clicked on the Computed row `doubled`
- **THEN** the debug host is asked `openMemberSource(id, 'doubled')`

#### Scenario: Setter-only accessor [unit]
- **WHEN** the hook reads the member source of an accessor with only a setter
- **THEN** it returns the setter's original function

#### Scenario: Observed getter [unit]
- **WHEN** Aurelia 2 has replaced the getter `doubled` with the instance accessor of its computed observer
- **THEN** the hook returns the class's getter, not the observer's accessor

#### Scenario: Both fixtures [e2e]
- **WHEN** Open in Sources is used on Computed `doubled` of `counter` on the v2 and the Aurelia 1 fixture
- **THEN** Sources opens at the getter

#### Scenario: Computed rows under the filter [e2e]
- **WHEN** the property filter on `counter` is `doub` and then a text only a value holds
- **THEN** the Computed row `doubled` shows for the first and is hidden for the second

#### Scenario: Getter with @computed [unit]
- **WHEN** the member source of an Aurelia 2 getter with `@computed` is read, before and after something observes it
- **THEN** the hook returns the app's getter each time, no getter ran, and the app's own observer of the getter works afterwards

### Requirement: Watch callbacks open their source
The hook SHALL answer `getWatchSource(componentId, index)` with the original of the watch's callback function, the member's source when the callback is a member name, and `{ error: 'Watch not found' }` for an unknown index.

#### Scenario: Function and member callbacks [unit]
- **WHEN** `getWatchSource` is asked for a watch with a function callback and for one with a member-name callback
- **THEN** it returns the function's original and the member's source

#### Scenario: Unknown index [unit]
- **WHEN** the index is past the watch list
- **THEN** it returns `{ error: 'Watch not found' }`

### Requirement: Event bindings open the called member
A Template section event binding whose expression is a call of a view-model method (`click.trigger="save()"`, Aurelia 1 `click.delegate`/`trigger` too) SHALL have Open in Sources and Open in editor for that method. Any other expression SHALL show no button.

#### Scenario: Member call [unit]
- **WHEN** the template snapshot reads `click.trigger="save()"` and `click.trigger="count = 1"`
- **THEN** the first carries member `save` and the second no member

### Requirement: More built-in values are readable
The inspector, the Store and Messaging payloads and Copy SHALL show typed arrays as `<Tag>(<length>) [<first items>, …]`, `DataView`, `ArrayBuffer` and `SharedArrayBuffer` as `<Tag>(<byteLength>)`, every `Temporal.*` value as `<Tag> <its string>`, and `WeakMap`, `WeakSet`, `WeakRef` and `Promise` by name with a title saying why nothing is listed, on Aurelia 1 and Aurelia 2, also inside one-line previews.

#### Scenario: Preview texts [unit]
- **WHEN** `previewValue` gets `new Uint8Array(1024)`, `new Float64Array([1, 2, 3])`, `new ArrayBuffer(16)`, `new DataView(new ArrayBuffer(16))`, a `Temporal.PlainDate` for 2026-12-08 (or a stub with that tag and prototype `toString`), `new WeakMap()`, `new WeakSet()`, `new WeakRef({})` and `Promise.resolve(1)`
- **THEN** it returns `Uint8Array(1024) [0, 0, 0, …]` (capped as arrays), `Float64Array(3) [1, 2, 3]`, `ArrayBuffer(16)`, `DataView(16)`, `Temporal.PlainDate 2026-12-08`, `WeakMap`, `WeakSet`, `WeakRef` and `Promise`

#### Scenario: Large typed array preview stays cheap [unit]
- **WHEN** `previewValue` gets a `Float64Array(1_000_000)`
- **THEN** `Object.keys` is never called on it and the call takes under 1 ms

#### Scenario: Payload and Copy [unit]
- **WHEN** `sanitizeForTransport` and `toJson` get a `Uint8Array([1, 2])`, a Temporal stub and a `WeakMap`
- **THEN** they give `[1, 2]`, the Temporal string and `"[WeakMap]"`

### Requirement: Typed array rows
A typed array row SHALL expand like an array (items in groups of 100, groups of 10 000 above 10 000 items); its numeric items SHALL be editable in place and store the number as the page would; `BigInt64Array` and `BigUint64Array` items SHALL be read-only; a typed array row SHALL offer no Add item and its items no Delete. An `ArrayBuffer` or `SharedArrayBuffer` row SHALL expand to a read-only `byteLength` row, a `DataView` row to `byteLength` and `byteOffset`.

#### Scenario: Million items [unit]
- **WHEN** a `Float64Array(1_000_000)` row is expanded
- **THEN** it shows 100 groups of 10 000 items

#### Scenario: Item edit [unit]
- **WHEN** item 0 of a `Uint8Array` is set to `7` through the path edit
- **THEN** the array holds 7 at index 0

#### Scenario: BigInt items [unit]
- **WHEN** a `BigInt64Array` row is expanded
- **THEN** its item rows have `canEdit: false`

#### Scenario: Value zoo in Chrome [e2e]
- **WHEN** on each fixture with `?values` the user selects `value-zoo`, expands `bytes` and sets `bytes[0]` to 7
- **THEN** the previews read as above, `bytes` shows groups starting `[0 … 99]`, and after "Read bytes" the page shows 7

### Requirement: Values that cannot be listed
`Temporal` values, `WeakMap`, `WeakSet`, `WeakRef` and `Promise` rows SHALL NOT be expandable or editable.

#### Scenario: WeakMap row is a leaf [unit]
- **WHEN** a component property holds `new WeakMap()` and the hook describes it
- **THEN** the row has no expansion and `canEdit` is false

### Requirement: Linear key listing
Listing an object's own keys for its rows SHALL take time linear in the number of keys.

#### Scenario: Fifty thousand keys [unit]
- **WHEN** `getDebugPropertyKeys` gets an object with 50 000 own keys
- **THEN** it returns 50 000 keys without an `indexOf` de-duplication, in under 50 ms

### Requirement: Computed setter rows show and edit their value
A Computed row whose accessor has a getter and a setter SHALL show its current value, read when the section loads, when Aurelia already runs that getter, and SHALL be editable in place for string, number, boolean, null and undefined values, on Aurelia 1 and 2. Object and array values SHALL NOT be editable. Getter-only rows follow "Getter-only Computed values". The row SHALL keep its source, watch and log actions.

#### Scenario: Setter row is a typed, editable row [unit]
- **WHEN** `extractComputedProperties` reads a view-model whose framework observers hold `displayName`, with `get displayName()` / `set displayName(v)` and `get initials()` without a setter
- **THEN** `displayName` has a row with type `string` and `canEdit` true, and `initials` has no row

#### Scenario: Unobserved getters do not run [unit]
- **WHEN** the Computed rows are read for a view-model with a counting getter-only `get report()` and a counting unobserved `get draft()` / `set draft(v)`
- **THEN** neither getter ran, `report` has no row and `draft` is a not-yet-read row

#### Scenario: Aurelia 1 computedFrom getter [unit]
- **WHEN** an Aurelia 1 view-model has `get fullName()` with `dependencies` and a setter
- **THEN** `fullName` has a row with its value

### Requirement: Computed setter writes
A commit on a Computed setter row SHALL write through the setter (on Aurelia 2 through the property's observer) and the row SHALL then show what the getter returns; a setter that throws SHALL show its message at the row.

#### Scenario: Aurelia 2 write goes through the observer [unit]
- **WHEN** `"Ada"` is committed on the v2 accessor `displayName`
- **THEN** the observer's `setValue` is called with `"Ada"` and the row shows the getter's new value

#### Scenario: Aurelia 1 write runs the setter [unit]
- **WHEN** `"Ada"` is committed on a plain accessor of an Aurelia 1 view-model
- **THEN** the setter runs with `"Ada"`

#### Scenario: Throwing setter [unit]
- **WHEN** the setter throws `Error('read only now')`
- **THEN** the row shows "read only now" and the value is unchanged

#### Scenario: Object value [unit]
- **WHEN** the setter row's current value is an object
- **THEN** the row has no edit control

#### Scenario: Edit through the setter in Chrome [e2e]
- **WHEN** on each fixture the user selects `user-card` and sets Computed `displayName` to `Ada`
- **THEN** the page text bound to the card's `name` reads `Ada` and the row shows `Ada`

### Requirement: Declared in line for projected content
On Aurelia 2, when the component whose template declared the selected custom element differs from its nearest custom-element ancestor with framework elements skipped, the inspector header SHALL show "Declared in <name>", the name a link that selects that component in Components (in the Elements pane: opens the Aurelia panel with it selected). Composed and routed content and every Aurelia 1 component SHALL show no such line.

#### Scenario: Projected element [unit]
- **WHEN** a v2 `user-card` controller is rendered through an `au-slot` of `frame-box` with the outer scope of `app`
- **THEN** its info has `declaredIn` naming `app`

#### Scenario: Inside a repeat in the projection [unit]
- **WHEN** the projected `user-card` sits in a repeat view inside the projected content
- **THEN** `declaredIn` still names `app`

#### Scenario: Ordinary child, composed and routed [unit]
- **WHEN** the selected controller is a non-projected child, a composed component or a routed component
- **THEN** its info has no `declaredIn`

#### Scenario: Aurelia 1 [unit]
- **WHEN** an Aurelia 1 controller is described
- **THEN** its info has no `declaredIn`

#### Scenario: Slots page in Chrome [e2e]
- **WHEN** on the v2 fixture with `?slots` the user selects the projected `user-card`, then activates the link, then selects `frame-box`
- **THEN** the header reads "Declared in app", the link selects `app`, and `frame-box` shows no such line

#### Scenario: Elements pane [e2e]
- **WHEN** the projected `user-card` is selected in the Elements panel and the user activates the link in the Aurelia pane
- **THEN** the pane shows "Declared in app" and the Aurelia panel opens with `app` selected

### Requirement: Object-valued setter rows indent their children
A Computed setter row whose value is an object SHALL expand like a property row, with its children one 12px indent step right of the row's name, and SHALL have no edit control.

#### Scenario: Children one step in [e2e]
- **WHEN** the user expands the Computed setter row `contact` of `user-card` on either fixture
- **THEN** the first child's name starts 12px (within 1px) right of `contact`'s name

#### Scenario: Disclosure and no editor [unit]
- **WHEN** the inspector renders a Computed setter row whose value is an object
- **THEN** the row has a disclosure control and no edit control

### Requirement: Aurelia 1 definition aliases
On Aurelia 1, Internals › Definition SHALL list a custom attribute's aliases and SHALL show "–" for a custom element's; Registered resources SHALL count a `<require>`d aliased resource once.

#### Scenario: Attribute and element [unit]
- **WHEN** `definitionInfo` reads a v1 attribute controller whose behaviour has `aliases` `['hl']` and a v1 element controller
- **THEN** the attribute gives `['hl']` and the element `null`

#### Scenario: Aliased require counted once [unit]
- **WHEN** a v1 element's own view resources hold an attribute under `highlight` and `hl`
- **THEN** its Registered resources list `highlight` once

### Requirement: Answered-by line on injected rows
Each Injected services entry SHALL be one line in the panel and the panes: field (when a field holds it), key (the Services link in the panel), kind, then, joined by " · ", the lifetime (unless unknown) and the answering owner (a select link when it has an owner id, else its name or "a parent container"). When no container answers, the head of the resolver or not-registered text (up to its first ":" or " (") SHALL replace lifetime and owner. No second line, no instance preview.

#### Scenario: Line rendered [unit]
- **WHEN** the inspector renders a dependency `ScopedCounter` (kind class) held in field `counter`, answered by `service-scope` as `singleton` and shadowing the root container
- **THEN** the row reads "counter ScopedCounter class · singleton · service-scope in 2 containers" on one line, `service-scope` is a link, the title contains "from service-scope · singleton" and "also registered in Root container (not used)", and the row has no `.dep-preview`

#### Scenario: No container answers [unit]
- **WHEN** the inspector renders `Lonely` with the not-registered text for a class and no `answeredBy`
- **THEN** the row reads "Lonely class · not registered" and its title holds the full not-registered text

#### Scenario: Unnamed owner [unit]
- **WHEN** a dependency is answered by a container with no owner name and lifetime `unknown`
- **THEN** the row ends with "a parent container" as plain text

#### Scenario: Narrow pane [e2e]
- **WHEN** the user selects `service-scope` on the v2 fixture with the Elements pane about 300 px wide
- **THEN** every Injected services row is one row high, no kind word is visible and the ScopedCounter row shows no shadow count, its title still saying "also registered in"

#### Scenario: Aurelia 1 aggregator in real DevTools [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** its `EventAggregator` row reads "singleton · service-scope" and "in 2 containers", and its title says "also registered in Root container (not used)"

### Requirement: Star button keeps the header height
The inspector header's Star button SHALL NOT make the title line taller than it is without the button, in the panel and the Elements pane, and SHALL keep its visible focus ring.

#### Scenario: Title line height [e2e]
- **WHEN** the user selects `user-card` on either fixture in the panel or the Elements pane
- **THEN** the title line's height is at most its height without the Star button plus 0.5px, and the focused button has an outline the header does not clip

### Requirement: Computed names on one column
Every Computed row's name SHALL start on the same column; a row that can expand SHALL draw its disclosure in the gutter that leaf rows keep empty, and its children SHALL stay one 12px step right of its name.

#### Scenario: Setter name aligned [e2e]
- **WHEN** the user opens Computed for `user-card` on either fixture
- **THEN** the name of the setter row `contact` starts within 1px of the name of a leaf getter row

### Requirement: Aurelia 1 Parent.of dependency in real DevTools
On Aurelia 1, an Injected row for a `Parent.of(Key)` dependency SHALL say that the value comes from the parent container, even when the component's own container registers the key.

#### Scenario: Parent.of row [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** the `Parent.of(EventAggregator)` row says the value comes from the parent container ("Root container"), not from `service-scope`

### Requirement: Inspector for a cached component
Selecting a cached row SHALL show the component in the inspector read-only, with a note naming the template controller that hides it ("Hidden by if: shows again when its condition is true.", or "...is false." for a component in the else branch), and without Reveal in Elements, highlight or any edit control. Open in Sources and Open in editor stay available, as the class is still there.

#### Scenario: Read-only cached component [unit]
- **WHEN** the inspector shows a component whose node has `inactive: true`
- **THEN** the note is shown, Reveal in Elements is absent, no property row offers an edit control and Open in Sources is enabled

### Requirement: Lifecycle hook classes
On Aurelia 2, each hook row SHALL list, one 12px step in, the `@lifecycleHooks` classes that run that hook for the component ("also runs AuditHooks.loading()", or "runs AuditHooks.loading()" when the component does not implement it), read from the controller's `lifecycleHooks` without resolving or creating anything. Each row SHALL keep its Open in Sources and Open in editor in `open-actions` at the right end. Aurelia 1 SHALL list none.

#### Scenario: Snapshot classes [unit]
- **WHEN** a controller's `lifecycleHooks.loading` holds one `AuditHooks` entry
- **THEN** the `loading` hook has `classes [{ name: 'AuditHooks', index: 0 }]`

#### Scenario: No lifecycleHooks [unit]
- **WHEN** the controller has no `lifecycleHooks` (Aurelia 1, or none registered)
- **THEN** no hook has `classes`

#### Scenario: Sub-row [unit]
- **WHEN** the inspector renders a hook with one class
- **THEN** a sub-row one 12px step in reads "also runs AuditHooks.loading()" with Open in Sources and Open in editor at its right end

#### Scenario: Class-only hook row [unit]
- **WHEN** the component does not implement `loading` and `AuditHooks` runs it
- **THEN** the `loading` row has no buttons of its own and its sub-row reads "runs AuditHooks.loading()"

### Requirement: Router hook classes only on routed components
A router hook class (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`) SHALL be listed only on a component a route renders, that is one whose container's parent owns a route context other than the root one, because the router calls those hooks on no other component.

#### Scenario: Router hook class off a routed component [unit]
- **WHEN** `lifecycleHooks.loading` holds `AuditHooks` for a component no route renders, or for the app under the root route context
- **THEN** no `loading` row is listed, while a non-router hook class such as `binding` still is

#### Scenario: Fixture hook class [e2e]
- **WHEN** the user selects `user-detail` on the v2 fixture
- **THEN** Lifecycle hooks lists `loading` with the sub-row "also runs AuditHooks.loading()" one 12px step in, and `nav-bar` lists no hook class

### Requirement: Header and Dependencies under the written name
The inspector header SHALL show a component with a `tag` as the tag with "as <registered name>" muted after it, and Aurelia 1 Definition Registered resources SHALL list a resource required under another name by that name, with the registered name in parentheses.

#### Scenario: Header [unit]
- **WHEN** the inspected component has `name` "user-card" and `tag` "person-card"
- **THEN** the header reads "person-card" with "as user-card" muted after it

#### Scenario: Dependencies by used name [unit]
- **WHEN** a view's registry holds `person-card` for a behaviour with `elementName` `user-card`
- **THEN** Registered resources list "person-card (user-card)", and an aliased attribute is still listed once by its canonical name

#### Scenario: Header and Dependencies [e2e]
- **WHEN** the user selects the required element and then its requiring view on the Aurelia 1 fixture
- **THEN** the header reads "person-card as user-card" and the view's Registered resources list `person-card (user-card)`

### Requirement: More actions survives a fresh read
The inspector's More actions menu SHALL stay open when the inspector re-reads the component it shows, and SHALL close when another component is selected.

#### Scenario: Same component re-read [unit]
- **WHEN** More actions is open for `user-detail` and the inspector receives a fresh read of `user-detail`
- **THEN** the menu is still open

#### Scenario: Another component [unit]
- **WHEN** More actions is open for `user-detail` and `user-card` is selected
- **THEN** the menu is closed

#### Scenario: Elements pane selection [e2e]
- **WHEN** in the Elements pane the user selects `user-detail` and opens More actions right away
- **THEN** the menu stays open with its entries, in 12 of 12 runs

### Requirement: Force a template-controller branch
For a selected template controller the inspector SHALL show one Force line: for `if` the buttons **Show** and **Hide** (Aurelia 1 and Aurelia 2); for `switch` a case picker listing the case values its template declares (Aurelia 2); for `promise` the buttons **Pending**, **Resolved** and **Rejected** (Aurelia 2). Forcing SHALL set the controller's bound value so the chosen branch renders. On Aurelia 1 the `switch` and `promise` lines SHALL NOT show.

#### Scenario: Switch cases [unit]
- **WHEN** a `switch` declares the cases `first` and `second` and the user picks `second`
- **THEN** the picker lists `first` and `second` and the `second` case view renders

#### Scenario: Aurelia 1 if [e2e]
- **WHEN** on the v1 fixture the user selects an `if` controller and presses Hide, then Show
- **THEN** the guarded content leaves the page DOM, then returns, and no Force line for `switch` or `promise` is shown

#### Scenario: Same line in the Elements pane [e2e]
- **WHEN** the user selects in Elements the comment Aurelia leaves in the template controller's place
- **THEN** the Elements pane shows the same Force line

### Requirement: Forced promise values and page errors
A forced Resolved SHALL resolve with `undefined`, an error the page's controller throws while forced SHALL be rethrown unchanged, and a forced Rejected SHALL reject with `Error("Forced by Aurelia DevTools")` without an unhandled rejection reaching the page.

#### Scenario: Promise forced Rejected [unit]
- **WHEN** the user forces a `promise` controller to Rejected
- **THEN** its `catch` view renders with the error "Forced by Aurelia DevTools" and the page's `unhandledrejection` listener is not called

### Requirement: Restore a forced branch
While a controller is forced, a **Restore** button at the right end of the Force line SHALL put it back to what its own binding gives now, by re-evaluating that binding, never from a stored copy.

#### Scenario: Source changed while forced [unit]
- **WHEN** an `if` bound to `show` is forced to Hide, the app sets `show` from `false` to `true`, and the user presses Restore
- **THEN** the guarded content renders

#### Scenario: Restore after a forced promise and switch [e2e]
- **WHEN** on the v2 `?branches` page the user forces the `promise` to Rejected and a `switch` case, then presses Restore on each
- **THEN** the page DOM shows the branch and case the app's own values give

### Requirement: Forced branches end with DevTools
Forced controllers SHALL be restored when DevTools closes. Nothing forced SHALL persist across a reload, and the record of forced controllers SHALL hold no strong reference, so a removed forced controller is freed and is not read during a leak check.

#### Scenario: DevTools closes [unit]
- **WHEN** two controllers are forced and the hook receives the DevTools-closed message
- **THEN** both are restored through their bindings

#### Scenario: Removed while forced [unit]
- **WHEN** a forced controller is removed and a leak check runs its second trip
- **THEN** the controller is not read and the check does not count the forced record as a holder

### Requirement: Computed never lists a bindable
The Computed section SHALL list the view-model's class accessors only. A bindable of the component (Aurelia 2 definition bindables, Aurelia 1 behavior properties or accessors defined by Aurelia 1's bindable descriptor) SHALL NOT appear as a Computed row, on the first read or on any later read of the section. An `@observable` (requirement "Observable fields are properties") SHALL NOT appear as a Computed row either; it is listed under Properties.

#### Scenario: Aurelia 1 user-card after a wait [e2e]
- **WHEN** a `user-card` is selected on the Aurelia 1 fixture, 3 s pass and the Computed section is opened
- **THEN** its rows are `initials`, `isAdmin`, `displayName` and `contact`, and none is `name`, `email` or `role`

#### Scenario: Bindable accessor on the prototype [unit]
- **WHEN** the Computed rows are read for an Aurelia 1 view-model whose prototype has the bindable accessor `email` (with `get.getObserver`) and the getter `initials`
- **THEN** the rows hold `initials` and not `email`

#### Scenario: Aurelia 2 class-level observable [unit]
- **WHEN** the Computed rows are read for an Aurelia 2 view-model whose class has `@observable('status')` (a prototype accessor with `get.getObserver`, no own key) and `status` is not a bindable
- **THEN** the rows do not hold `status`, and the component's Properties hold `status` with its value

#### Scenario: Aurelia 1 observable [unit]
- **WHEN** the Computed rows are read for an Aurelia 1 view-model whose prototype has the `@observable` accessor `step` and the getter `initials`
- **THEN** the rows hold `initials` and not `step`

### Requirement: Selection and service reads free their values
The hook SHALL create the debug values of an override-context read (on Elements selection) and a service-state read inside a read root, so a later read of the same root frees the values of the earlier one.

#### Scenario: Repeated override context reads [unit]
- **WHEN** `getOverrideContextForNode` is called ten times for the same node
- **THEN** the debug-value lookup holds no more entries than after the first call

#### Scenario: Repeated service polls [unit]
- **WHEN** `getServiceState` is called ten times for the same service
- **THEN** every value it stored belongs to a read root and the debug-value lookup holds no more entries than after the first call

### Requirement: Computed reads only getters Aurelia runs
When the Computed section loads, the hook SHALL run a getter only when Aurelia already runs it: an Aurelia 1 getter with `@computedFrom` dependencies or an accessor the framework already observes (Aurelia 2 `$observers`, Aurelia 1 `__observers__`). An `@observable` is not a Computed row, so this section never reads it.

#### Scenario: Observed accessor [unit]
- **WHEN** the framework observers of the view-model hold `displayName`
- **THEN** reading the Computed rows runs the `displayName` getter once

### Requirement: Not-yet-read Computed rows
Any other getter-and-setter Computed row SHALL show `(…)` in its value column as a button named "Read <name>" with the title "Read <name> (runs its getter)", and SHALL run the getter only when that button is activated. The row SHALL then show and edit the value like an eagerly read row.

#### Scenario: Read on click [unit]
- **WHEN** the user activates "Read draft" on the not-yet-read `draft` row
- **THEN** the debug host is asked `readComputed(id, 'draft')` once, and the row shows the returned value and is editable

### Requirement: Debug values are freed when DevTools closes
When DevTools closes, the hook SHALL drop every debug-value root, so no view-model is held for DevTools, and SHALL run each step of its close handling even when an earlier step throws.

#### Scenario: Close frees roots [unit]
- **WHEN** two components were inspected and DevTools closes
- **THEN** looking up any of their debug ids finds nothing

#### Scenario: One step throws [unit]
- **WHEN** a close step (ending a property watch) throws
- **THEN** the debug-value roots are still dropped and the later steps still run

### Requirement: Stale instance ids skip the page scan
A lookup by an `aui-N` instance id that the registry no longer resolves SHALL answer "not found" without scanning the DOM.

#### Scenario: Stale id [unit]
- **WHEN** a section loader is asked for `aui-999`, which the registry does not hold
- **THEN** it returns no component and `querySelectorAll` is not called

### Requirement: Bindings are recognised by shape
The hook SHALL treat a value as a binding only when it is an Aurelia 2 binding instruction (`from`, `to`, `mode` and a string `type`), or has an AST (`ast` or `sourceExpression`) together with a bind method or a target, or its class name contains "binding" and it has an AST or a bind method. Other objects SHALL show their properties.

#### Scenario: Look-alikes are not bindings [unit]
- **WHEN** `{ from: 'a', to: 'b' }` and an instance of `class KeyBindingService {}` are checked
- **THEN** neither is a binding

#### Scenario: Real bindings [unit]
- **WHEN** an Aurelia 2 `PropertyBinding` double with `ast` and `updateTarget`, an Aurelia 1 `Binding` double with `sourceExpression` and `updateTarget`, and an Aurelia 2 instruction `{ from, to, mode: 2, type: 'rg' }` are checked
- **THEN** all three are bindings

### Requirement: Aurelia 2 template expression hints
The Template section SHALL read an Aurelia 2 controller's bindings from `controller.bindings` and an Aurelia 1 controller's from its view, and SHALL NOT read `view` or `$view` from the view-model.

#### Scenario: Aurelia 2 interpolation [unit]
- **WHEN** the Template rows of an Aurelia 2 component with `${firstName}` in its view are read
- **THEN** that row has the expression hint `firstName`

#### Scenario: No view-model getter [unit]
- **WHEN** the view-model has a `view` getter that counts its calls
- **THEN** reading the Template rows does not call it

### Requirement: Evaluate result belongs to one component
The inspector SHALL clear the Evaluate result, its error and the expression it shows a result for when the inspected component changes, and SHALL drop an Evaluate answer that arrives after the component changed. The typed expression SHALL be cleared too; the expression history SHALL stay.

#### Scenario: Component change clears the result [unit]
- **WHEN** `this.value` was run on `counter` and `user-card` is then selected
- **THEN** no result or error is shown, the expression field is empty and the history still lists `this.value`

#### Scenario: Late answer [unit]
- **WHEN** Evaluate runs on `counter`, `user-card` is selected and then the `counter` answer arrives
- **THEN** no result is shown for `user-card`

### Requirement: No made-up bindings row on Aurelia 2
The Properties section of an Aurelia 2 component SHALL NOT show a synthetic `bindings` row built from the controller's bindings. Aurelia 2 property rows SHALL keep their template expression hints. Aurelia 1 follows "Aurelia 1 framework bindings are not properties".

#### Scenario: Aurelia 2 component [unit]
- **WHEN** the info of an Aurelia 2 component whose controller has `bindings` is read
- **THEN** its properties hold no row named `bindings`, and a property shown as `${firstName}` in its view still has the expression hint `firstName`

#### Scenario: Aurelia 1 component [unit]
- **WHEN** the info of an Aurelia 1 component whose view has bindings is read
- **THEN** its properties hold no `bindings` row built from those bindings (changed in round 52, was: start with the `bindings` row)

#### Scenario: Docs screenshots [e2e]
- **WHEN** the docs screenshots are taken
- **THEN** `components.png`, `components-dark.png`, `cached-*.png`, `more-actions.png`, `elements-pane.png` and `sources-pane.png` are unchanged against round 38, `force-branch.png` differs only in that the promise has no `bindings` row, and `aurelia1-components.png` differs only in that `counter` has no `bindings` row

### Requirement: Force a promise branch right after selection
When a `promise` template controller has just been selected and its Force line is shown, pressing Rejected SHALL force the Rejected branch of that controller: the pending and resolved views are removed, Rejected is pressed and the tree row shows the forced badge.

#### Scenario: Aurelia 2 promise forced Rejected [e2e]
- **GIVEN** the Aurelia 2 preview build `?branches` with the panel open
- **WHEN** the `promise` controller is selected and Rejected is pressed as soon as the Force line shows, 30 times in a row on a fresh DevTools each
- **THEN** every time the "branch pending" and "branch resolved" chips are gone, Rejected reads `aria-pressed="true"` and the selected row contains "forced"

### Requirement: Evaluate results of BigInt, Symbol and non-finite numbers
Evaluate SHALL show a BigInt, Symbol or non-finite number result as its preview with its type and SHALL NOT fail with "Object couldn't be returned by value".

#### Scenario: BigInt sum [unit]
- **WHEN** the user evaluates `1n + 1n`
- **THEN** the result is `2n` with the type `bigint`

#### Scenario: NaN [unit]
- **WHEN** the user evaluates `0 / 0`
- **THEN** the result is `NaN` with the type `number`, not `null`

### Requirement: Updates notice on one line
The text "Track updates is off. Turn it on, then repeat the action." and its "Turn on" button SHALL stand side by side, the button's vertical centre within 2 px of the text's; in a narrow pane the text wraps beside the button. Pressing "Turn on" SHALL at once show the update rows or, until another component is selected or tracking ends, "Repeat the action to see its updates.", on the panel, the Elements pane and the Sources pane.

#### Scenario: Aligned [e2e]
- **WHEN** the Updates section is expanded with Track updates off in the panel at 600 px and in the Elements pane at 300 px
- **THEN** the centre of the button's box and the centre of the text differ by at most 2 px

#### Scenario: Turn on shows the result [e2e]
- **WHEN** the user presses "Turn on" in the panel, in the Elements pane and in the Sources pane at a pause, on the v2 and the v1 fixture
- **THEN** that section shows "Repeat the action to see its updates." or update rows, and Settings shows Track updates on

#### Scenario: Another component [unit]
- **WHEN** the user pressed "Turn on" and then selects a component without updates
- **THEN** the section says "No updates yet. They appear here when a binding of this component writes to the page."

### Requirement: Values read again on return keep their type
When a surface is shown again and the selected component's values are read again, an object, array, Map or Set row SHALL stay expandable with its own type; only its preview may change. Aurelia 1 and Aurelia 2.

#### Scenario: Object row after returning [unit]
- **WHEN** `getPropertySnapshot` reads a component with an array `items`, an object `tree` and a string `label`
- **THEN** the rows have types `array`, `object` and `string`

### Requirement: Header More actions menu keys
Opening the inspector header's More actions menu SHALL move focus to its first visible item. ArrowDown, ArrowUp, Home and End SHALL move between visible items. Escape SHALL close the menu, return focus to the More actions button and SHALL NOT reach DevTools (no Console drawer). Focus leaving the menu for anything but its button SHALL close it.

#### Scenario: Keyboard and Escape [unit]
- **WHEN** the user clicks More actions, presses ArrowDown and then Escape
- **THEN** focus moves from the first to the second item, the menu closes, focus is on More actions and the Escape event does not reach `document`

#### Scenario: Escape in real DevTools [e2e]
- **WHEN** More actions is opened on `counter` in the Aurelia panel (v2 and v1) and a trusted Escape is pressed
- **THEN** the menu closes, focus is on More actions and the DevTools Console drawer stays closed

### Requirement: Editor hand-over without an answer is visible
When Open in editor or Open template in editor hands a link to the editor and gets no answer back (a result that is not "Opened …"), the message SHALL show under the inspector header for 6 seconds, in addition to the announcement.

#### Scenario: Sent to the editor [unit]
- **WHEN** Open in editor answers "Sent src/user-card.ts:2 to your JetBrains IDE. … The path is copied."
- **THEN** that text shows under the header, no error notice shows, and it is gone after 6 s; an "Opened …" answer shows nothing

### Requirement: Focus stays on the edited row
After a value edit is committed with the keyboard (Enter), the edited row SHALL have focus, also when a tree refresh or a value push replaces the property list in between. Aurelia 1 and Aurelia 2, in the panel and both panes.

#### Scenario: Keyboard edit on Aurelia 1 [e2e]
- **WHEN** the user focuses a number row of a component on the v1 fixture, presses Enter, types a new value and presses Enter
- **THEN** the value is written and the same row has focus

#### Scenario: List replaced during the commit [unit]
- **WHEN** an edit is committed with Enter while the parent passes a new properties array with the same names
- **THEN** the row with the edited name has focus

### Requirement: Aurelia 1 framework bindings are not properties
On Aurelia 1, the controller's own view bindings SHALL NOT be listed among Properties (the measurement found that the `bindings: Array(n)` row was not a view-model field but a row the hook built from `controller.view.bindings`; they stay under Internals › Controller and Internals › Template). A view-model's own field named `bindings` SHALL be listed.

#### Scenario: Aurelia 1 fixture [e2e]
- **WHEN** `counter` is selected in the panel on the v1 fixture
- **THEN** Properties has no `bindings` row

#### Scenario: Framework field [unit]
- **WHEN** the info of an Aurelia 1 component whose view has bindings is read
- **THEN** Properties has no `bindings` row built from the controller's `view.bindings`, and a property shown as `${firstName}` in its view still has that expression hint

#### Scenario: App field with the same name [unit]
- **WHEN** an Aurelia 1 view-model has its own `bindings` array
- **THEN** Properties lists `bindings` once, with the view-model's own value

### Requirement: Component names are plain links
A component name that selects the component from inside a sentence or list ("Declared in", "Waiting for", Resources "Used by components") SHALL use the plain link style without an icon; icon text buttons SHALL be used only for actions.

#### Scenario: Waiting for [unit]
- **WHEN** the inspector shows "Waiting for user-card"
- **THEN** `user-card` is a `link-btn` without `data-icon`

#### Scenario: Used in [e2e]
- **WHEN** Resources shows `user-card` used in `app` on the v2 fixture
- **THEN** `app` is a plain link and selecting it shows `app` in Components

### Requirement: Evaluate suggests this
When Evaluate fails with "<name> is not defined" and the selected component has a property, a bindable or a getter `<name>`, the error SHALL read "<name> is not defined. Did you mean this.<name>?". The expression history SHALL be cleared when the inspected origin changes.

#### Scenario: Missing this [unit]
- **WHEN** Evaluate runs `value * 2` on a component with a property `value`
- **THEN** the error reads "value is not defined. Did you mean this.value?"

#### Scenario: Unknown name [unit]
- **WHEN** Evaluate runs `nope + 1` and the component has no `nope`
- **THEN** the error reads "nope is not defined"

#### Scenario: Other app [unit]
- **WHEN** the inspected origin changes
- **THEN** the expression history is empty

#### Scenario: Getter [unit]
- **WHEN** Evaluate runs `doubled + 1` on a component with a getter `doubled`
- **THEN** the error reads "doubled is not defined. Did you mean this.doubled?"

### Requirement: Evaluate completes members after this
Typing `this.` at the end of the Evaluate input, optionally followed by a dotted path such as `this.user.address.`, SHALL list the members of the value at that path, starting from the selected component: own fields, getters and the methods of its prototype chain up to `Object.prototype`, sorted by name, without `constructor` and array indices, marked `property` or `method`, filtered by the typed prefix case-insensitively, at most 50.

#### Scenario: Top level [unit]
- **WHEN** the input reads `this.RE` on a component with `count`, `reset()` and `user`
- **THEN** the list shows `reset`, and Tab makes the input `this.reset()`

### Requirement: Evaluate completion reads only the typed path
The page SHALL read the typed path the way Run would and SHALL NOT read the listed members. Text without `this.` at its end SHALL show no list. Ctrl+Space SHALL open the list too; when the text does not end in a `this.` path, it SHALL first put `this.` before the trailing bare word (or at the end).

#### Scenario: Ctrl+Space [unit]
- **WHEN** the input reads `1 + re` and Ctrl+Space is pressed
- **THEN** the input reads `1 + this.re` and the list shows `reset`

#### Scenario: Nested path [unit]
- **WHEN** the input reads `this.user.address.` and Down then Enter are pressed
- **THEN** the page is asked for the members at `['user', 'address']` and the second member is inserted, without running

### Requirement: Evaluate completion is a combobox
The input SHALL be an ARIA combobox with a listbox. Up and Down SHALL move the active option; Tab, Enter or a click SHALL insert it, a method as `name()` with the caret between the parentheses; Escape and blur SHALL close the list. Enter SHALL run the expression when the active option is a field whose name is already typed in full.

#### Scenario: Name typed in full [unit]
- **WHEN** the input reads `this.count` and Enter is pressed
- **THEN** the expression runs and the list closes

#### Scenario: Real DevTools [e2e]
- **WHEN** `this.users.le` is typed in the panel's Evaluate on the app component, then Tab and Enter
- **THEN** the list shows only `property length`, the input becomes `this.users.length` and the result reads `2`; `this.users.ma` lists `method map`

### Requirement: Observable fields are properties
An `@observable` of the view-model SHALL be listed under Properties under its public name, once, as an editable row with its value, after the own fields, on Aurelia 1 and Aurelia 2. An edit SHALL go through the setter, so the `<name>Changed` handler runs.

#### Scenario: Aurelia 1 observable [unit]
- **WHEN** the info of an Aurelia 1 component is read whose prototype has the `@observable` accessor `step` (getter with `dependencies: ['_step']`, setter) and a non-enumerable `_step` holding `1`
- **THEN** Properties has one `step` row with value `1` and no `_step` row

#### Scenario: Aurelia 1 observable after a binding observed it [unit]
- **WHEN** the same accessor's `get.dependencies` has been replaced by an object
- **THEN** Properties still has the `step` row

#### Scenario: Computed getter with a setter stays computed [unit]
- **WHEN** an Aurelia 1 prototype has a `@computedFrom('first')` getter and setter `fullName` and no `_fullName` property
- **THEN** Properties has no `fullName` row

#### Scenario: Aurelia 2 field form listed once [unit]
- **WHEN** an Aurelia 2 view-model has the field-form `@observable step = 1`
- **THEN** Properties has exactly one `step` row with value `1`

#### Scenario: Profile card on both fixtures [e2e]
- **WHEN** on the v1 fixture `/?profile` the user shows the profile card, selects `profile-card` in the panel and edits `step` under Properties to `5`
- **THEN** Properties showed `step` with `1` before the edit, then shows `5`, and the `stepChanges` row went up by one; the same passes on the v2 fixture

### Requirement: Observable detection runs no app code
The hook SHALL tell an `@observable` from property descriptors alone, running no getter but the row's own. Aurelia 1: a prototype accessor with getter, setter, truthy `get.dependencies` and a non-enumerable `_<name>` data property on the same prototype. Aurelia 2: a prototype accessor with a setter and `get.getObserver`, not a definition bindable.

#### Scenario: Detection reads no other getter [unit]
- **WHEN** the info of an Aurelia 1 component is read whose prototype has the `@observable` accessor `step` and a getter `expensive` without a setter
- **THEN** the `expensive` getter did not run

### Requirement: Function values read as functions
A property whose value is a function SHALL be listed with type `function` and the value text `function <name>`, or `function` when it has no name, on every surface and in Copy; it SHALL NOT read `{}`.

#### Scenario: Named and anonymous functions [unit]
- **WHEN** the info of a component is read whose view-model holds `run` (a function named `run`) and `getApi` (an arrow function with no name)
- **THEN** the rows read `function run` and `function`, both with type `function`

#### Scenario: Aurelia 1 lazy resolver [e2e]
- **WHEN** `profile-card` is selected on the v1 fixture `/?profile`
- **THEN** the `getApi` row reads as a function, not `{}`

### Requirement: Pane links select in Elements
In the Elements pane with Follow Elements selection on, a component link SHALL select the component's host element in Elements through `inspect()`, and the pane SHALL follow the new `$0`. A component without a host element (containerless), every link while Follow Elements selection is off, and every link in the Sources pane SHALL show the component in the pane.

#### Scenario: Host revealed [unit]
- **WHEN** the Elements pane follows the selection and the user activates a child link whose host is an element
- **THEN** that host is revealed in Elements and the component is not selected in the pane directly

### Requirement: Injected services in the inspector
The Dependency injection section SHALL show one list "Injected services": declared and held services merged, one row per key, each row one line as in "Answered-by line on injected rows". When the list is empty there SHALL be no section (see "Empty Dependency injection").

#### Scenario: Injected service found in a field [unit]
- **WHEN** the inspector renders a snapshot whose held services hold `ea` → `IEventAggregator` from the root container, singleton
- **THEN** "Injected services" shows one row `ea`, `IEventAggregator`, "singleton · Root container"

#### Scenario: Nothing injected [e2e]
- **WHEN** the user selects `second-note` in the panel on the v2 fixture with `?twoApps`
- **THEN** there is no Dependency injection section

#### Scenario: resolve() component in the panel [e2e]
- **WHEN** the user selects `second-app` in the panel
- **THEN** "Injected services" lists `service` and `events`, and activating `IEventAggregator` opens the Services tab with that registration selected

### Requirement: Empty Dependency injection
When the component injects nothing and the section has no error, the Dependency injection section SHALL NOT be shown. "Not available for this build." SHALL still show. With rows the section SHALL be collapsed, with their number in the header, until the user expands it; a state the user set SHALL be kept.

#### Scenario: First selection with nothing injected [unit]
- **WHEN** the inspector renders a component whose Injected services list is empty
- **THEN** there is no Dependency injection section

#### Scenario: Read failed [unit]
- **WHEN** reading the dependencies fails
- **THEN** the section shows the error with Retry

#### Scenario: Retry finds nothing [unit]
- **WHEN** Retry then finds that nothing is injected
- **THEN** the section is gone and the focus is on the inspector header

#### Scenario: One injected service [unit]
- **WHEN** a component injects one service and no choice is stored
- **THEN** the header reads "Dependency injection (1)" and the section is collapsed

### Requirement: Unused registration flag and row title
When a farther container registers an injected key too, its row SHALL end with "in <n> containers" in the warning colour (hidden below 320 px, no short form), n counting the answering and the shadowed containers. Each row's title SHALL hold "from <owner> · <lifetime>", "also registered in <owners> (not used)" when shadowed, and the full resolver text. The Injected services list SHALL be `role="list"` with `role="listitem"` rows.

#### Scenario: Flag and title [unit]
- **WHEN** the inspector renders a dependency answered by `service-scope` as `singleton` and shadowing the root container
- **THEN** the row ends with "in 2 containers", its title contains "also registered in Root container (not used)", and the list has `role="list"`

#### Scenario: Resolver text in the title [unit]
- **WHEN** the inspector renders a v1 `Lazy.of(ApiClient)` dependency answered by the root container with resolver text "resolved when first used"
- **THEN** the row reads "Lazy.of(ApiClient) singleton · Root container" and its title contains "resolved when first used"

### Requirement: Container hierarchy on one line
The Dependency injection section's "Container hierarchy" SHALL be one line from the root to the component's container ("Root container › app › service-scope"), wrapping when narrow, with the same owner links as before and the current container in the accent colour; the separators SHALL be drawn by CSS so they are not part of the text.

#### Scenario: One line [unit]
- **WHEN** the inspector renders a hierarchy Root container > detached-thing > user-list > user-card
- **THEN** one `.container-tree` element holds the four names in that order, the ancestors with an owner id as `button.container-owner`, and its text content has no "›"

#### Scenario: Two apps [e2e]
- **WHEN** the user selects `second-app` in the panel on the v2 fixture with `?twoApps`
- **THEN** the section's text contains "Container hierarchy Root container second-app" and the hierarchy is one row high at panel width

### Requirement: Getter-only Computed values
A Computed row with only a getter SHALL follow the setter rule: when Aurelia already runs the getter (Aurelia 1 `@computedFrom`, Aurelia 2 an observed accessor or `getObserver`) it SHALL show the value read on section load; otherwise it SHALL show the "(…)" Read button that runs the getter on request. The value SHALL be a property row as that of a setter: an object opens and Copy writes its JSON, but it SHALL NOT be editable. Aurelia 1 and Aurelia 2.

#### Scenario: Observed getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia observes and whose value is 4
- **THEN** the row shows 4 and no Read button

#### Scenario: Unobserved getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia does not run
- **THEN** the row shows the "(…)" Read button and pressing it shows the value

#### Scenario: Copy of an object [unit]
- **WHEN** a getter without a setter returns `{ net: 1, items: [2] }` and the user copies its row
- **THEN** the JSON holds both keys, and the row has no edit

### Requirement: Repeat context order
The repeat detail SHALL show the item value, `$index` and `$length` first. The flags (`$first`, `$last`, `$middle`, `$even`, `$odd`) SHALL stand in the scope chain only, not in the repeat detail nor at the items of the Template section.

#### Scenario: Second of three [unit]
- **WHEN** the repeat item at index 1 of 3 is shown
- **THEN** the detail reads the item, "$index 1" and "$length 3", and the scope chain lists `$middle` and `$odd` as true

### Requirement: Section count slots
Every section header SHALL show its count or state word in parentheses directly after its title, for example "Reactivity (3)" or "Updates (off)", without the parentheses in the accessible name, and no number at zero. Plugin sections SHALL leave the header count slot empty. The Slots section SHALL show "<filled> of <total> filled" (title "<filled> of <total> slots have projected content").

#### Scenario: Slots [unit]
- **WHEN** a component has 2 slots and one has content
- **THEN** the Slots header reads "1 of 2 filled"

### Requirement: Every bindable tells its binding
Each row of the Bindables section SHALL show the mode of its binding after the name, `toView` included, or "not bound" with the title "Default value or a plain attribute" when no binding writes it (user, 2026-12-25). A narrow Sources pane hides these words. Nested rows and other lists SHALL NOT show "not bound".

#### Scenario: Default toView [unit]
- **WHEN** a bindable is bound with `value.bind`
- **THEN** the row shows "toView" with the title "toView: parent → component"

#### Scenario: Plain attribute [unit]
- **WHEN** the page says `highlight="gold"` and the attribute `highlight` is selected
- **THEN** its bindable `color` shows "not bound"

### Requirement: Causes in the Errors section
Each error in the inspector's Errors section that has `causes` SHALL show one muted line "Cause: <message>" per cause, in order, under its message.

#### Scenario: Causes in the Errors section [unit]
- **WHEN** the selected component has an error with `causes: ['network down']`
- **THEN** the error shows the line "Cause: network down" under its message

### Requirement: Computed kind in one place
Every Computed row SHALL show its accessor kind ("get", "set" or "get set") as muted text right after the name, or after the value when the row shows one, with the row actions together at the right end, on Aurelia 1 and 2 (hidden in a narrow Sources pane). The actions SHALL be Sources and Editor, then Copy and the row menu of a property row ("More actions", with the same words and shortcuts), all visible only on hover or focus. A row that shows "(…)" SHALL have no Copy.

#### Scenario: Order of the buttons [unit]
- **WHEN** a Computed row shows the value of `total`, and another one shows "(…)"
- **THEN** the first has Sources, Editor, Copy and "More actions" in this order, and the second has no Copy

#### Scenario: Computed row menu [unit]
- **WHEN** the user opens "More actions" on an observed getter without a setter
- **THEN** the menu lists "Log to console", "Log changes to console" and "Pause when it changes", and the row has no eye, pause or console icon

#### Scenario: Getter and setter rows align [e2e]
- **WHEN** the inspector shows `user-card`'s Computed rows `initials` (getter only) and `displayName` (getter and setter) on the v2 fixture
- **THEN** each row's kind text starts within 16 px after the end of its name or value, not at the row actions

### Requirement: Server HTML row on hydrated apps
In an app started with `Aurelia.hydrate()`, the Definition section SHALL show a "Server HTML" row after Shadow DOM for a custom element: "Adopted" when its controller took over server HTML (it has an `ssrScope`), else "Rendered in the browser". Apps without hydration and Aurelia 1 SHALL show no such row.

#### Scenario: Adopted child [unit]
- **WHEN** the definition of a hydrated app's custom element whose controller has an `ssrScope` is read
- **THEN** the answer has `ssr: 'adopted'` and the row reads "Server HTML: Adopted"

#### Scenario: Client element [unit]
- **WHEN** the definition of a custom element without `ssrScope` in a hydrated app is read
- **THEN** the row reads "Server HTML: Rendered in the browser"

#### Scenario: Not hydrated [unit]
- **WHEN** the definition of an element in an app started with `start()` is read
- **THEN** the answer has no `ssr` field and there is no Server HTML row

#### Scenario: Hydrated child in Chrome [e2e]
- **WHEN** `ssr-child` is selected on the hydrate fixture page and Definition is expanded
- **THEN** it shows "Server HTML: Adopted"

### Requirement: One name per injected service
When a view-model field holds an instance that several keys of one container give (an alias and its target), the Dependency injection row SHALL show one name and put the other keys only in the row's title as "aliases: <keys>". Show in Services SHALL use the shown name. The panel, the Elements pane and the Sources pane SHALL behave alike, on Aurelia 1 and 2.

#### Scenario: Alias and class [unit]
- **WHEN** a held entry for field `http` has keys `HttpClient` and `IHttpClient`
- **THEN** the row's name is `IHttpClient`, no row text contains `HttpClient` alone, and the row title contains "aliases: HttpClient"

#### Scenario: Field name decides [unit]
- **WHEN** a held entry for field `settings` has keys `IAppConfig` and `ISettings`
- **THEN** the row's name is `ISettings` and its title contains "aliases: IAppConfig"

#### Scenario: One key [unit]
- **WHEN** a held entry has the single key `IEventAggregator`
- **THEN** the row's name is `IEventAggregator` and its title has no "aliases:"

#### Scenario: Show in Services uses the shown name [e2e]
- **WHEN** on the v2 fixture the user selects `di-modes` and activates the `settings` row's Show in Services
- **THEN** the Services tab selects the `ISettings` registration

### Requirement: Which injected key is shown
The shown key SHALL be the one whose name without a leading `I` equals the field name ignoring case, else the first interface-style key (`I` followed by a capital), else the first key.

#### Scenario: Interface key over class key [unit]
- **WHEN** a held entry for field `client` has keys `ApiClient` and `IApiClient`
- **THEN** the row's name is `IApiClient`

### Requirement: Updates count
The Updates section's count slot SHALL read "off" while the update-tracking setting is off. With the setting on it SHALL hold, closed, the number of the component's tree row and nothing at zero, in the Elements and Sources panes too, and expanded the number of listed updates or "none". Aurelia 1 and Aurelia 2.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** the Updates header count reads "off"

#### Scenario: Count of listed updates [unit]
- **WHEN** the setting is on and the expanded section lists two updates
- **THEN** the header count reads "2"; with no update it reads "none"

#### Scenario: Closed with updates [unit]
- **WHEN** the setting is on, the section closed and the tree row of the component shows 6
- **THEN** the header reads "Updates (6)"; without an update it reads "Updates"

#### Scenario: Shown again [unit]
- **WHEN** the panel or pane was hidden while the component updated and is shown again
- **THEN** the number is read again

### Requirement: Interpolated attribute names its property
On Aurelia 2 an update of an interpolated attribute SHALL name the properties of the interpolation before its target: "doubled in span.title: "Doubled: 2" → "Doubled: 4"", at most two plain names or paths, then "…" when more was left out. An interpolation without a readable name SHALL read as before.

#### Scenario: One name [unit]
- **WHEN** `title="Doubled: ${doubled}"` of a `span` changes
- **THEN** the row starts with "doubled in span.title: "

#### Scenario: Three names [unit]
- **WHEN** the attribute reads `first`, `last` and `age`
- **THEN** the row starts with "first, last, … in "

#### Scenario: A name and an expression [unit]
- **WHEN** the attribute reads `first` and `age | years`
- **THEN** the row starts with "first, … in "

### Requirement: Kind label for every way of selecting
The inspector's kind label SHALL read "template controller" for a selected component that has force info or a built-in template controller name (`if`, `else`, `repeat`, `with`, `switch`, `case`, `default-case`, `promise`, `pending`, `then`, `catch`, `portal`, `virtual-repeat`, `replaceable`), whether it was picked in the Elements panel, the Components tree or the Sources pane; an attribute SHALL read "custom attribute". A custom element SHALL have no kind label.

#### Scenario: Selected from the tree [unit]
- **WHEN** a `promise` template controller is selected by key and the host reports it as a custom element
- **THEN** the kind label reads "template controller"

#### Scenario: Custom element stays [unit]
- **WHEN** `user-card` is selected by key
- **THEN** no kind label is shown

### Requirement: Built-in template controller Properties start closed
When a built-in template controller is selected, its Properties section SHALL start closed at each selection; the user can open it, and that choice SHALL NOT change the stored open state used for other components.

#### Scenario: Selecting if [unit]
- **WHEN** Properties is stored open and the user selects an `if` template controller
- **THEN** Properties is closed, and selecting `user-card` next shows it open

### Requirement: Binding rows without repeats
A listener binding row SHALL show no mode label. An opened binding detail SHALL show Value, and "Bound no" only when the binding is not bound; it SHALL NOT repeat the type or the mode.

#### Scenario: Listener row [unit]
- **WHEN** the template has `click.trigger="save()"`
- **THEN** its row shows the kind "event" once and no mode label

#### Scenario: Bound binding detail [unit]
- **WHEN** a bound `value.bind` row is opened
- **THEN** the detail shows Value only

### Requirement: Container hierarchy names the component
The container hierarchy's own entry SHALL show the container's owner name, else the selected component's name, and never the word "current".

#### Scenario: No owner name [unit]
- **WHEN** the selected component is `user-card` and its container has no owner name
- **THEN** the entry reads "user-card"

### Requirement: Condition expression on template controller rows
On Aurelia 2, the Template controllers rows of `if`, `switch` and `case` SHALL show the expression of their `value` binding before the active state, read when the Template section is read. An `else` row SHALL show the expression of its `if` and be active when that `if` is not. The Components tree SHALL NOT show it.

#### Scenario: if row [unit]
- **WHEN** the template has `<div if.bind="isEditing">` and `isEditing` is true
- **THEN** the controller row reads "if", "isEditing", "active"

#### Scenario: else row [unit]
- **WHEN** an `else` follows `<div if.bind="isEditing">` and `isEditing` is false
- **THEN** the else row reads "else", "isEditing", "active"

### Requirement: Not observed mark
A Bindables or Properties row whose property Aurelia does not observe SHALL show a dotted underline on its name and the not-observed title of the scenarios below, except a field that `reactivity-section` "Written by the view title" covers. A bindable or `@observable` field without a subscribed observer SHALL instead get `observe: 'unread'` and the unread title of the scenario below. Aurelia 1 and Aurelia 2.

#### Scenario: Not observed field [unit]
- **GIVEN** a v2 field that is neither a bindable nor `@observable`, holds a plain value, and has no subscribed observer
- **WHEN** its row is rendered
- **THEN** the name has the dotted mark and the title "Not observed: changing the field does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not observed.", and the row's value, edit and watch controls are unchanged

#### Scenario: Aurelia 1 advice [unit]
- **GIVEN** a v1 plain field with no observer
- **WHEN** its row is rendered
- **THEN** the title reads "Not observed: changing the field does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not observed." and does not name `@watch`

#### Scenario: Unread bindable or observable [unit]
- **GIVEN** a v1 or v2 bindable, or an `@observable` field, whose observer has no subscriber (for example `@bindable config` with `configChanged()`, used only in code)
- **WHEN** its row or Reactivity chain is read and rendered
- **THEN** it has `observe: 'unread'` and the dotted mark with the title "Not read by this component's view: changing config runs its change callback, if it has one, but updates nothing here.", without the `@observable` advice

#### Scenario: Observed property unchanged [unit]
- **WHEN** a property has an observer with a subscriber
- **THEN** its row has no `observe` field and no mark

### Requirement: Mark scope and description
Names that start with `$` or `_` and rows inside an expanded value SHALL NOT be marked. A marked row SHALL carry its title as the row's accessible description. A getter-only Computed row SHALL carry it on its first focusable control (the Read button, else the Sources action).

#### Scenario: Internal names and description [unit]
- **WHEN** rows `_cache` and `$controller` have no observer, and `note` has none
- **THEN** only `note` has `observe: 'none'`, and its rendered row has the title as `aria-description`

#### Scenario: Dirty-checked getter-only row [unit]
- **WHEN** a v1 getter-only Computed row is dirty-checked
- **THEN** its first focusable control has the dirty-check title as `aria-description`

### Requirement: Code fields and getters are not marked
The not-observed mark SHALL be left out for getters and setters, functions, DOM nodes, class instances whose class is not Object or Array, and fields the DI section lists as injected. Dirty-checked and Not read marks SHALL stay. Aurelia 1 and Aurelia 2.

#### Scenario: Code fields are not marked [unit]
- **GIVEN** fields `ea` (injected, listed in DI), `noteEl` (a DOM element), `format` (a function) and `cache` (an instance of class `LruCache`), none observed
- **WHEN** their rows are rendered
- **THEN** none of them has the dotted mark

#### Scenario: Getters are not marked as not observed [unit]
- **GIVEN** a getter `displayName` that no binding reads and that is not dirty-checked
- **WHEN** its Computed row and its Reactivity getter row are rendered
- **THEN** neither has a dotted mark; a dirty-checked getter keeps the Dirty-checked mark

### Requirement: Dirty-checked mark
A getter that Aurelia polls SHALL show the same mark with a dirty-check title: on Aurelia 1 "Dirty-checked: Aurelia re-reads <name> every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change."; on Aurelia 2 "Dirty-checked: Aurelia cannot observe <name> (its getter is not configurable) and re-reads it on a timer.".

#### Scenario: Aurelia 1 getter without computedFrom [unit]
- **GIVEN** a v1 view-model whose getter `displayName` has no `@computedFrom` and is in `DirtyChecker.tracked`
- **WHEN** its Computed rows are read
- **THEN** the `displayName` row has `observe: 'dirty'` and the rendered name has the dirty-check title naming `@computedFrom`

#### Scenario: Aurelia 2 non-configurable getter [unit]
- **GIVEN** a v2 view-model with a non-configurable getter read by a binding, so `IDirtyChecker.tracked` holds it
- **WHEN** its Computed rows are read
- **THEN** the row has `observe: 'dirty'` and the v2 dirty-check title

#### Scenario: Marks in Chrome [e2e]
- **WHEN** `flow-card` (`?flow`) is selected on each fixture, whose `state` getter the template reads (no `@computedFrom` on Aurelia 1, not configurable on Aurelia 2)
- **THEN** the Computed `state` name has the mark and the version's dirty-check title, and `counter`'s `value` row has none

### Requirement: Marks never create observers
The hook SHALL decide both marks from the observers and the dirty checker's tracked list that already exist. It SHALL NOT create an observer, run a getter or register a service to find out.

#### Scenario: Read leaves state alone [unit]
- **WHEN** the rows of a v1 and a v2 view-model are read
- **THEN** `__observers__`, `$observers` and the dirty checker's `tracked` list are unchanged and no getter ran

### Requirement: Template rows of the selected element
When the inspector shows a component because an element inside it was selected in the Elements panel, the Template section's binding rows that target that element SHALL come first, keep their relative order, and carry an accent edge with no selection fill (the binding-kind stripe stays), with the title "Binds <label>, the selected element" on the target. Other selections SHALL show the Template section as before. Elements pane and panel; Aurelia 1 and 2.

#### Scenario: Marked rows first [unit]
- **GIVEN** `counter`'s Template lists four bindings and the selection result names `binding-2` and `binding-3`
- **WHEN** the Template section renders
- **THEN** `binding-2` and `binding-3` come first with the accent edge, the title and the `aria-description`, followed by the others in their order, and no row has the selection fill

#### Scenario: Selected from the tree [unit]
- **WHEN** `counter` is selected from the Components tree
- **THEN** no Template row is marked and the order is unchanged

#### Scenario: Binding inside a view [unit]
- **GIVEN** the selected element's `click.trigger` sits in a rendered `if` view
- **WHEN** the Template section renders
- **THEN** no row is marked for it, since the view's bindings are not Template rows; the note still names it

### Requirement: Selected element rows are announced
A Template row marked for the selected element SHALL carry "Binds <label>, the selected element" as its binding head's accessible description (`aria-description`).

#### Scenario: Description [unit]
- **WHEN** `binding-2` is marked for the selected `button.increment`
- **THEN** its `.binding-head` has `aria-description` "Binds button.increment, the selected element"

### Requirement: Computed rows not changed in place
Tagging a computed property row for the Inspector SHALL return a new row and SHALL leave the hook's answer as it was.

#### Scenario: Getter and setter row [unit]
- **GIVEN** a hook answer for a getter and setter with `observe: 'none'`
- **WHEN** the Inspector tags it
- **THEN** the shown row has the "get set" tag and no `observe`, and the answer still has `observe: 'none'`

### Requirement: Definition shows only what says something
A Definition row that would say "No", "none", 0 or "–" SHALL be left out. Name, Server HTML and Template SHALL show whenever they apply.

#### Scenario: Plain element [unit]
- **WHEN** the definition has only a name, no slot, no shadow DOM, no resources and no watches
- **THEN** Name is the only row, and the section still shows

### Requirement: Template snapshot holds only what is shown
`getTemplateSnapshot` SHALL answer the bindings and the template controllers of a component and no field that no surface reads.

#### Scenario: Shape [unit]
- **WHEN** the snapshot of a component on Aurelia 1 and on Aurelia 2 is read
- **THEN** it has the keys `bindings` and `controllers` only, and a repeat item has `index` and `value`

### Requirement: Track updates turned off in the section
While the Updates section is open and Track updates is on, its heading SHALL have a button "Turn off" with the title "Turn off Track updates (Alt+U)", which sets Track updates off and never on. Otherwise the button SHALL NOT be there.

#### Scenario: On and open [unit]
- **WHEN** Track updates is on, the user opens Updates and presses "Turn off"
- **THEN** Track updates is off, "Track updates off" is announced and the section offers "Turn on"

#### Scenario: Closed [unit]
- **WHEN** Track updates is on and the section is closed
- **THEN** the heading has no "Turn off"

### Requirement: Updates by cause
Updates with the same cause and time SHALL stand under one head line "<time> <event> → <component>.<method>()", newest first, or "<event> → dispatch <action> in <component>" for one in a template. The selected component SHALL NOT be named. The component SHALL be a link, the method SHALL have Sources and Editor. Without a readable handler the head line SHALL name the element, without a cause it SHALL be the time alone. The rows SHALL NOT repeat it. It SHALL link to its Timeline row, if any.

#### Scenario: One click [unit]
- **WHEN** a click that runs `increment()` causes three updates of `counter` at 12:08:01.926
- **THEN** one head line reads "12:08:01.926 click → increment()" and has three rows below

#### Scenario: No handler [unit]
- **WHEN** the cause has no handler
- **THEN** the head line reads "12:08:01.926 click button.save"

#### Scenario: Handler of another component [unit]
- **WHEN** `basket` is selected and a click ran `apply()` of `voucher-box`
- **THEN** the head line reads "click → voucher-box.apply()" and `voucher-box` selects that component

#### Scenario: Another component in Chrome [e2e]
- **WHEN** `counter` is selected and a click on a button of `app` changes its value, on both fixtures
- **THEN** the head line reads "click → app.increment()" and `app` selects that component

#### Scenario: Older hook [unit]
- **WHEN** the cause names no component
- **THEN** the head line reads "click → apply()" and has neither link nor buttons

### Requirement: Default section states
Without a stored choice "Computed" SHALL be expanded, and "Dependency injection", "Reactivity" and "Internals" SHALL be collapsed. A state the user set SHALL be remembered and win.

#### Scenario: Fresh profile [unit]
- **WHEN** no choice is stored
- **THEN** "Computed" is expanded and "Dependency injection" is collapsed

#### Scenario: Stored choice [unit]
- **WHEN** the user expanded "Dependency injection" and closed "Computed" before
- **THEN** both keep that state

### Requirement: Dotted name opens its explanation
The name of a property that is marked as not observed or not read SHALL be a button. A click, or Enter on it, SHALL expand Reactivity and show and focus the sentence for that name, also when the section has rows for other names. When a row of the section gives the reason, that row SHALL take the focus instead. Enter on the row SHALL keep its meaning.

#### Scenario: Healthy component [unit]
- **WHEN** `counter` has rows in Reactivity and the user presses the dotted name `note`
- **THEN** Reactivity is expanded and holds the sentence for `note`, which has the focus

#### Scenario: Every dotted name [unit]
- **WHEN** a component has eight dotted names and the user presses the eighth
- **THEN** its sentence is shown

#### Scenario: Custom attribute [unit]
- **WHEN** the user presses the dotted name `value` of the custom attribute `tooltip`, and the component has a row `value` too
- **THEN** the sentence for `tooltip.value` has the focus, not that row

#### Scenario: Filter set [unit]
- **WHEN** the property filter hides Reactivity and the user presses a dotted name
- **THEN** the filter is cleared and the sentence has the focus

#### Scenario: By keyboard and mouse [e2e]
- **WHEN** the user clicks the name `note` of `counter`, or presses Enter on it, on the v2 and the v1 fixture
- **THEN** Reactivity is expanded and the sentence for `note` has the focus

### Requirement: Arrows run through Computed
ArrowDown and ArrowUp SHALL move through all rows of the Computed section as through the rows of Properties, across its getters, and in the same way across the attributes of Custom attributes. Aurelia 1 and Aurelia 2.

#### Scenario: Next getter [unit]
- **WHEN** the last row of one getter has the focus and the user presses ArrowDown
- **THEN** the row of the next getter has the focus

### Requirement: Small words stand on the line
In every row of the inspector small words (mode, kind, event, badge) SHALL share the baseline of the name, and a row of one line SHALL be 20px high whether or not it holds hidden buttons.

#### Scenario: Baseline [e2e]
- **WHEN** the bindings and bindables of `counter` are shown on both fixtures
- **THEN** the baselines of name and mode differ by less than 0.5px, and rows with and without an event are 20px high

### Requirement: Validation only where something is validated
The Validation section of the inspector SHALL show only when the view-model holds a validation controller or a binding of its template has a behavior whose name starts with `validate`. When the page cannot say, the section SHALL show.

#### Scenario: Component without validation [unit]
- **WHEN** `nav-bar` is selected on the page with plugins
- **THEN** there is no Validation heading
