## ADDED Requirements

### Requirement: Creation recording on demand
The three creation methods SHALL be part of the on-demand `build/hook-plugins.js`: the first start loads it, opening the Memory tab does not, a second evaluation keeps a running recording and closing DevTools stops it.

#### Scenario: Loaded by the first start [unit]
- **WHEN** the Memory tab asks whether a page records that lacks the on-demand script
- **THEN** the answer is off and the script is not loaded; Record creations then loads it once

#### Scenario: Second evaluation and DevTools close [unit]
- **WHEN** a recording runs and the script is evaluated again, then DevTools closes
- **THEN** the recording still runs after the evaluation, and after the close every patched method is the original again
