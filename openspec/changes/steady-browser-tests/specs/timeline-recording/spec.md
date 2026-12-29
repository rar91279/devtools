## ADDED Requirements

### Requirement: Settings come with the hook
The DevTools page SHALL install the hook, apply the stored settings (exclude rules and *Hide values* among them) and turn streaming on in one evaluation per frame, so a recording that a surface resumes in a new document never keeps a row that the settings leave out or a value that they hide.

#### Scenario: Reload with an exclude rule [unit]
- **WHEN** an exclude rule and a hide pattern are stored, the panel is shown and the page loads a new document
- **THEN** one evaluation holds the hook, then `setHideKeys`, `setExcludeRules` and `setStreaming(true)`, and no other evaluation carries them
