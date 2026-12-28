# detection-status-ui Specification

## Purpose

Defines what the DevTools sidebar tells the user about detection and about data the pre-hook provides: the detection notices, and the DI section's empty and error states. The goal is that users never see a misleading empty state.

## Requirements

### Requirement: Detection state precedence
The sidebar SHALL show exactly one detection state, chosen in this order: extension reloaded, disabled, detected, not detected without pre-hook (variant B), not detected with pre-hook (variant A), detecting.

#### Scenario: Opted-out page never shows variant B
- **WHEN** the detection reply is `{ state: 'disabled', hasPreHook: false }`
- **THEN** the sidebar shows the "disabled" notice and not the reload notice

#### Scenario: Variant A
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: true }`
- **THEN** the sidebar shows "No Aurelia app on this page yet" with "It is picked up automatically when it starts.", the checks list (without the iframe check when the page has no iframe with an app), a "Troubleshooting" link, and no reload button

#### Scenario: Variant B
- **WHEN** the reply is `{ state: 'not-found', hasPreHook: false }`
- **THEN** the sidebar shows "No Aurelia app detected" with text saying the extension was not active when the page loaded, and a `Reload page` button

#### Scenario: Detected wins over not-found
- **WHEN** the reply is `{ state: 'detected', version: 2, hasPreHook: false }`
- **THEN** the sidebar shows the detected view

### Requirement: Reload button reloads the inspected page
The variant B notice SHALL contain one `<button type="button">` labelled "Reload page" that reloads the inspected page once when activated. The UI SHALL never reload the page by itself.

#### Scenario: Reload via button
- **WHEN** the user activates "Reload page" with a click, Enter or Space
- **THEN** the debug host's reload method is called exactly once

#### Scenario: No automatic reload
- **WHEN** the sidebar stays in variant B for longer than one detection poll interval
- **THEN** the reload method has not been called

### Requirement: Detecting notice appears only after a delay
The "Looking for Aurelia…" notice SHALL become visible only when the state is still `checking` 300ms after the sidebar attached.

#### Scenario: Fast detection does not flash
- **WHEN** the detection reply arrives 100ms after attach with state `detected`
- **THEN** the detecting notice was never rendered

#### Scenario: Slow detection shows the notice
- **WHEN** the state is still `checking` 300ms after attach
- **THEN** the detecting notice is rendered

### Requirement: Detection changes are announced once through one live region
Detection changes SHALL be announced through the single shell-owned `role="status"` `aria-live="polite"` region (ui-states "Single polite live region"), which stays in the DOM in every state. The detection notices themselves SHALL NOT carry `aria-live`. A state SHALL be announced once when it changes, not on every poll. `role="alert"` SHALL be used only for the extension-reloaded notice and section errors.

#### Scenario: Live region persists
- **WHEN** the state changes from `checking` to `detected`
- **THEN** the same `role="status"` `aria-live="polite"` element is present before and after the change, and the notice elements have no `aria-live` attribute

#### Scenario: No alert role on non-errors
- **WHEN** the sidebar shows variant A, variant B or disabled
- **THEN** no element in the notice has `role="alert"`

#### Scenario: Focus is not moved
- **WHEN** the detection state changes while focus is on a toolbar control
- **THEN** `document.activeElement` is unchanged

### Requirement: DI section shows why it is empty
The DI section SHALL say "Not available for this build." when the registration map could not be found. When the lookup worked and found no declared or held service, the section SHALL NOT be shown (component-inspector "Empty Dependency injection"). Aurelia 1 components SHALL show their dependencies like Aurelia 2 ones.

#### Scenario: Unsupported build [unit]
- **WHEN** the DI data reason is `build`
- **THEN** the section text is "Not available for this build."

#### Scenario: Old copy removed
- **WHEN** the sidebar template and `src` are searched
- **THEN** "No dependency information available.", "Injects no services." and "Not available for Aurelia 1." do not appear

### Requirement: DI read failure shows a section error with Retry
When reading DI data returns an error, the DI section SHALL show "Could not read dependencies." with `role="alert"`, and a `Retry` button that requests the data again. After a retry, focus SHALL stay in the DI section.

#### Scenario: Error then retry succeeds
- **WHEN** the first DI read returns `{ error }`, and the user activates Retry and the second read succeeds
- **THEN** the error is replaced by the DI data, and focus is on the DI section header

### Requirement: Notices fit a 200px sidebar
At a sidebar width of 200px, the detection notices and the reload button SHALL wrap without horizontal scrolling or truncated button labels.

#### Scenario: Narrow sidebar
- **WHEN** `sidebar.html` is rendered 200px wide in variant B
- **THEN** `document.documentElement.scrollWidth <= clientWidth`, and the "Reload page" button text is fully visible

### Requirement: Detecting notice after every navigation
Each time the detection state goes back to `checking` (for example after the inspected tab navigates), the surfaces SHALL restart the 300 ms delay and then show "Looking for Aurelia…" while the state is still `checking`.

#### Scenario: Second navigation [unit]
- **GIVEN** the state was `detected`
- **WHEN** a detection snapshot with state `checking` arrives and 300 ms pass
- **THEN** the notice "Looking for Aurelia…" is shown, and it was not shown at 299 ms

### Requirement: Not found after navigation
After every navigation of the inspected tab, the devtools page SHALL run its detection check once the page is `complete` plus 1 s (polling `readyState` every 250 ms for at most 10 s) and SHALL set the state to `not-found` when no Aurelia app is found. A newer navigation SHALL cancel a pending check. An app that starts later SHALL still be detected.

#### Scenario: Navigate to a page without Aurelia [e2e]
- **WHEN** the inspected tab of the v2 fixture navigates to a static page without Aurelia
- **THEN** the Elements pane, and the Aurelia panel once it is shown, show "No Aurelia app on this page yet" within 5 s and never stay blank

#### Scenario: Navigate back [e2e]
- **WHEN** the tab then navigates back to the v2 fixture
- **THEN** the panel shows the Components tab with the fixture tree

### Requirement: Popup points to the panel
On a page with Aurelia 1 or 2, the extension popup SHALL read "Aurelia <n> detected on this page." and "Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane.". Every popup page SHALL declare `lang="en"` and `color-scheme` "light dark".

#### Scenario: Aurelia 2 page [e2e]
- **WHEN** the popup opens on the v2 fixture
- **THEN** it reads "Aurelia 2 detected on this page." and "Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane."

#### Scenario: Aurelia 1 page [e2e]
- **WHEN** the popup opens on the v1 fixture
- **THEN** it reads "Aurelia 1 detected on this page." and the same second sentence

### Requirement: Not-detected popup next steps
The "Aurelia not detected" popup SHALL list "Opened the page before installing the extension? Reload the page." and "Production build? Some builds remove what DevTools needs to find the app." under its heading.

#### Scenario: Missing popup [unit]
- **WHEN** `popups/missing.html` is read
- **THEN** it has the heading "Aurelia not detected" and both lines

### Requirement: Older inspector notice
When an Aurelia app is detected and the page's hook carries a build stamp other than the one the extension was built with (an older hook, including one that holds no stamp), the Aurelia panel, the Elements pane and the Sources pane SHALL show one status line "The page still runs the old version of Aurelia DevTools. Reload the page." with a "Reload page" button. The extension SHALL NOT reinstall over the page's hook and SHALL NOT reload the page by itself. Aurelia 1 and Aurelia 2.

#### Scenario: Older hook [unit]
- **WHEN** the detection snapshot is `{ state: 'detected', version: 2, hookBuild: true }`
- **THEN** the shell shows "The page still runs the old version of Aurelia DevTools. Reload the page." and a "Reload page" button, and activating it calls the reload once

#### Scenario: Same build [unit]
- **WHEN** the snapshot's `hookBuild` equals the extension's build stamp
- **THEN** no such line is shown

#### Scenario: Older hook in Chrome [e2e]
- **WHEN** the v2 fixture's hook carries another stamp before DevTools opens and the user opens the Aurelia panel
- **THEN** the panel shows the line, the hook is not installed again, and after Reload page the line is gone

### Requirement: Reconnect says what to do
When the connection to the extension is lost, the panel and the panes SHALL say "Close and reopen DevTools to reconnect.".

#### Scenario: Extension reloaded [unit]
- **WHEN** the extension was reloaded while DevTools is open
- **THEN** the notice of the panel holds that sentence and does not name a pane
