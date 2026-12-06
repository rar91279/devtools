## ADDED Requirements

### Requirement: Pane toolbar
The pane toolbar SHALL contain only Pick, Find component and Settings (DevTools gear icon). While "Follow Elements selection" is off, the pane SHALL show under the toolbar "Not following the Elements selection." with a button "Follow again" that turns the setting on and announces "Following the Elements selection".

#### Scenario: Following off [unit]
- **WHEN** "Follow Elements selection" is turned off in Settings
- **THEN** the pane shows "Not following the Elements selection." and "Follow again", and activating it turns the setting on and removes the strip

#### Scenario: Default [unit]
- **WHEN** the pane renders with default settings
- **THEN** there is no follow toggle and no strip

## REMOVED Requirements

### Requirement: Follow-selection toggle stays in the toolbar
**Reason**: The chain-link icon needed a hover and duplicated a setting that is on by default (W6, H11).
**Migration**: Settings > General "Follow Elements selection"; the pane strip offers "Follow again" while off.
