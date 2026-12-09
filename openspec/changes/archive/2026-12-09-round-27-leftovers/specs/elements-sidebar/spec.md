## ADDED Requirements

### Requirement: Open in Aurelia panel shows the panel
Activating **Open in Aurelia panel** in the Elements pane SHALL show the Aurelia panel with the pane's component selected; when Chrome does not show the panel, the link SHALL read "Switch to the Aurelia tab" and the panel SHALL have the component selected when the user opens it.

#### Scenario: Link in real DevTools [e2e]
- **WHEN** the user inspects the second `user-card` in the Elements panel on either fixture and activates **Open in Aurelia panel**
- **THEN** the Aurelia panel's inspector header names `user-card`
