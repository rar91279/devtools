## ADDED Requirements

### Requirement: Detection follows the app start
When an app starts after the panel, the Elements pane or the Sources pane is open, the surface SHALL read the detection state as soon as the start reaches it, not only on its 2 s poll. Aurelia 1 and Aurelia 2.

#### Scenario: Late start [unit]
- **GIVEN** the panel shows "checking"
- **WHEN** an `app-started` event arrives (Aurelia 1 sends none; there the first `tree-changed` event does the same)
- **THEN** the shell reads the detection state at once and shows the app as detected

#### Scenario: Late start in Chrome [e2e]
- **WHEN** QA runs `RELIABILITY_MEASURE=1` on the Aurelia 2 fixture with `?delayStart=5000`
- **THEN** the first Components row comes at most 1,000 ms after the start
