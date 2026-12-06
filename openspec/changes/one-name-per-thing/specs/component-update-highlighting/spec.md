## ADDED Requirements

### Requirement: Clear counts in place
The Components toolbar SHALL always show a "Clear counts" text button that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared". It SHALL be disabled while every count is 0, and while tracking is off with the title "Turn on Track updates in Settings to count updates". It SHALL never shorten to `×0`.

#### Scenario: Tracking off [unit]
- **WHEN** tracking is off
- **THEN** "Clear counts" is present and disabled with that title

### Requirement: Alt+U toggles Track updates
Alt+U (`event.code === 'KeyU'` with Alt, without Ctrl, Meta or Shift) anywhere in the visible panel or pane SHALL toggle the setting and announce "Track updates on" or "Track updates off"; on Aurelia 1 it SHALL change nothing and announce "Not available for Aurelia 1".

#### Scenario: Toggle [unit]
- **WHEN** the shell receives keydown `KeyU` with Alt, then with Alt+Ctrl
- **THEN** the setting flips once and "Track updates on" is announced

## REMOVED Requirements

### Requirement: Clear counts
**Reason**: Replaced by "Clear counts in place" (no `×0`, no shifting toolbar).
**Migration**: None.

### Requirement: Alt+U toggles update highlighting
**Reason**: Replaced by "Alt+U toggles Track updates" (new name).
**Migration**: None.
