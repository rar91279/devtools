## ADDED Requirements

### Requirement: Detected project root in the Editor group
When the dev server publishes a project folder, the Editor group SHALL show it under "Project root": the field's placeholder is the detected path; with an empty root the hint (`#editor-root-hint`, referenced by the field's `aria-describedby`) reads "Detected from your dev server: <root>." with a button "Use this folder"; with a different saved root the hint reads "Your dev server reports a different folder: <root>." with the same button.

#### Scenario: Empty root shows the detected folder [unit]
- **WHEN** the root is empty and `C:\dev\my-app` is detected
- **THEN** the Project root placeholder is `C:\dev\my-app`, the hint and "Use this folder" are shown, and nothing is stored

#### Scenario: Settings show the fixture folder [e2e]
- **WHEN** Settings are opened on the v2 fixture with no saved root
- **THEN** the hint names the fixture folder and "Use this folder" saves it

### Requirement: Use the detected folder
With an equal root or nothing detected the Editor group SHALL show no extra row. "Use this folder" SHALL save the root through the existing editor prefs, move focus to the Project root field and announce "Project root set to <root>" (also announced when the root is typed). While a root is detected the Editor group SHALL also show "To edit files on disk from Sources, connect this folder in Sources > Workspace.".

#### Scenario: Use this folder [unit]
- **WHEN** the user activates "Use this folder"
- **THEN** `au-devtools.editor` stores root `C:\dev\my-app`, the hint row disappears and "Project root set to C:\dev\my-app" is announced
