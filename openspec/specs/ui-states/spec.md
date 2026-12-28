# ui-states Specification

## Purpose

Defines how every DevTools view communicates detection, empty, loading and error states, and how status changes are announced to assistive technology.

## Requirements

### Requirement: Delayed detecting notice
While detection is pending, each surface SHALL show nothing for the first 300ms and then the notice "Looking for Aurelia…"; the delay timer SHALL be cleared when detection resolves or the view is hidden. Both surfaces SHALL use the one shared `DetectionStatus` timer, which is the `checkingDelayElapsed` mechanism from `main-world-early-hook` moved out of `sidebar-app`, not a second implementation.

#### Scenario: Not shown before 300ms
- **WHEN** a surface starts in the checking state (unit test with fake timers)
- **THEN** the detecting notice is absent at 299ms and present at 300ms

#### Scenario: Resolved before 300ms
- **WHEN** detection resolves to "detected" at 100ms
- **THEN** the detecting notice never appears

### Requirement: Global detection notices
Each surface SHALL show one global notice through `<state-notice>`, chosen with the `main-world-early-hook` precedence: extension reloaded (`role=alert`) > disabled > detected > not detected variant B (`hasPreHook: false`) > not detected variant A (`hasPreHook: true`) > detecting. Each surface SHALL hide the tab list while a global notice is shown and SHALL keep the settings gear reachable.

#### Scenario: Not detected, variant A
- **WHEN** the detection reply is `{ state: 'not-found', hasPreHook: true }` on `panel.html`
- **THEN** "No Aurelia app on this page yet" and "It is picked up automatically when it starts." are visible with the three checks and a "Troubleshooting" link, there is no "Reload page" button, no `role=tablist` is visible, and the "Settings" button is visible

#### Scenario: Disabled
- **WHEN** detection state is "disabled" (with `hasPreHook: false`)
- **THEN** "Aurelia DevTools is disabled on this page" is visible and there is no "Reload page" button

#### Scenario: Extension reloaded
- **WHEN** the extension context is invalidated
- **THEN** an element with `role=alert` contains "Extension was reloaded"

### Requirement: Reload offered only without the pre-hook
The variant B notice SHALL contain one `<button type="button">` "Reload page" that calls `debugHost.reloadInspectedPage()` once per activation, on both surfaces. No other notice SHALL offer a reload, and the UI SHALL never reload the page by itself.

#### Scenario: Not detected, variant B
- **WHEN** the detection reply is `{ state: 'not-found', hasPreHook: false }` on `panel.html` or `sidebar.html`
- **THEN** "No Aurelia app detected" and text saying the extension was not active when the page loaded are visible, with one "Reload page" button
- **AND** activating it calls the debug host's reload method exactly once

#### Scenario: No automatic reload
- **WHEN** a surface stays in variant B for longer than one detection poll interval
- **THEN** the reload method has not been called

### Requirement: Empty states
Detected views without content SHALL show an empty notice instead of blank space: no selection in the inspector, no components in the tree, and placeholder tabs.

#### Scenario: Tree has no components
- **WHEN** detection is "detected" and the component tree is empty
- **THEN** the Components start pane shows "No components rendered yet."

### Requirement: Loading keeps old content
While a pane reloads, it SHALL keep the previous content dimmed, set `aria-busy="true"` on the pane, and show a 2px accent bar that animates only when reduced motion is not requested.

#### Scenario: Busy pane
- **WHEN** the inspector is loading a new component while showing the old one
- **THEN** the inspector pane has `aria-busy="true"` and the previous section headers are still in the DOM
- **AND** `aria-busy` is removed when loading finishes

### Requirement: Per-section error with Retry
When a data call for one section returns a `HookCallError` (`{ error }`), only that section SHALL show an inline error: "Could not read <section name in lower case>." with `role="alert"` when it first appears, the raw error text as a muted detail, and a button with visible text "Retry" and accessible name "Retry <Section name>" that re-runs only that section's call. After a successful retry, focus SHALL move to that section's header button. Other sections SHALL stay unchanged.

#### Scenario: One section fails
- **WHEN** the debug host returns `{ error: 'TypeError: container is undefined' }` for the Dependency injection section
- **THEN** the Dependency injection section shows "Could not read dependencies." in an element with `role="alert"`, the text "TypeError: container is undefined", and a button named "Retry Dependencies", and the Bindables section still shows its values

#### Scenario: Retry re-runs one call
- **WHEN** the user activates "Retry Dependencies" and the call now succeeds
- **THEN** only the dependencies call is made again, the section shows its data without an error, and focus is on the Dependency injection section header button

#### Scenario: Error never reaches the view as data
- **WHEN** `getComputedProperties` returns a `HookCallError`
- **THEN** the computed properties section shows the error notice and no property rows

### Requirement: One section error renderer
`<inspector-view>` SHALL render every section error, including Dependencies, through `<state-notice state="error">`. It replaces the DI-only error from `main-world-early-hook` (detection-status-ui "DI read failure shows a section error with Retry"), keeping its copy and focus rule, and no other component SHALL render section errors.

#### Scenario: No second DI error renderer
- **WHEN** the sidebar and panel templates are searched after this change
- **THEN** "Could not read" appears only in `<state-notice>` usage through `<inspector-view>`, not in `sidebar-app.html`

### Requirement: Single polite live region
Each document SHALL contain exactly one `role=status` `aria-live=polite` region owned by the shell. It SHALL stay in the DOM in every state and announce detection results (once per change, not per poll), tree refresh counts (at most one per 2s) and settings changes. Errors SHALL use inline `role=alert` instead.

#### Scenario: One region per page
- **WHEN** `panel.html` or `sidebar.html` is loaded in any detection state
- **THEN** `document.querySelectorAll('[aria-live]')` contains exactly one element and it has `role="status"` and `aria-live="polite"`

#### Scenario: Announced once per change
- **WHEN** the detection poll returns variant B three times in a row
- **THEN** the live region text is set once

#### Scenario: Detection announced
- **WHEN** detection resolves to an Aurelia 2 app
- **THEN** the live region text is "Aurelia 2 app detected"

#### Scenario: Tree refresh throttled
- **WHEN** the tree refreshes three times within 2s (unit test with fake timers)
- **THEN** the live region text changes at most once in that window

### Requirement: Shell region replaces the notice wrapper
Detection notices SHALL NOT carry their own `aria-live`. The shell region replaces the `aria-live="polite"` notice wrapper from `main-world-early-hook` (detection-status-ui "Detection changes are announced once through one live region"); that change's scenario "Live region persists" is superseded by the scenario below.

#### Scenario: Region persists across a state change
- **WHEN** the state changes from checking to detected
- **THEN** the same `role="status"` element is present before and after the change, and the notice elements have no `aria-live` attribute

### Requirement: Not-found notice gives next steps
The `not-found` notice SHALL read heading "No Aurelia app on this page yet" and text "It is picked up automatically when it starts.", followed by a list of next steps and a link "Troubleshooting" to https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html. `not-found-reload`, `disabled` and `invalidated` keep their texts.

#### Scenario: Panel notice [unit]
- **WHEN** the panel shows the `not-found` state
- **THEN** the heading, the text, both list items and the "Troubleshooting" link are rendered

#### Scenario: Link follows the docs version [unit]
- **WHEN** the link target is compared with `docs/antora/antora.yml`
- **THEN** it contains the version that file names

### Requirement: Not-found next steps
The `not-found` list of next steps SHALL read "Production build? Some builds remove what DevTools needs to find the app." and "Opened the page before installing the extension? Reload the page."; in the Elements pane it SHALL start with "App in an iframe? Select an element inside it in Elements." when `listFrames` reports an iframe with an app. The panel SHALL show no iframe item, since it lists iframe apps itself. No item SHALL be a button.

#### Scenario: Pane without iframes [unit]
- **WHEN** the pane shows `not-found` on a page with no iframe app
- **THEN** the iframe item is not rendered

#### Scenario: Panel [unit]
- **WHEN** the panel shows `not-found`
- **THEN** it lists the two checks and no iframe item

### Requirement: Toolbar order and words
Every panel tab toolbar SHALL order its controls as: scope selector, primary actions, Clear, category chips and view options. A search SHALL NOT be in a toolbar but in the search row, whose end holds the view options of a pane without other controls. Refresh SHALL be in the status bar only. Clear in a toolbar SHALL show the word "Clear" and SHALL be disabled, not hidden, while there is nothing to clear. Chip labels SHALL be whole words at every width.

#### Scenario: Store order [unit]
- **WHEN** the Store toolbar renders with two stores
- **THEN** its controls in DOM order are the store select, Dispatch…, Pause, Clear, Preserve log, and the search row under it holds "Filter actions", "Use regular expression"

#### Scenario: Messages order [unit]
- **WHEN** the Messaging Messages toolbar renders
- **THEN** its controls in DOM order are Pause, Clear, Preserve log, and the search row above the list holds "Filter messages", "Use regular expression"

#### Scenario: Timeline order [unit]
- **WHEN** the Timeline toolbar renders
- **THEN** its controls in DOM order are Record, Reload and record, Clear, Load…, then the layer chips, then the search row with "Filter events", "Use regular expression"

### Requirement: One Refresh button
Tabs that reload data from the page SHALL use the shared `<refresh-button>`: an icon button with the same icon, `aria-label` "Refresh <things>" and title "Read <things> again from the page", where <things> names what the tab reads ("apps", "components", "services", "routes", …). Each such tab SHALL have exactly one, at the right end of the panel status bar.

#### Scenario: Labels [unit]
- **WHEN** `<refresh-button things="routes">` renders
- **THEN** the button has `aria-label` "Refresh routes" and title "Read routes again from the page" and calls `refresh` once on click

#### Scenario: Every reloading tab [e2e]
- **WHEN** the user opens Overview, Components, Services, Resources, Messaging Subscribers, Router, Store, i18n, Validation and Plugins in turn
- **THEN** the status bar's last button has a title starting with "Read " and ending with " again from the page", and the tab panel holds no button named "Refresh …"

### Requirement: Toolbars wrap instead of stacking
A toolbar SHALL be one row that wraps; a search row SHALL be one row of full width that never wraps. No toolbar SHALL scroll horizontally.

#### Scenario: Narrow Store [e2e]
- **WHEN** the panel is 360px wide and the Store tab is shown
- **THEN** the toolbar has no horizontal overflow and the status bar's "Refresh store state" is visible

### Requirement: Round 10 state texts
Empty, loading and error texts SHALL say what is missing and what happens next, with the `…` character: Store "Loading store…", "Time travel is off: this store does not keep past states.", "This store does not keep the state of past actions.", "Could not read the store."; Router "Select a route to see its config, params and hooks.", "No params", "No query params", "No data"; Reactivity "This component has no getters that depend on observed values."; Profiler column "Waiting".

#### Scenario: Router detail empty [unit]
- **WHEN** the Router tab shows no selected route
- **THEN** the detail says "Select a route to see its config, params and hooks."

#### Scenario: Store loading [unit]
- **WHEN** the Store tab waits for its first snapshot
- **THEN** it says "Loading store…"

### Requirement: One look for source links
Every detail area that opens code SHALL use two `nav-action` buttons in this order: "Sources" (`aria-label` "Open <thing> in Sources") and "Editor" (`aria-label` "Open <thing> in editor"), in the Components inspector header style, such as the details of Services, Router, Profiler, Messaging and Timeline. The inspector header uses the same buttons; every row, such as a stack frame, a member row or a row of the inspector's Errors section, uses their icon-only form.

#### Scenario: Services detail [unit]
- **WHEN** a registration with a class key is selected in Services
- **THEN** the detail shows the `nav-action` buttons "Sources" and "Editor" in that order, named "Open AuthService in Sources" and "Open AuthService in editor", and no `text-btn` source button

#### Scenario: Router fallback [unit]
- **WHEN** a route with a fallback function is shown
- **THEN** its fallback row has the `nav-action` buttons "Open fallback in Sources" and "Open fallback in editor" in that order

### Requirement: Source link disabled states
For a gone component both source buttons SHALL be `aria-disabled="true"` with the title "This component is no longer on the page.". Otherwise "Open in editor" SHALL take its title and unavailable reason from the editor opener.

#### Scenario: Gone component [unit]
- **WHEN** the Profiler detail names a component that is no longer on the page
- **THEN** both buttons are `aria-disabled="true"` with that title

### Requirement: Words for icon controls
The regular expression toggle SHALL show `.*` only (accessible name and title "Use regular expression", `aria-pressed` for its state). The refresh button SHALL show its icon followed by "Refresh" (accessible name "Refresh <things>").

#### Scenario: Regex toggle [unit]
- **WHEN** the Messaging, Services or Store filter renders
- **THEN** the toggle's visible text is ".*"

#### Scenario: Refresh [unit]
- **WHEN** a refresh button renders
- **THEN** its visible text is "Refresh"

### Requirement: Refresh tooltip wording
The shared Refresh button's tooltip SHALL read "Read <things> again from the page", so it does not sound like a page reload.

#### Scenario: Router Refresh [unit]
- **WHEN** the Router tab renders its Refresh button
- **THEN** its title is "Read routes again from the page"

### Requirement: No-match line on every filtered list
When a non-empty text filter hides every row, every list SHALL show `No <things> match "<query>".` with a "Clear filter" button that empties the filter and moves focus to it. Aurelia 1 and Aurelia 2.

#### Scenario: Resources [unit]
- **WHEN** the Resources filter is `zzz` and no resource matches
- **THEN** the list shows `No resources match "zzz".` and "Clear filter"

#### Scenario: Store actions [unit]
- **WHEN** the Store action filter matches no action
- **THEN** `No actions match "<query>".` is shown and "Clear filter"

#### Scenario: Clear filter [e2e]
- **WHEN** the user presses Clear filter in Services on the v1 fixture
- **THEN** the filter is empty, has focus, and the services are listed again

### Requirement: One sentence for one state
Each of these states SHALL have one sentence, held once in `src/shared` and used on every surface: the component is gone, "This component is no longer on the page."; the hook does not answer, "The page did not answer. Reload the page."; an action failed, "Could not <action>", with the reason when there is one; a filter hides everything, `No <things> match "<query>".` with a button that clears it. Internal names and codes SHALL NOT be shown.

#### Scenario: Sentences stand once [unit]
- **WHEN** the sources of the panel and the panes are read
- **THEN** no template or view model holds one of these sentences or an older wording itself

#### Scenario: Code of the hook [unit]
- **WHEN** opening a source answers `{ error: 'gone' }`
- **THEN** the message ends with "It is no longer on the page."

### Requirement: One position for empty texts
Empty texts and notices SHALL stand at the same position in every pane, on the edge of the names in the detail heads. The Overview keeps them in its centred column.

#### Scenario: One position [unit]
- **WHEN** the padding of empty texts and notices is read from the stylesheets
- **THEN** both have the same one, and only the Overview sets another inline padding
