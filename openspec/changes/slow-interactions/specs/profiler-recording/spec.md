## ADDED Requirements

### Requirement: Slow interactions
While recording, when supported, the hook SHALL observe Event Timing entries of 200 ms or more and Long Animation Frames. `stopProfiling` SHALL return `interactions`, one per interaction id (its longest entry), with `type`, `target`, owner when known, `start`, `duration`, `inputDelay`, `processing`, `presentation` and the longest `script` of a covering frame. It SHALL keep at most 100, the longest, and disconnect both observers on stop. Without support it SHALL leave `interactions` out.

#### Scenario: Phases [unit]
- **WHEN** an `event` entry `{ name: 'click', interactionId: 7, startTime: 100, processingStart: 104, processingEnd: 404, duration: 312 }` is observed while recording
- **THEN** the snapshot has one interaction with `duration: 312`, `inputDelay: 4`, `processing: 300`, `presentation: 8`

#### Scenario: Grouped by interaction [unit]
- **WHEN** `pointerdown` (220 ms) and `click` (312 ms) share `interactionId: 7`
- **THEN** there is one interaction with `type: 'click'`

#### Scenario: Longest script [unit]
- **WHEN** a `long-animation-frame` entry covering the processing has scripts of 20 ms and 298 ms
- **THEN** `script.duration` is 298 and `script.name` is that script's `sourceFunctionName`

#### Scenario: Observers end with the recording [unit]
- **WHEN** `stopProfiling()` is called
- **THEN** both observers were disconnected

#### Scenario: Not supported [unit]
- **WHEN** `PerformanceObserver.supportedEntryTypes` lacks `event`
- **THEN** no observer is created and the snapshot has no `interactions`
