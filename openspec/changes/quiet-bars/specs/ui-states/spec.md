## MODIFIED Requirements

### Requirement: Words for icon controls
The regular expression toggle SHALL show `.*` only (accessible name and title "Use regular expression", `aria-pressed` for its state). The refresh button SHALL show its icon followed by "Refresh" (accessible name "Refresh <things>").

#### Scenario: Regex toggle [unit]
- **WHEN** the Messaging, Services or Store filter renders
- **THEN** the toggle's visible text is ".*"

#### Scenario: Refresh [unit]
- **WHEN** a refresh button renders
- **THEN** its visible text is "Refresh"
