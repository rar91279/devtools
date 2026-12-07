## MODIFIED Requirements

### Requirement: Unsupported state
When the snapshot status is `unsupported` (`router-direct`), the tab SHALL show the title "This router is not supported" and the text "The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual." The tab SHALL stay visible. An Aurelia 1 app without a router SHALL say "This app does not use aurelia-router. Configure it with configureRouter to inspect routes."

#### Scenario: router-direct page
- **WHEN** the host reports `status: 'unsupported'` (unit test with a fake host)
- **THEN** the title "This router is not supported" and the text naming @aurelia/router are shown, and the Router tab is still in the tab list

#### Scenario: Aurelia 1 snapshot (unit)
- **WHEN** the host returns a snapshot with `version: 1` and the active route is selected
- **THEN** the Hooks region is shown and Open in Sources is enabled

