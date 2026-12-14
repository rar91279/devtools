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

### Requirement: Open in Aurelia panel link
The sidebar SHALL show a sticky bottom link "Open in Aurelia panel" that sends an open-panel request for the inspected tab, including the selected component id when one is selected. The request SHALL report the panel as shown only when the panel's `onShown` fired within 1000 ms of `show()`, or the panel is the shown panel.

#### Scenario: Link is visible and focusable
- **WHEN** `sidebar.html` is detected and shown at 200px wide
- **THEN** `getByRole('link', { name: 'Open in Aurelia panel' })` is visible and keyboard focusable

#### Scenario: Link sends the request
- **WHEN** the user activates the link with a component selected (unit test with a `chrome` mock)
- **THEN** one runtime message `{ type: 'au-devtools:open-panel', tabId, componentId }` is sent with the inspected tab id

#### Scenario: Chrome ignores show from the pane [e2e]
- **WHEN** the link is activated in real DevTools (Chrome runs `ExtensionPanel.show()` only inside a DevTools-dispatched user action, never from a runtime message)
- **THEN** DevTools stays on Elements and the request reports the panel as not shown

#### Scenario: Show ignored [unit]
- **GIVEN** a `chrome` mock whose `panel.show` exists but never fires `onShown`
- **WHEN** the devtools page handles an open-panel request
- **THEN** it answers `{ shown: false }` after at most 1000 ms and keeps the request for the panel

#### Scenario: Fallback without panel.show
- **WHEN** the open-panel request reports that the panel was not shown
- **THEN** the link text changes to "Switch to the Aurelia tab", a visible note under it reads "Selected user-card in the Aurelia panel. Click the Aurelia tab at the top of DevTools to see it." (without a component: "Click the Aurelia tab at the top of DevTools to open the Aurelia panel.") and the live region announces "Click the Aurelia tab at the top of DevTools to see the component"

### Requirement: Fits 200px without horizontal scroll
At 200px width every sidebar row SHALL fit its container (shrinking inputs, ellipsizing names and values with the full text in `title`) so that no scroller overflows horizontally, without relying on `overflow-x: hidden` on the body.

#### Scenario: No horizontal overflow at 200px
- **WHEN** `sidebar.html` is set to a 200px wide viewport with a selected component that has long names and values
- **THEN** for `document.scrollingElement` and every element with `overflow` auto or scroll, `scrollWidth <= clientWidth`

### Requirement: Frame link in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL show "App in an iframe?" with a link "Show the frames in the Aurelia panel" that opens the Aurelia panel with its first frame row expanded and focused (once the tree is read, when the panel was not shown yet) and announces "Showing the frames in the Aurelia panel". When the tree has no frame row it SHALL announce "This page has no other frames with an Aurelia app.".

#### Scenario: Link opens the frame chooser [e2e]
- **WHEN** the pane shows the not-found notice on the iframe fixture page and the user activates "Show the frames in the Aurelia panel"
- **THEN** the Aurelia panel is shown with the first frame row focused and expanded

#### Scenario: Message sent [unit]
- **WHEN** the link is activated
- **THEN** the debug host sends `OpenPanelMessage` with `focus: 'frame'`

### Requirement: Selection outside any component
When following the Elements selection and the selected element is not a component host and has no component ancestor, the pane SHALL clear the inspector and show "&lt;<label>&gt; is not inside an Aurelia component." with "Select an element inside the app, or pick one on the page.", where `<label>` is the tag followed by `#id` or the first class.

#### Scenario: Body selected [e2e]
- **WHEN** the user selects `<body>` in the real Elements panel after inspecting `user-card`
- **THEN** the pane shows "<body> is not inside an Aurelia component." and no `user-card` header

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

### Requirement: Open in Aurelia panel shows the panel
Activating **Open in Aurelia panel** in the Elements pane SHALL select the pane's component in the Aurelia panel, whether the panel page was loaded before or not, and SHALL show the panel when Chrome allows it; when it does not, the pane SHALL say so visibly and the panel SHALL have the component selected when the user opens it.

#### Scenario: Link in real DevTools [e2e]
- **WHEN** the user inspects the second `user-card` in the Elements panel on either fixture and activates **Open in Aurelia panel**
- **THEN** the Aurelia panel's inspector header names `user-card`

#### Scenario: Panel loaded before [e2e]
- **GIVEN** the Aurelia panel was shown once with the first `user-card` selected and DevTools then switched to Elements
- **WHEN** the user inspects the second `user-card`, activates **Open in Aurelia panel** and then shows the Aurelia panel
- **THEN** the panel's selected row is the second `user-card`, on both fixtures

#### Scenario: Headless answer [e2e]
- **WHEN** headless Chrome ignores `panel.show()` and the link is activated
- **THEN** the pane shows the visible fallback note instead of claiming the panel was shown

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

### Requirement: Open in Aurelia panel across frames
**Open in Aurelia panel** in the Elements pane SHALL send the pane's frame with the request (`frameUrl`, `null` for the top frame), so the panel expands that frame's row and selects the component's row in it; a frame the panel cannot inspect SHALL be announced as "This component is in a frame the panel cannot inspect.".

#### Scenario: Frame sent [unit]
- **WHEN** the pane follows an element inside the iframe `http://localhost:4173/` and the link is activated
- **THEN** the open-panel message carries `frameUrl: 'http://localhost:4173/'`, and from the top frame `frameUrl: null`

#### Scenario: Panel follows the frame [e2e]
- **GIVEN** the Aurelia panel shows `frames.html` with the frame rows collapsed
- **WHEN** the user selects an element inside the same-origin iframe's `user-card` in Elements and activates **Open in Aurelia panel**
- **THEN** that iframe's frame row is expanded and its `user-card` row is selected

### Requirement: No Reveal in Elements in the Elements pane
The Elements pane's inspector SHALL NOT offer Reveal in Elements for the selected component: no header button, no More menu entry, and Alt+E does nothing there. The panel SHALL keep it.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Elements pane, wide and narrow
- **THEN** no element with aria-label "Reveal in Elements panel" and no More menu entry "Reveal in Elements panel" is rendered, and the Sources and Editor actions are

#### Scenario: Panel header unchanged [unit]
- **WHEN** a component is shown in the panel's Components inspector
- **THEN** the Reveal in Elements header action is rendered
