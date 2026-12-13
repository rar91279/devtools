## ADDED Requirements

### Requirement: Reload and profile waits a bounded time
After Reload and profile the Profiler tab SHALL ignore not-recording answers for at most 5 s. When no recording answer has arrived by then, the next not-recording answer SHALL stop the tab, so it shows Record again.

#### Scenario: New page never records [unit]
- **WHEN** Reload and profile resolves, the fake clock runs 5 s and every `getProfilingStatus` answer is `recording: false`
- **THEN** the tab is no longer recording and shows Record

#### Scenario: New page records in time [unit]
- **WHEN** Reload and profile resolves and a `recording: true` answer arrives after 1 s
- **THEN** the tab keeps recording after 6 s while the answers stay `recording: true`
