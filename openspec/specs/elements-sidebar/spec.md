# elements-sidebar Specification

## Purpose

Defines the Elements-panel sidebar as a narrow quick inspector for the selected element (`$0`) that hands global features off to the Aurelia panel.

## Requirements

### Requirement: Quick inspector only
The Elements sidebar SHALL render its toolbar (picker, search, follow-selection toggle), the shared inspector and state notices, and SHALL NOT render the component tree block or any timeline.

#### Scenario: No tree or timeline in the sidebar
- **WHEN** `sidebar.html` loads with detection state "detected" and a component tree in the view-model
- **THEN** the page has no `role=tree` element, no "Components" tree header and no element whose text is "Timeline"
- **AND** the page has an `inspector-view` element

### Requirement: Find component reads the controller tree on Aurelia 2
On Aurelia 2 the sidebar's "Find component" search SHALL match names from the controller tree (`getComponentTreeV2`, the tree the panel shows), so containerless components and components inside shadow roots are found, highlighted on hover and selectable. Results SHALL show the `containerless` and `shadow` badges as in the panel tree. On Aurelia 1 the search SHALL match names from the version 1 tree `getComponentTreeV2` returns, without a `getComponentTree` extraction.

#### Scenario: Containerless and shadow components are found
- **WHEN** the user types `plain` in the real DevTools Elements pane on the v2 fixture
- **THEN** the drop-down lists `plain-note` with the `containerless` badge, and Enter shows `plain-note` in the inspector
- **AND** typing `shadow-ch` lists `shadow-child` with the `shadow` badge

#### Scenario: Aurelia 1 searches the version 1 tree
- **WHEN** `getComponentTreeV2` returns a version 1 tree
- **THEN** results come from that tree and `getComponentTree` is not called

### Requirement: Fits 200px without horizontal scroll
At 200px width every sidebar row SHALL fit its container (shrinking inputs, ellipsizing names and values with the full text in `title`) so that no scroller overflows horizontally, without relying on `overflow-x: hidden` on the body.

#### Scenario: No horizontal overflow at 200px
- **WHEN** `sidebar.html` is set to a 200px wide viewport with a selected component that has long names and values
- **THEN** for `document.scrollingElement` and every element with `overflow` auto or scroll, `scrollWidth <= clientWidth`

### Requirement: Selection outside any component
When following the Elements selection and the selected element is not a component host and has no component ancestor, the pane SHALL clear the inspector and show "&lt;<label>&gt; is not inside an Aurelia component." with "Select an element inside the app, or pick one on the page.", where `<label>` is the tag followed by `#id` or the first class.

#### Scenario: Body selected [e2e]
- **WHEN** the user selects `<body>` in the real Elements panel after inspecting `user-card`
- **THEN** the pane shows "<body> is not inside an Aurelia component." and no `user-card` header

#### Scenario: One notice [e2e]
- **WHEN** `<body>` is selected
- **THEN** the inspector is not displayed, and no text of the pane speaks of a tree

### Requirement: Containing component note
When the selected element is inside a component but is not its host, the pane SHALL show that component with the line "Showing <name>, the component that contains <label>.". A host element SHALL show no line.

#### Scenario: Element inside user-card [unit]
- **WHEN** the selection is a `div.card` inside `user-card`
- **THEN** the inspector shows `user-card` and the line "Showing user-card, the component that contains div.card."

### Requirement: Pane toolbar
The pane toolbar SHALL contain only Pick, Find component and Settings (DevTools gear icon). While "Follow Elements selection" is off, the pane SHALL show under the toolbar "Not following the Elements selection." with a button "Follow again" that turns the setting on and announces "Following the Elements selection".

#### Scenario: Following off [unit]
- **WHEN** "Follow Elements selection" is turned off in Settings
- **THEN** the pane shows "Not following the Elements selection." and "Follow again", and activating it turns the setting on and removes the strip

#### Scenario: Default [unit]
- **WHEN** the pane renders with default settings
- **THEN** there is no follow toggle and no strip

### Requirement: Hidden pane does not poll
While the Elements pane is hidden, it SHALL stop detection polling and pause the property and picker polls, and SHALL resume them when shown again, as the Aurelia panel does.

#### Scenario: Hidden and shown again [unit]
- **GIVEN** the pane is detected and watching a component through the fallback property poll
- **WHEN** it receives a hidden visibility event and 10 s pass
- **THEN** no detection eval and no property poll run, and after a visible event both run again

### Requirement: Search runs once typing pauses
The Elements pane search SHALL search the page once, 150 ms after the last keystroke, and SHALL search Aurelia 1 pages from the same component tree read as Aurelia 2 pages.

#### Scenario: Quick typing [unit]
- **WHEN** the user types `user` with less than 150 ms between keys
- **THEN** exactly one search eval runs, 150 ms after the last key

#### Scenario: Aurelia 1 search [unit]
- **WHEN** the user searches `user` on an Aurelia 1 page
- **THEN** `user-card` is found from the component tree read, without a full extraction

#### Scenario: Closing during the pause [unit]
- **WHEN** the user types, then presses Escape or leaves the box before the pause ends
- **THEN** the drop-down stays closed, and focusing the box again searches the text in it

#### Scenario: Enter during the pause [unit]
- **WHEN** results for `user` are shown and the user types `-c` and presses Enter before the pause ends
- **THEN** `user-c` is searched at once and its first result is selected, not a result for `user`

### Requirement: Star from the Elements pane
A star set with the Elements pane's Star button SHALL be the same star the panel reads: the panel's tree marks the component starred and `is:starred` finds it.

#### Scenario: Star in the pane, find in the panel [e2e]
- **WHEN** the user stars `user-card` in the Elements pane on either fixture and searches `is:starred` in the panel's Components tab
- **THEN** only `user-card` rows and their ancestors are shown, and the pane's button has `aria-pressed` true

### Requirement: Lifecycle hook classes and template in the Elements pane
The Elements pane SHALL show the same lifecycle hook class sub-rows and the same Open template entries as the panel for the selected Aurelia 2 component.

#### Scenario: user-detail in the Elements pane [e2e]
- **WHEN** the user selects `user-detail` in the Elements panel on the Aurelia 2 fixture
- **THEN** the pane's Lifecycle hooks read "also runs AuditHooks.loading()" and More actions lists Open template in Sources and Open template in editor

### Requirement: No Reveal in Elements in the Elements pane
The Elements pane's inspector SHALL NOT offer Reveal in Elements for the selected component: no header button, no More menu entry, and Alt+E does nothing there. The panel SHALL keep it.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Elements pane, wide and narrow
- **THEN** no element with aria-label "Reveal in Elements" and no More menu entry "Reveal in Elements" is rendered, and the Sources and Editor actions are

#### Scenario: Panel header unchanged [unit]
- **WHEN** a component is shown in the panel's Components inspector
- **THEN** the Reveal in Elements header action is rendered

### Requirement: Frames hint in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL say "App in an iframe? Select an element inside it in Elements." as plain text, with no button.

#### Scenario: Notice text [unit]
- **WHEN** the pane shows the not-found notice and the page has iframes
- **THEN** the notice contains that sentence and no button or link names the Aurelia panel

### Requirement: Find component without a match
While Find component has text and no component matches, its dropdown SHALL show `No components match "<text>".` in a status region, which is not an option, with a "Clear search" button that empties the field and focuses it.

#### Scenario: No match [unit]
- **WHEN** the user types "zzz" into Find component
- **THEN** the dropdown shows `No components match "zzz".` with `role="status"` and has no option

### Requirement: No panel bar in the Elements pane
The Elements pane SHALL NOT render an "Open in Aurelia panel" or "Switch to the Aurelia tab" control or its note, and SHALL send no `au-devtools:open-panel` message.

#### Scenario: Pane without the bar [e2e]
- **WHEN** a component is selected in the Elements panel on the v2 and the v1 fixture
- **THEN** the pane has no link or button named "Open in Aurelia panel" or "Switch to the Aurelia tab"

### Requirement: Long property names give way last
A property name SHALL keep its full width (up to 60 % of the row) while the row has room; when it does not, the value SHALL shrink first and then the name SHALL ellipsize, so the value and the row buttons stay inside the row. Aurelia 1 and Aurelia 2.

#### Scenario: Long name at 200 px [e2e]
- **WHEN** the Elements pane is 200 px wide and shows `anExtremelyLongBindablePropertyName…`
- **THEN** the name is ellipsized, its value and the copy and More actions buttons are inside the row, and no scroller overflows horizontally

#### Scenario: Short name at 400 px [e2e]
- **WHEN** the pane is 400 px wide and shows a 12-character property name
- **THEN** the name is shown in full

### Requirement: Selected element's own bindings
When the selected element is inside a component but is not its host, the hook SHALL find the component's template bindings that target the element: property, attribute, event and ref bindings on it, interpolations on it or on a text node child, and bindings to a custom attribute hosted on it, including those in rendered template-controller views (at most 200 views). It SHALL run only for the Elements selection and SHALL NOT create an observer or evaluate an expression. Aurelia 1 and Aurelia 2.

#### Scenario: Binding inside an if view [unit]
- **GIVEN** a `button` inside `counter` whose `click.trigger` sits in a rendered `if` view
- **WHEN** the selection is read
- **THEN** the result lists that binding with its expression, kind and target

#### Scenario: Element directly in the template [unit]
- **WHEN** the selected element of an Aurelia 1 component has no element of the template around it, or stands in the default content of a slot
- **THEN** the note names the component and the bindings of the element, as for an element further inside

### Requirement: Note names the element's bindings
When the selected element has own bindings, the containing-component note SHALL add "Its bindings: " and up to three of them as written, then "and N more". Without bindings the note SHALL be as before.

#### Scenario: Button inside counter [unit]
- **GIVEN** the selection is a `button` inside `counter` with `click.trigger="increment()"` and the text `${label}`
- **WHEN** the selection is read
- **THEN** the note reads "Showing counter, the component that contains button.increment. Its bindings: click.trigger="increment()", ${label}."

#### Scenario: More than three [unit]
- **WHEN** the selected element has five bindings
- **THEN** the note names three and ends "and 2 more."

#### Scenario: Plain element without bindings [unit]
- **WHEN** the selection is a `div` with no binding inside `user-card`
- **THEN** the note reads "Showing user-card, the component that contains div.card." with no further sentence

#### Scenario: Element bindings in Chrome [e2e]
- **WHEN** the user selects the increment button inside `counter` in the Elements panel on each fixture
- **THEN** the Aurelia pane's note names its `click.trigger` binding and Internals › Template marks the `click` row

### Requirement: Find key in the whole pane
In the Elements pane Ctrl+F (Cmd+F) SHALL focus "Find component" when the focus is outside the inspector; inside it the key SHALL go to Filter properties as before.

#### Scenario: From the header [unit]
- **WHEN** the pick button of the pane has the focus and the user presses Ctrl+F
- **THEN** "Find component" has the focus

### Requirement: Aurelia 1 components without a host element in the pane
For an element without a component of its own the pane SHALL show the nearest Aurelia 1 component that rendered one of its ancestors, also when that component has no host element.

#### Scenario: Page in a layout [e2e]
- **WHEN** the user selects a button on a page that stands in a router layout, then one of the layout
- **THEN** the pane shows `framed-page`, then `shell-layout`, and not `router-view`
