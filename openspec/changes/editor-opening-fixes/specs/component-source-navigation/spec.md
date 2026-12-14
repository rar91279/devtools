## ADDED Requirements

### Requirement: Custom-scheme editor links open through the inspected tab
Open in editor on every surface SHALL hand a link that is not `http(s)` (VS Code, Zed, a Custom URL with another scheme) to the OS by updating the inspected tab with that URL, the way the DevTools link handler does, and SHALL NOT call `window.open` or create a tab. Every open SHALL do this, the first and each later one. Tests SHALL stub the opener and never start a real editor.

#### Scenario: No window.open [unit]
- **GIVEN** the Zed preset and a project root
- **WHEN** Open in editor runs for `user-card` and then for a second component
- **THEN** the stubbed inspected-tab opener receives two `zed://file/…` links, one per component, and `window.open` is never called

#### Scenario: VS Code the same way [unit]
- **WHEN** Open in editor runs with the VS Code preset
- **THEN** the opener receives a `vscode://file/…` link and `window.open` is never called

#### Scenario: Two opens in real DevTools [e2e]
- **GIVEN** the panel's custom-scheme opener is replaced by a recording stub and the Editor select is set to "Zed" through a real `change` event
- **WHEN** the user presses Open in editor for the first `user-card`, then selects the second component and presses Open in editor again
- **THEN** the stub recorded two `zed://file/…` links, the browser context has the same number of pages as before, and the inspector announces "Opened … in Zed" both times
