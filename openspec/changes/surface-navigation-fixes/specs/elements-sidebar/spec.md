## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: No Reveal in Elements in the Elements pane
The Elements pane's inspector SHALL NOT offer Reveal in Elements for the selected component: no header button, no More menu entry, and Alt+E does nothing there. The panel SHALL keep it.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Elements pane, wide and narrow
- **THEN** no element with aria-label "Reveal in Elements panel" and no More menu entry "Reveal in Elements panel" is rendered, and the Sources and Editor actions are

#### Scenario: Panel header unchanged [unit]
- **WHEN** a component is shown in the panel's Components inspector
- **THEN** the Reveal in Elements header action is rendered
