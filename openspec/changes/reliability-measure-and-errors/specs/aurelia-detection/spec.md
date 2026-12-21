## ADDED Requirements

### Requirement: Measured detection time
An opt-in measurement (`RELIABILITY_MEASURE=1`) SHALL report, on each fixture that supports a delayed start, the time from the app's start to the first Components tree row in the panel on a `?delayStart=5000` page. The bar SHALL be at most 1,000 ms.

#### Scenario: Detection run [e2e]
- **WHEN** QA runs the measurement on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** it prints the detection time per fixture and fails one over 1,000 ms

### Requirement: Measured idle cost
The same measurement SHALL report, with DevTools open on an idle app, the script time per minute of the panel, the Elements pane and the page hook, and the panel's JS heap growth over 5 minutes. The bars SHALL be 300 ms, 100 ms and 50 ms of script per minute and 2 MB of heap growth. QA SHALL run it in a round that changes detection, the stream or the panel's polling, and record the numbers.

#### Scenario: Idle run [e2e]
- **WHEN** QA runs the measurement on both fixtures
- **THEN** it prints the three script times per minute and the heap growth, and fails a measure over its bar
