## ADDED Requirements

### Requirement: Memory tab in the tab list
The tab list SHALL include "Memory" directly after "Profiler" (or after "Timeline" on Aurelia 1, where Profiler is left out), on Aurelia 1 and 2 pages.

#### Scenario: v2 [unit]
- **WHEN** the panel is detected on Aurelia 2
- **THEN** the tab list has Components, Timeline, Profiler, Memory, Router, Services, Store and Messaging in that order

#### Scenario: v1 [unit]
- **WHEN** the panel is detected on Aurelia 1
- **THEN** the tab list has Memory after Timeline
