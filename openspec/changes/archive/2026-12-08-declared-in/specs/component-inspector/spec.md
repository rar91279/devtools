## ADDED Requirements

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
