## ADDED Requirements

### Requirement: Recording state follows a change at once
The hook SHALL emit `timeline-config` with the recording flag whenever recording turns on or off, also when an agent's tool or the page turns it. The Timeline tab SHALL show the new state when the event arrives, without waiting for the quiet window. Aurelia 1 and Aurelia 2.

#### Scenario: Agent stops recording [unit]
- **GIVEN** the panel shows Record pressed
- **WHEN** an agent's `aurelia_timeline` stop turns recording off
- **THEN** the hook emits `timeline-config` with `recording: false`, and the Record button's `aria-pressed` is "false" on the next event batch
