## ADDED Requirements

### Requirement: Default content of an Aurelia 1 slot
The components in the default content that an Aurelia 1 `<slot>` shows SHALL be children of the component whose template has the slot, once each, with their bindings and owner. When the slot is filled they SHALL NOT be listed. Memory, Resources and the leak check SHALL walk them too.

#### Scenario: Default content [unit]
- **WHEN** `info-panel` shows its slot with the default `<help-text>`
- **THEN** the tree has `info-panel` › `help-text`

#### Scenario: Filled slot [unit]
- **WHEN** the slot is filled by the parent
- **THEN** no default component is listed and the filled one is listed once

#### Scenario: Bindings of a component around it [unit]
- **WHEN** a component stands in the default content
- **THEN** "Its bindings" and the owner of `info-panel` are the same as before, and those of `help-text` name `info-panel`

#### Scenario: In the fixture [e2e]
- **WHEN** the Aurelia 1 fixture shows a slot with default content
- **THEN** the tree lists its component and the counts of Memory equal those of the tree
