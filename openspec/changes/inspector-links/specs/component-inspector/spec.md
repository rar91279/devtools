## ADDED Requirements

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
