## ADDED Requirements

### Requirement: Interaction script file in the title
The Sources button of a slow interaction's longest script SHALL have the title "Open <name> in Sources (<file>)" when the script has a URL, the file being the last path segment without query or fragment.

#### Scenario: Script file [unit]
- **WHEN** the selected interaction's longest script is `slowClick` from `http://localhost:4173/src/app.ts?t=1`
- **THEN** its Sources button title is "Open slowClick in Sources (app.ts)"
