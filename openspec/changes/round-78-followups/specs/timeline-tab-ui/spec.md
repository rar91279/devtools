## ADDED Requirements

### Requirement: Shown Timeline follows a stop it did not make
While the Timeline tab is shown and recording, the panel SHALL re-read the hook's recording state about 2 s after the last row batch and every 2 s while no rows come, and SHALL show Record released when the hook no longer records (an agent's `aurelia_timeline stop`). The re-read SHALL run only while the tab is shown and recording.

#### Scenario: Agent stop while shown [unit]
- **WHEN** the Timeline tab is shown and recording, the hook's recording stops without the panel, and 2 s pass with no rows
- **THEN** the tab shows Record released and the shell's Timeline recording state is off

#### Scenario: No re-read while hidden [unit]
- **WHEN** the Timeline tab is hidden while recording and 10 s pass
- **THEN** no recording-state read is made

#### Scenario: Agent stop in Chrome [e2e]
- **WHEN** on both fixtures the Timeline tab is shown, an agent executes `aurelia_timeline` `start`, the user clicks the counter and the agent executes `stop`
- **THEN** within 5 s the tab's Record button is released without switching tabs
