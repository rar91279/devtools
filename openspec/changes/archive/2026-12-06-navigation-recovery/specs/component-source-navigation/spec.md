## ADDED Requirements

### Requirement: Choose among same-named files
When Open in editor finds no exact location and several project files match the component name, the result SHALL carry every match as a choice (`path`, `absolute`) with the message "Several files are named <name>. Pick one:". Opening a choice SHALL open that file at line 1 in the configured editor with the usual outcome message.

#### Scenario: Choices returned [unit]
- **WHEN** the locator finds `src/a/user-card.ts` and `src/b/user-card.ts` for `user-card`
- **THEN** `openInEditor` returns `ok: false`, the message "Several files are named user-card. Pick one:" and both choices

#### Scenario: Open a choice [unit]
- **WHEN** `openFileInEditor` receives the choice `src/b/user-card.ts` with the JetBrains preset
- **THEN** the editor URL for that file at line 1 is opened and "Opened src/b/user-card.ts:1 in JetBrains IDE" is returned
