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
On Aurelia 2 the sidebar's "Find component" search SHALL match names from the controller tree (`getComponentTreeV2`, the tree the panel shows), so containerless components and components inside shadow roots are found, highlighted on hover and selectable. Results SHALL show the `containerless` and `#shadow` badges as in the panel tree. On Aurelia 1 the search SHALL keep the DOM scan.

#### Scenario: Containerless and shadow components are found
- **WHEN** the user types `plain` in the real DevTools Elements pane on the v2 fixture
- **THEN** the drop-down lists `plain-note` with the `containerless` badge, and Enter shows `plain-note` in the inspector
- **AND** typing `shadow-ch` lists `shadow-child` with the `#shadow` badge

#### Scenario: Aurelia 1 keeps the DOM scan
- **WHEN** `getComponentTreeV2` returns a version 1 tree
- **THEN** results come from `getComponentTree`

### Requirement: Open in Aurelia panel link
The sidebar SHALL show a sticky bottom link "Open in Aurelia panel" that sends an open-panel request for the inspected tab, including the selected component id when one is selected.

#### Scenario: Link is visible and focusable
- **WHEN** `sidebar.html` is detected and shown at 200px wide
- **THEN** `getByRole('link', { name: 'Open in Aurelia panel' })` is visible and keyboard focusable

#### Scenario: Link sends the request
- **WHEN** the user activates the link with a component selected (unit test with a `chrome` mock)
- **THEN** one runtime message `{ type: 'au-devtools:open-panel', tabId, componentId }` is sent with the inspected tab id

#### Scenario: Fallback without panel.show
- **WHEN** the open-panel request reports that the panel was not shown (no `panel.show` support)
- **THEN** after activation the link text changes to "Switch to the Aurelia tab" and the live region announces "Switch to the Aurelia tab to see the component"

### Requirement: Fits 200px without horizontal scroll
At 200px width every sidebar row SHALL fit its container (shrinking inputs, ellipsizing names and values with the full text in `title`) so that no scroller overflows horizontally, without relying on `overflow-x: hidden` on the body.

#### Scenario: No horizontal overflow at 200px
- **WHEN** `sidebar.html` is set to a 200px wide viewport with a selected component that has long names and values
- **THEN** for `document.scrollingElement` and every element with `overflow` auto or scroll, `scrollWidth <= clientWidth`

### Requirement: Follow-selection toggle stays in the toolbar
The sidebar SHALL keep its toolbar follow-selection toggle, reading and writing the same stored setting as the Settings page.

#### Scenario: Toggle and setting agree
- **WHEN** the user turns follow selection off in the sidebar toolbar
- **THEN** the panel's Settings page shows "Follow Elements selection" unchecked

### Requirement: Early events link to the Timeline
When the pane shows the early events note, it SHALL be followed by a link "Show in Timeline" that opens the Aurelia panel on the Timeline tab (`au-devtools:open-panel` with `tab: 'timeline'`). Before sending, the pane SHALL save `timeline` as the panel's tab, so a panel that has not loaded yet starts on it. When the panel cannot be shown, the open-panel link reads "Switch to the Aurelia tab" and "Switch to the Aurelia tab to see the Timeline" is announced. Aurelia 1 and 2.

#### Scenario: Panel starts on the Timeline [e2e]
- **WHEN** the user activates "Show in Timeline" in the real Elements pane and the Aurelia panel is shown
- **THEN** the panel's Timeline tab is selected

#### Scenario: Opens the Timeline [unit]
- **WHEN** the user activates "Show in Timeline"
- **THEN** `openPanel` is called with `tab: 'timeline'` and the panel switches to the Timeline tab on that message

### Requirement: Frame link in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL show "App in an iframe?" with a link "Choose the frame in the Aurelia panel" that opens the Aurelia panel with its Frame select focused and announces "Choose a frame". When the panel shows no Frame select it SHALL announce "This page has no other frames with an Aurelia app.".

#### Scenario: Link opens the frame chooser [e2e]
- **WHEN** the pane shows the not-found notice on the iframe fixture page and the user activates "Choose the frame in the Aurelia panel"
- **THEN** the Aurelia panel is shown with the Frame select focused

#### Scenario: Message sent [unit]
- **WHEN** the link is activated
- **THEN** the debug host sends `OpenPanelMessage` with `focus: 'frame'`
