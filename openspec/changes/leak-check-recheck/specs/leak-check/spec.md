## ADDED Requirements

### Requirement: Rare false report is documented
The user guide's Check for leaks section, its Known limitations, and the Antora Memory and Troubleshooting pages SHALL say that rarely, mostly when the computer is busy, Chrome keeps a removed component until a later, deeper garbage collection, so it shows with "No reason the extension can see", and that running the check again confirms it. The panel SHALL NOT wait or repeat the collection rounds for it: measured waits of up to 15 s did not free such a component.

#### Scenario: Guide names the rare false report [manual]
- **WHEN** a reader opens the Check for leaks section of the user guide or the Antora Memory page
- **THEN** it says "Rarely, mostly when the computer is busy, Chrome keeps a removed component until a later, deeper garbage collection, and it shows with "No reason the extension can see". Press Start again and repeat the round trips to confirm."

#### Scenario: No extra wait [unit]
- **WHEN** `collectLeakGarbage()` returns 1 five times
- **THEN** the panel calls `finishLeakCheck` right after the fifth call, without a wait
