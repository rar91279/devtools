## ADDED Requirements

### Requirement: Text links use the accent text colour
Plain text links in the extension UI ("Why?" in an inspector error notice, "Troubleshooting" in the not-found notice, the Settings footer links) SHALL use `--accent-text` in both themes, from one shared rule. No new colour token SHALL be added for them.

#### Scenario: Notice links [unit]
- **WHEN** the shared stylesheet is read
- **THEN** one rule sets `color: var(--accent-text)` for links in notices and in the Settings footer

#### Scenario: Troubleshooting link in dark mode [e2e]
- **WHEN** the not-found notice shows with the DevTools dark theme
- **THEN** the "Troubleshooting" link's computed colour is `rgb(240, 154, 201)`
