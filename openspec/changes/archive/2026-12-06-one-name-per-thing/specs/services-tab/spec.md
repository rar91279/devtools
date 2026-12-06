## ADDED Requirements

### Requirement: Registration table header
The registration list SHALL have a header row "Service", "Lifetime", "Created", plus "Origin" only while two or more category chips are on (otherwise no origin column). An instantiated singleton SHALL show "yes" under Created; other rows show nothing there. Accessible names SHALL stay as today.

#### Scenario: App only [unit]
- **WHEN** only the App chip is on
- **THEN** the header reads "Service", "Lifetime", "Created" and no row shows an origin

### Requirement: Counts with units
Container tree rows SHALL show their count as "<n> services". When the filters hide registrations, the toolbar SHALL say "<n> services shown, <m> hidden by the filters".

#### Scenario: Filtered root [unit]
- **WHEN** the root container has 185 registrations and 11 are shown
- **THEN** the summary reads "11 services shown, 174 hidden by the filters"
