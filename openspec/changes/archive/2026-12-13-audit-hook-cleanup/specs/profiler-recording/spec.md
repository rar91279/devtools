## ADDED Requirements

### Requirement: Start while recording changes nothing
`startProfiling()` while profiling SHALL return the current status, keep the recorded activities and create no second resource observer.

#### Scenario: Double start [unit]
- **WHEN** profiling records one activity and `startProfiling()` is called again
- **THEN** the status still shows one activity and exactly one resource `PerformanceObserver` is observing
