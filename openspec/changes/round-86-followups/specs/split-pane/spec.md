## ADDED Requirements

### Requirement: Key step from the current size
A key step on the separator SHALL measure the split once and take both the start it steps from and the ratio it stores from that one measurement, so every step moves the start by exactly 16 px (64 px with Shift), the first one included, even when the last resize report is out of date.

#### Scenario: Stale resize report [unit]
- **GIVEN** a stacked split whose last resize report says 559 px while the host box is 603 px, with the start at 60 px
- **WHEN** the user presses ArrowDown once
- **THEN** the start is 76 px (within 1 px), and `aria-valuenow` is the percent of 603 px

#### Scenario: Visible window [e2e]
- **WHEN** the Profiler at 360 px wide is run in a visible Chrome window and the separator gets three ArrowDown presses
- **THEN** the list grows by 48 px (within 1 px)
