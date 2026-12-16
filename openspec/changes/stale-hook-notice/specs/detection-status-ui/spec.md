## ADDED Requirements

### Requirement: Older inspector notice
When an Aurelia app is detected and the page's hook carries a build stamp other than the one the extension was built with (an older hook, including one that holds no stamp), the Aurelia panel, the Elements pane and the Sources pane SHALL show one status line "The page runs an older inspector. Reload the page." with a "Reload page" button. The extension SHALL NOT reinstall over the page's hook and SHALL NOT reload the page by itself. Aurelia 1 and Aurelia 2.

#### Scenario: Older hook [unit]
- **WHEN** the detection snapshot is `{ state: 'detected', version: 2, hookBuild: true }`
- **THEN** the shell shows "The page runs an older inspector. Reload the page." and a "Reload page" button, and activating it calls the reload once

#### Scenario: Same build [unit]
- **WHEN** the snapshot's `hookBuild` equals the extension's build stamp
- **THEN** no older inspector line is shown

#### Scenario: Older hook in Chrome [e2e]
- **WHEN** the v2 fixture's hook carries another stamp before DevTools opens and the user opens the Aurelia panel
- **THEN** the panel shows the line, the hook is not installed again, and after Reload page the line is gone
