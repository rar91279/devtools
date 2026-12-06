## MODIFIED Requirements

### Requirement: Clear counts in place
On Aurelia 2 the Components toolbar SHALL always show a "Clear counts" text button that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared". It SHALL be disabled while every count is 0, and while tracking is off with the title "Turn on Track updates in Settings to count updates". It SHALL never shorten to `×0`. On Aurelia 1 the button SHALL not be rendered.

#### Scenario: Tracking off [unit]
- **WHEN** tracking is off on an Aurelia 2 page
- **THEN** "Clear counts" is present and disabled with that title

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Components tab renders for a shell reporting Aurelia 1
- **THEN** there is no "Clear counts" button

### Requirement: Alt+U toggles Track updates
Alt+U (`event.code === 'KeyU'` with Alt, without Ctrl, Meta or Shift) anywhere in the visible panel or pane SHALL toggle the setting and announce "Track updates on" or "Track updates off"; on Aurelia 1 it SHALL change nothing and announce "Track updates needs Aurelia 2".

#### Scenario: Toggle [unit]
- **WHEN** the shell receives keydown `KeyU` with Alt, then with Alt+Ctrl
- **THEN** the setting flips once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1 and receives Alt+U
- **THEN** the setting is unchanged and "Track updates needs Aurelia 2" is announced
