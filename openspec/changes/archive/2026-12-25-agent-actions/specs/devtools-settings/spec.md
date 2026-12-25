## MODIFIED Requirements

### Requirement: Settings page groups
The Settings page SHALL contain, in order, the "Keyboard shortcuts" link, "Components" (Follow, Highlight on hover, then in the panel "Hide in the tree" and "Show hidden (cached) components", then Track updates and Outline updates), "Recording" (Performance panel, and in the panel the Timeline buffer and Record origins), "Privacy" (Hide values, then "Let AI agents change the app"), "Editor" and the About line.

#### Scenario: Group order in the panel
- **WHEN** the user opens Settings in the panel
- **THEN** the Keyboard shortcuts link comes first, then the groups Components, Recording, Privacy and Editor, then the About line

#### Scenario: Track updates under Components [unit]
- **WHEN** the Settings page renders
- **THEN** Track updates and Outline updates are inside the Components group and Recording starts with the Performance panel setting

## ADDED Requirements

### Requirement: Let AI agents change the app
Settings SHALL offer the checkbox "Let AI agents change the app", off by default, with a hint that says what it allows and that it is no security boundary. It SHALL persist, apply at once to the open page and be the same on every surface. It SHALL apply to the top page only, whatever frame the panel reads.

#### Scenario: Panel reads an iframe [unit]
- **WHEN** the panel reads only an iframe and the user turns the setting on and off
- **THEN** the top page follows both and the iframe gets neither

#### Scenario: Default [unit]
- **WHEN** Settings opens on a fresh profile
- **THEN** the checkbox is off

#### Scenario: Applies at once [e2e]
- **WHEN** the user turns it on while a page is open
- **THEN** the next `aurelia_act` call works without a reload
