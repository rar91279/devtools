## ADDED Requirements

### Requirement: Row actions menu
`<property-list>` rows SHALL show at most two buttons: Copy and "More actions" (`⋯`, `aria-label` "More actions for <key>", `aria-haspopup="menu"`), visible on row hover and always on the focused row. The menu SHALL list, when they apply to the row, "Edit value", "Log to console", "Log changes to console" and "Pause when it changes"; the last two are `menuitemcheckbox` items that set the existing Watch and Break state. Items that cannot apply SHALL not be rendered.

#### Scenario: Eligible row menu [unit]
- **WHEN** the user opens "More actions for value" on Main Counter's Bindables
- **THEN** the menu lists "Edit value", "Log to console", "Log changes to console" and "Pause when it changes", and no eye or tag icon exists in the row

#### Scenario: Pause from the menu [unit]
- **WHEN** the user activates "Pause when it changes" for `value`
- **THEN** the host receives the Break request for `value` and the item is checked

### Requirement: Watch state in words
A row with Watch or Break on SHALL show a text badge "logs changes", "pauses on change" or "logs changes, pauses on change", which is also its `aria-describedby` text. A section with such rows SHALL show "N watched" in its header.

#### Scenario: Active row [unit]
- **WHEN** Watch is on for `value`
- **THEN** the row shows "logs changes" and the Bindables header reads "1 watched"

## REMOVED Requirements

### Requirement: Watch toggles in the property list
**Reason**: Icon toggles visible only on hover were not understood (H1).
**Migration**: "More actions" > "Log changes to console" / "Pause when it changes"; W and B keys stay.

### Requirement: Badge and section count
**Reason**: Replaced by "Watch state in words".
**Migration**: None.

### Requirement: Watch toggle accessibility
**Reason**: The toggle icons are gone; the menu items and badges carry the state.
**Migration**: None.
