## REMOVED Requirements

### Requirement: Open in Aurelia panel link
**Reason**: Chrome never runs `ExtensionPanel.show()` from the pane's message, so the link only asked the user to click the Aurelia tab; the panel already follows the Elements selection (round 51 item 6).
**Migration**: Click the Aurelia tab; with Follow Elements selection on it shows the same component.

### Requirement: Open in Aurelia panel shows the panel
**Reason**: Removed with the link (round 51 item 6).
**Migration**: None needed; the panel follows the Elements selection.

### Requirement: Open in Aurelia panel across frames
**Reason**: Removed with the link (round 51 item 6).
**Migration**: The panel's merged tree follows the Elements selection in frames.

### Requirement: Frame link in the not-found notice
**Reason**: The button used the same open-panel path, which never switches panels in branded Chrome (round 51 item 6).
**Migration**: Replaced by "Frames hint in the not-found notice" (plain text).

## ADDED Requirements

### Requirement: Frames hint in the not-found notice
When the page has iframes, the Elements pane's not-found notice SHALL say "App in an iframe? Open the Aurelia panel to pick its frame." as plain text, with no button.

#### Scenario: Notice text [unit]
- **WHEN** the pane shows the not-found notice and the page has iframes
- **THEN** the notice contains that sentence and no button or link names the Aurelia panel

### Requirement: No panel bar in the Elements pane
The Elements pane SHALL NOT render an "Open in Aurelia panel" or "Switch to the Aurelia tab" control or its note, and SHALL send no `au-devtools:open-panel` message.

#### Scenario: Pane without the bar [e2e]
- **WHEN** a component is selected in the Elements panel on the v2 and the v1 fixture
- **THEN** the pane has no link or button named "Open in Aurelia panel" or "Switch to the Aurelia tab"
