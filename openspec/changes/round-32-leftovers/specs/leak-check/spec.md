## MODIFIED Requirements

### Requirement: Rare false report is documented
The user guide's Check for leaks section, its Known limitations, and the Antora Memory and Troubleshooting pages SHALL say that on both Aurelia versions Chrome sometimes keeps a removed component past the check's garbage collection although nothing holds it, so it shows with "No reason the extension can see", and that running the check again confirms it. The panel SHALL NOT wait or repeat the collection rounds for it: measured waits of up to 15 s did not free such a component.

#### Scenario: Guide names the false report on both versions [manual]
- **WHEN** a reader opens the Check for leaks section of the user guide or the Antora Memory page
- **THEN** it says "On Aurelia 1 and Aurelia 2, Chrome sometimes keeps a removed component past the check's garbage collection although nothing holds it, so it shows with "No reason the extension can see". Press Start again and repeat the round trips to confirm."

#### Scenario: No extra wait [unit]
- **WHEN** `collectLeakGarbage()` returns 1 five times
- **THEN** the panel calls `finishLeakCheck` right after the fifth call, without a wait

#### Scenario: Start again confirms [e2e]
- **WHEN** on either fixture a check whose second trip removes only freed components reports removed components with no reason other than "No reason the extension can see", with the page's CPU throttled 4x, twenty times
- **THEN** the e2e presses Start again once, repeats the round trips, and the second result says no leaks were found
