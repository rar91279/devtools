## ADDED Requirements

### Requirement: Scripts named after their own handler
When exactly one recorded handler started inside a script, that handler SHALL name the script in the long frame row, its details and the slow interaction. When several did, or none, the rules of "One longest script format" SHALL apply.

#### Scenario: Second click [e2e]
- **WHEN** the user clicks + and 60 ms later Slow click, on either fixture
- **THEN** the row reads "Long frame · click → slowClick()" and the interaction's line "Longest script: click → slowClick()" with its time

#### Scenario: Two handlers in one script [unit]
- **WHEN** two recorded handlers started inside the script
- **THEN** neither is named
