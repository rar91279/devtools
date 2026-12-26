## ADDED Requirements

### Requirement: Editor title names the program
The title of every Editor button SHALL name the program it opens, such as "Open the component class in JetBrains IDEs (Alt+Shift+O)". As long as the user has chosen no editor, it SHALL end with ". Change it in Settings > Editor." A custom URL reads "your editor". An action that is unavailable SHALL keep its reason as the title.

#### Scenario: Nothing chosen [unit]
- **WHEN** no editor is stored and the default is JetBrains IDEs
- **THEN** the title names JetBrains IDEs and Settings > Editor

#### Scenario: Chosen [unit]
- **WHEN** the user chose VS Code
- **THEN** the title reads "Open the component class in VS Code (Alt+Shift+O)"
