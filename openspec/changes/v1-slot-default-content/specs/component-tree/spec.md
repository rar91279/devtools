## ADDED Requirements

### Requirement: Default content of an Aurelia 1 slot
The components in the default content that an Aurelia 1 `<slot>` shows SHALL be children of the component whose template has the slot, once each, with their bindings and owner. When the slot is filled, or hands its content on to a slot of another component, they SHALL NOT be listed. Memory, Resources and the leak check SHALL walk them too.

#### Scenario: Default content [unit]
- **WHEN** `info-panel` shows its slot with the default `<help-text>`
- **THEN** the tree has `info-panel` › `help-text`

#### Scenario: Filled slot [unit]
- **WHEN** the slot is filled by the parent
- **THEN** no default component is listed and the filled one is listed once

#### Scenario: Slot that hands its content on [unit]
- **WHEN** a component passes its `<slot>` as content into another component
- **THEN** the default content of that slot, which Aurelia makes but never shows, is not listed

#### Scenario: Cached default content [unit]
- **WHEN** a hidden `if` with cache holds a slot with default content
- **THEN** its components are listed as inactive like the others, and the leak check counts them as kept

#### Scenario: Bindings of a component around it [unit]
- **WHEN** a component stands in the default content
- **THEN** "Its bindings" of an element around the slot and the owner of the bindings of `info-panel` are the same as before, and the bindings into `help-text` belong to `info-panel`

#### Scenario: In the fixture [e2e]
- **WHEN** the Aurelia 1 fixture shows a slot with default content
- **THEN** the tree lists its component and the counts of Memory equal those of the tree
