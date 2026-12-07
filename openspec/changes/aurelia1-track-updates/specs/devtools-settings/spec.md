## REMOVED Requirements

### Requirement: Track updates only on Aurelia 2
**Reason**: Track updates works on Aurelia 1 (`aurelia1-track-updates`).
**Migration**: None; see "Track updates row".

## ADDED Requirements

### Requirement: Track updates row
The Settings page SHALL render the "Track updates" row while the inspected page runs Aurelia 1 or Aurelia 2. It SHALL appear without reopening Settings when an app is detected.

#### Scenario: Aurelia 1 [unit]
- **WHEN** Settings renders for a shell reporting Aurelia 1
- **THEN** the "Track updates" checkbox is shown

#### Scenario: Aurelia 2 [e2e]
- **WHEN** Settings opens on the v2 fixture
- **THEN** the "Track updates" checkbox is shown

#### Scenario: Aurelia 1 in Chrome [e2e]
- **WHEN** Settings opens on the v1 fixture
- **THEN** the "Track updates" checkbox is shown
