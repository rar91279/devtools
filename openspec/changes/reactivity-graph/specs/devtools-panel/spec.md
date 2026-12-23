## MODIFIED Requirements

### Requirement: Command palette
Ctrl+K (Cmd+K on macOS) in the Aurelia panel SHALL open a dialog "Run a command" with a text field and a list of entries: "Go to <tab>" for each tab the page can use, the panel actions (start or stop the picker, Highlight on hover, Track updates, Open Settings, Show keyboard shortcuts, and Show reactivity graph while a component is selected) labelled by their current state, and one entry per component row the Components tree has loaded. The key SHALL not be handled while Settings is open.

#### Scenario: Go to a tab [unit]
- **WHEN** the palette is open and the user types "mem" and presses Enter
- **THEN** the Memory tab is active and the palette is closed

#### Scenario: Show reactivity graph [unit]
- **WHEN** a component is selected and the user runs "Show reactivity graph"
- **THEN** the graph of the whole component opens; without a selected component the entry is not listed
