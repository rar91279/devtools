## MODIFIED Requirements

### Requirement: Detected project root in the Editor group
With a detected folder and no saved root, the Project root field SHALL show the detected path as its editable value with the note "From your dev server." (`#editor-root-hint`, in `aria-describedby`) and no "Use this folder" button, storing nothing until the user changes it. A different saved root SHALL show "Your dev server reports a different folder: <root>." with "Use this folder". Clearing the field SHALL remove the saved root.

#### Scenario: Empty root shows the detected folder [unit]
- **WHEN** the root is empty and `C:\dev\my-app` is detected
- **THEN** the Project root field's value is `C:\dev\my-app`, the note "From your dev server." is shown, there is no "Use this folder" button, and nothing is stored

#### Scenario: Clearing a saved root [unit]
- **WHEN** the saved root `C:\dev\other` is cleared while `C:\dev\my-app` is detected
- **THEN** the saved root is removed and the field shows `C:\dev\my-app` with the note

#### Scenario: Settings show the fixture folder [e2e]
- **WHEN** Settings are opened on the v2 fixture with no saved root
- **THEN** the Project root field shows the fixture folder with the note "From your dev server."

### Requirement: Use the detected folder
With an equal root or nothing detected the Editor group SHALL show no extra row. With a different saved root, "Use this folder" SHALL save the detected root through the existing editor prefs, move focus to the Project root field and announce "Project root set to <root>" (also announced when a non-empty root is typed). While a root is detected the Editor group SHALL also show "To edit files on disk from Sources, connect this folder in Sources > Workspace.".

#### Scenario: Use this folder [unit]
- **GIVEN** the saved root is `C:\dev\other` and `C:\dev\my-app` is detected
- **WHEN** the user activates "Use this folder"
- **THEN** `au-devtools.editor-root.<origin>` stores `C:\dev\my-app`, the hint row disappears and "Project root set to C:\dev\my-app" is announced
