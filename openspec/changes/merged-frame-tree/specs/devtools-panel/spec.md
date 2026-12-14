## MODIFIED Requirements

### Requirement: Inspect requests from the page
The devtools page SHALL handle `inspect-request` events from its inspected tab by bringing the Aurelia panel to the front (`panel.show()` where available) and sending `OpenPanelMessage` with the component id and the frame URL (null for the top frame); when the panel window does not exist yet it SHALL deliver the request on the panel's first show. The panel SHALL expand that frame's row when needed and select the component's row (`aui-N@<frame URL>` inside an iframe) in Components.

#### Scenario: Console to panel [e2e]
- **WHEN** the user runs `inspectAurelia(document.querySelector('user-card'))` in the Console
- **THEN** the Aurelia panel is shown with `user-card` selected in Components

#### Scenario: Other tab ignored [unit]
- **WHEN** an `inspect-request` arrives from another tab
- **THEN** the devtools page does nothing
