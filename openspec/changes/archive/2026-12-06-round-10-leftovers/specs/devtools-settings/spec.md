## ADDED Requirements

### Requirement: Track updates only on Aurelia 2
The Settings page SHALL render the "Track updates" row only while the inspected page runs Aurelia 2. It SHALL appear without reopening Settings when an Aurelia 2 app is detected.

#### Scenario: Aurelia 1 [unit]
- **WHEN** Settings renders for a shell reporting Aurelia 1
- **THEN** there is no "Track updates" checkbox

#### Scenario: Aurelia 2 [e2e]
- **WHEN** Settings opens on the v2 fixture
- **THEN** the "Track updates" checkbox is shown
