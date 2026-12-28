# devtools-panel Specification

## Purpose

Provides the top-level Aurelia DevTools panel: a tabbed surface (Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation and Plugins, in groups) that hosts every global feature of the extension.

## Requirements

### Requirement: Aurelia panel registration
The extension SHALL register a DevTools panel titled "Aurelia" whose page is `panel.html`, packaged in the build output. The manifest SHALL NOT list `panel.html`, `sidebar.html` or the devtools page in `web_accessible_resources`.

#### Scenario: Panel page loads with a debug host
- **WHEN** Playwright opens `chrome-extension://<id>/panel.html` without a DevTools window
- **THEN** the page renders the panel shell element without console errors
- **AND** the panel uses the same debug host as `sidebar.html`, so tests can set detection state through the view-model

#### Scenario: Panel is created from the devtools page
- **WHEN** the devtools page script runs with a mocked `chrome.devtools.panels.create`
- **THEN** it is called once with title "Aurelia" and page `panel.html`

#### Scenario: No web-accessible pages [unit]
- **WHEN** `manifest.json` is read
- **THEN** it has no `web_accessible_resources` key

#### Scenario: Surfaces load in real DevTools [e2e]
- **WHEN** the built extension is loaded and DevTools opens on each fixture
- **THEN** the Aurelia panel, the Elements sidebar pane and the Sources pane render

### Requirement: Tab keyboard navigation
The tab list SHALL use automatic activation with roving tabindex: arrow keys move focus and selection together, Home/End go to the first/last tab, and movement wraps at the ends.

#### Scenario: Right and Left arrows move the selection
- **WHEN** focus is on the Components tab and the user presses ArrowRight
- **THEN** the Services tab is focused and has `aria-selected="true"`, Components has `aria-selected="false"`
- **AND** pressing ArrowLeft returns focus and selection to Components

#### Scenario: Wrap and Home/End
- **WHEN** focus is on the last tab and the user presses ArrowRight
- **THEN** Overview is focused and selected
- **AND** End selects the last tab and Home selects Overview

#### Scenario: Alt+] and Alt+[ cycle tabs by physical key
- **WHEN** focus is anywhere in the panel in real DevTools outside a text field, Store is selected and the user presses Alt+] and then Alt+[
- **THEN** Messaging is selected and then Store again, and DevTools still shows the Aurelia panel
- **AND** the keys are matched by `event.code` BracketRight / BracketLeft, so on a de-DE layout Alt++ and Alt+Ü do the same
- **AND** the tab list has `aria-keyshortcuts="Alt+BracketLeft Alt+BracketRight"` and the title "Previous / next tab: Alt+[ / Alt+]. Commands: Ctrl+K"
- **AND** no tab's own title names the Alt keys
- **AND** the narrow-width tab menu button is titled "<active tab> tab is open: choose another tab" and each menu item carries its tab title

#### Scenario: Alt+] from Components
- **WHEN** Components is selected and the user presses Alt+]
- **THEN** Services is selected

#### Scenario: Ctrl+[ and Ctrl+] stay with DevTools
- **WHEN** the user presses Ctrl+] in the Aurelia panel in real DevTools
- **THEN** the panel does not handle or stop the key, and DevTools switches to the next DevTools panel
- **AND** AltGr (Ctrl+Alt), Alt+Shift, Alt+Meta, and Alt+[ / Alt+] typed in an input or textarea do not cycle tabs

#### Scenario: Single tab stop
- **WHEN** the tab list is rendered
- **THEN** only the selected tab has `tabindex="0"` and the others have `tabindex="-1"`

#### Scenario: Tab tooltips
- **WHEN** the user hovers a panel tab
- **THEN** its title starts with the tab label and says what the tab shows, for example Timeline: "Timeline: DOM events, messages, navigations, errors and warnings over time"

### Requirement: Inactive tabs stay mounted
Switching tabs SHALL hide inactive tab panels with the `hidden` attribute instead of destroying them, and SHALL pause the timers of hidden tabs.

#### Scenario: State survives a tab switch
- **WHEN** the user resizes the Components split, switches to Router, and back to Components
- **THEN** the Components split keeps its size and the inspector keeps its selected component

#### Scenario: Hidden panel runs no timers
- **WHEN** the panel receives a hidden notification in a unit test with a fake debug host and fake timers
- **THEN** no interval or timeout callback of the panel shell fires until it is shown again

### Requirement: Last active tab is remembered
The panel SHALL persist the active tab id and restore it on the next load, falling back to Overview for missing or unknown values.

#### Scenario: Restore the last tab
- **WHEN** the user selects Router and reloads `panel.html`
- **THEN** the Router tab is selected after load

#### Scenario: Invalid stored value
- **WHEN** the stored tab value is "bogus"
- **THEN** Overview is selected and no error is thrown

#### Scenario: No stored tab [unit]
- **WHEN** the panel loads with no stored tab on a detected page
- **THEN** Overview is selected

#### Scenario: Fresh panel in Chrome [e2e]
- **WHEN** DevTools opens the Aurelia panel for the first time on the v2 and v1 fixtures
- **THEN** the Overview tab is selected and its app section is shown

### Requirement: Placeholder feature tabs
Until their own changes ship, the Timeline, Router, Services and Store tabs SHALL render the shared split layout with an empty-state notice "Coming in a later version." for both Aurelia 1 and Aurelia 2 apps.

#### Scenario: Placeholder content
- **WHEN** the user selects the Store tab
- **THEN** its tab panel contains a `role=separator` and the text "Coming in a later version."

### Requirement: Open-panel request handling
The devtools page SHALL bring the panel to front with `panel.show()` only for `inspectAurelia()` from the Console, the one DevTools-dispatched user action Chrome runs it in, and SHALL answer no `au-devtools:open-panel` runtime message.

#### Scenario: Panel shown on request
- **WHEN** the devtools page gets an `inspect-request` event from `inspectAurelia()` for its inspected tab and the panel handle has `show`
- **THEN** `show()` is called once (unit test with a `chrome` mock)

#### Scenario: Message for another tab is ignored
- **WHEN** an `au-devtools:open-panel` runtime message arrives, for any tab
- **THEN** `show()` is not called and no open request is handed to the panel

### Requirement: Panel preselects the requested component
The panel page SHALL take the open request the devtools page hands over (window key and event). When the request's `tabId` equals the inspected tab and it carries a `componentId`, the panel SHALL activate the Components tab and select that component through the existing `selectComponentByKey` inspector path. Requests for another tab, or without `componentId`, SHALL change nothing. The panel SHALL NOT listen for `au-devtools:open-panel` runtime messages.

#### Scenario: Component preselected
- **WHEN** `panel-app` gets the open request `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'c7' }` (unit test with a fake debug host) while the Router tab is active
- **THEN** the Components tab is selected and `selectComponentByKey` is called once with `'c7'`

#### Scenario: Other tab ignored by the panel
- **WHEN** the same request carries another `tabId`
- **THEN** `selectComponentByKey` is not called and the active tab is unchanged

### Requirement: Single visibility hook point
The panel's visibility SHALL be exposed only as the `au-devtools:visibility` `CustomEvent` with detail `{ visible: boolean }`, dispatched by the devtools page on the panel window from `onShown`/`onHidden`, and handled by the panel shell, which calls `debugHost.setActive(visible)`. Features SHALL subscribe through the panel shell or the debug host and SHALL NOT register their own `onShown`/`onHidden` listeners.

#### Scenario: Devtools page dispatches visibility
- **WHEN** the mocked panel's `onShown` and then `onHidden` callbacks fire (unit test with a `chrome` mock on `devtools.ts`)
- **THEN** the panel window receives `au-devtools:visibility` with `visible: true` and then `visible: false`

#### Scenario: Panel shell forwards visibility to the debug host
- **WHEN** `panel-app` receives `au-devtools:visibility` with `visible: false` and then `visible: true` (unit test with a fake debug host, task 7.2)
- **THEN** `debugHost.setActive` is called with `false` and then `true`

### Requirement: One name per action
Every jump to a component SHALL be labelled "Select in Components"; every jump to another Aurelia tab "Show in <Tab>"; the inspector's More actions item SHALL read "Show in Services" and a dependency's name link SHALL carry the title "Show <name> in Services". New copy SHALL follow the glossary in `docs/team/design-constraints.md` §10 Words.

#### Scenario: Profiler and Messaging use the same words [unit]
- **WHEN** the Profiler detail and a Messaging subscriber detail are rendered
- **THEN** both buttons read "Select in Components"

### Requirement: Loading and filter words
Loading texts SHALL use the `…` character ("Loading routes…", "Loading services…"). List filter placeholders SHALL name what they filter ("Filter events", "Filter messages", "Filter channels and signals", "Filter services", "Filter properties", "Filter actions"); tree search keeps "Find component" and "Find route".

#### Scenario: No three-dot loading text [unit]
- **WHEN** the Router and Services tabs show their loading state
- **THEN** the texts are "Loading routes…" and "Loading services…"

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in every tab with a Clear button, outside text fields, through one `isClearShortcut` check in `src/shared/shortcuts.ts`. Inside a text field the key SHALL keep its default. The Store SHALL NOT clear on Ctrl+K. Clear buttons SHALL name Ctrl+L in their titles, for example "Clear timeline (Ctrl+L)", "Clear problems (Ctrl+L)" and "Clear the navigation history (Ctrl+L)".

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L outside the filter
- **THEN** the list is empty and "Messages cleared" is announced; Ctrl+L inside the filter clears nothing

#### Scenario: Store Ctrl+K [e2e]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+K
- **THEN** the action log keeps its actions

#### Scenario: Router History [unit]
- **WHEN** History is shown with rows and the user presses Ctrl+L
- **THEN** the history is empty

### Requirement: Inspect requests from the page
The devtools page SHALL handle `inspect-request` events from its inspected tab by bringing the Aurelia panel to the front (`panel.show()` where available) and sending `OpenPanelMessage` with the component id and the frame URL (null for the top frame); when the panel window does not exist yet it SHALL deliver the request on the panel's first show. The panel SHALL expand that frame's row when needed and select the component's row (`aui-N@<frame URL>` inside an iframe) in Components.

#### Scenario: Console to panel [e2e]
- **WHEN** the user runs `inspectAurelia(document.querySelector('user-card'))` in the Console
- **THEN** the Aurelia panel is shown with `user-card` selected in Components

#### Scenario: Other tab ignored [unit]
- **WHEN** an `inspect-request` arrives from another tab
- **THEN** the devtools page does nothing

### Requirement: Version label only when known
The panel and pane headers SHALL show no Aurelia version; the Overview heading and Settings show it. The detection announcement SHALL stay "Aurelia <n> app detected", or "Aurelia app detected" when the version is unknown.

#### Scenario: Known version [unit]
- **WHEN** the shell is detected with version 2
- **THEN** neither the panel bar nor the Elements toolbar shows "Aurelia 2", and "Aurelia 2 app detected" is announced

#### Scenario: Unknown version [unit]
- **WHEN** the shell is detected without a version
- **THEN** "Aurelia app detected" is announced

### Requirement: Pick only while detected
The Pick button SHALL be rendered in the panel and the Elements pane only while an Aurelia app is detected; while it is not rendered, Alt+P SHALL do nothing and announce nothing.

#### Scenario: Page without Aurelia [unit]
- **WHEN** the detection state is `not-found`
- **THEN** no "Pick a component on the page" button exists in either shell

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router, Store, i18n, Validation, Plugins and Problems, in that order. It SHALL leave out Router or Store when no app of the frame has one, i18n without `au:i18n`, Validation without `au:validation`, and Plugins without a plugin panel, and Problems without a problem. A tab SHALL be kept while its presence is unknown and it is active.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels, i18n or validation, with a router and a store
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture without `?plugin`
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store in that order

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel, i18n and validation
- **THEN** the tab list ends with Router, Store, i18n, Validation and Plugins

#### Scenario: Only i18n [unit]
- **WHEN** `getPlugins()` lists `au:i18n` and no `au:validation` and no plugin panel
- **THEN** the tab list has i18n after Store, no Validation tab and no Plugins tab

#### Scenario: i18n and Validation stay unknown [unit]
- **WHEN** `getPlugins()` has not answered yet and the active tab is Components
- **THEN** the tab list has no i18n and no Validation tab

#### Scenario: No router [e2e]
- **WHEN** the panel is opened on the v2 fixture with `?noRouter`
- **THEN** the tab list has no Router tab and Store is still listed

#### Scenario: One app with a store is enough [unit]
- **WHEN** `getApps()` returns two apps and only the first has a store and a router
- **THEN** Store and Router are listed

### Requirement: Problems tab appears with the first problem
The Problems tab SHALL be the last tab, in its own group, and SHALL be left out until the frame has a problem. Once shown it SHALL stay until the page is left. It SHALL have no badge.

#### Scenario: First error [unit]
- **WHEN** the panel shows Components and the page throws
- **THEN** the tab list ends with Problems, the active tab and the focus do not change

#### Scenario: Clear [unit]
- **WHEN** the user clears the last problem
- **THEN** the tab stays until the page is left

### Requirement: When the panel reads problems
The panel SHALL read the problems once per page, follow the pushed errors, and read again when Problems is shown, without polling. Unregistered elements SHALL be read again after the first tree change of the page, and after later ones only while Overview or Problems is shown.

#### Scenario: Tree changes behind another tab [unit]
- **WHEN** Components is shown and the tree changes twice, more than 250 ms apart
- **THEN** the unregistered elements are read again once

### Requirement: Tab groups
Each panel tab SHALL belong to one group: Overview; Inspect (Components, Services, Resources); Performance (Timeline, Messaging, Profiler, Memory); App state (Router, Store, i18n, Validation); Plugins; Problems. Among the tabs shown in the bar, a tab whose group differs from the tab shown before it, other than the first shown tab, SHALL start with a 1 px `--divider` line inside its own padding.

#### Scenario: Lines at full width [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels and every tab fits
- **THEN** exactly Components, Timeline and Router carry the group-start mark

#### Scenario: Line next to an active tab from a later group [unit]
- **WHEN** the shown tabs are Overview, Components, Services, Resources, Timeline and Store, with Store active and the others in the "More tabs" menu
- **THEN** Components, Timeline and Store carry the group-start mark

#### Scenario: Messaging in Performance [unit]
- **WHEN** every tab fits
- **THEN** Messaging is between Timeline and Profiler and carries no group-start mark

#### Scenario: No width cost [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture without `?plugins`
- **THEN** the tabs in the bar are Overview (the logo tab), Components, Services, Resources, Timeline, Messaging and Profiler, and Memory, Router and Store are in the "More tabs" menu

### Requirement: Group lines stay visual
The group lines SHALL add no width, no text, no role and no accessible name. Group names SHALL NOT be shown in the panel. In the "More tabs" menu an item whose group differs from the item before it, other than the first, SHALL be preceded by a non-focusable `role=separator` line.

#### Scenario: Not announced [unit]
- **WHEN** the tab list is rendered
- **THEN** it owns only elements with `role=tab`, and each tab's accessible name is its label

#### Scenario: Lines in the More tabs menu [unit]
- **WHEN** the menu holds Memory, Router and Store
- **THEN** one `role=separator` sits between Memory and Router, none before Memory, and ArrowDown from Memory focuses Router

### Requirement: Fallback when a tab is left out
A remembered or requested tab that is left out SHALL fall back to Overview. When an active tab goes because the page has no plugin panel, router, store, i18n or validation, Overview SHALL be selected and "<Tab> tab closed: no <thing> on this page" announced ("Plugins tab closed: no plugin panels on this page", "Router tab closed: no router on this page", "Store tab closed: no store on this page", "i18n tab closed: no i18n on this page", "Validation tab closed: no validation on this page").

#### Scenario: Last plugin goes [unit]
- **WHEN** Plugins is active and the last plugin panel unregisters while the page has no i18n and no validation
- **THEN** Overview is selected and the announcement is made

#### Scenario: Store remembered on a page without a store [unit]
- **WHEN** the remembered tab is Store and `getApps()` reports no store
- **THEN** Overview is selected and "Store tab closed: no store on this page" is announced

#### Scenario: i18n goes [unit]
- **WHEN** i18n is active and a new document loads whose `getPlugins()` lists no `au:i18n`
- **THEN** Overview is selected and "i18n tab closed: no i18n on this page" is announced

#### Scenario: Remembered plugin tab [unit]
- **WHEN** the remembered tab is `validation` and the page has no validation
- **THEN** Overview is selected

### Requirement: More tabs menu
When the available tabs do not fit the tab bar, the tabs that do not fit SHALL move, from the end, into a "»" button (`aria-label` and title "More tabs", `aria-haspopup="menu"`) whose menu lists them as `menuitemradio`. Home and End SHALL go to its first and last entry. The active tab SHALL always stay in the bar. This SHALL be the only overflow mechanism at every width.

#### Scenario: Default width [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture
- **THEN** no tab label is clipped and every tab is either in the bar or in the "More tabs" menu

#### Scenario: Choosing from the menu [unit]
- **WHEN** the user chooses "Store" in the "More tabs" menu
- **THEN** the Store tab is selected and shown in the bar

#### Scenario: Home and End [unit]
- **WHEN** the menu is open and the user presses End, then Home
- **THEN** the last entry has the focus, then the first

### Requirement: Panel toolbar
The panel's `role=toolbar` "Panel actions" SHALL contain only the Pick button and the Settings button with the DevTools gear icon. Highlight on hover SHALL be changed in Settings or with Alt+H.

#### Scenario: Toolbar buttons [unit]
- **WHEN** the panel is detected
- **THEN** the "Panel actions" toolbar contains exactly "Pick a component on the page" and "Settings"

### Requirement: Memory tab in the tab list
The tab list SHALL include "Memory" directly after "Profiler", on Aurelia 1 and 2 pages.

#### Scenario: v2 [unit]
- **WHEN** the panel is detected on Aurelia 2
- **THEN** the tab list has Components, Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store in that order

#### Scenario: v1 [unit]
- **WHEN** the panel is detected on Aurelia 1
- **THEN** the tab list has Memory after Profiler

### Requirement: Page change means a new document
The debug host SHALL treat `chrome.devtools.network.onNavigated` as a page change only when the inspected page's `performance.timeOrigin` differs from the last value read, or cannot be read. A same-document URL change (router `pushState`, `replaceState`, hash change) SHALL NOT clear the Timeline, Messaging, Store, update counts or error counts, SHALL NOT end a running pick and SHALL NOT reinstall the hook.

#### Scenario: Router navigation in Chrome 158 [unit]
- **GIVEN** the stored `timeOrigin` is 1733480000000.5
- **WHEN** `onNavigated` fires and the page still reports 1733480000000.5
- **THEN** no page listener runs, `onInspectedUrlChanged` runs once and a running pick continues

#### Scenario: Reload [unit]
- **WHEN** `onNavigated` fires and the page reports a different `timeOrigin`
- **THEN** every page listener runs once, as before

### Requirement: Detail sections keep the inspector's indent
The detail sections of the Services, Router, Store, Plugins, Timeline and Leak check tabs SHALL follow the same nesting rule as the inspector: the first visible content of a section's child rows starts one indent step (12 px, ± 2 px) right of its header's disclosure, never flush with it.

#### Scenario: Nested detail section [e2e]
- **GIVEN** a panel tab shows a detail section with an open nested section
- **WHEN** its first row and the nested header's disclosure are measured
- **THEN** the row's content starts 12 px (± 2 px) right of the disclosure

### Requirement: Timeline tab title names every layer
The Timeline tab's title SHALL be "Timeline: DOM events, messages, navigations, errors and warnings over time".

#### Scenario: Title text [unit]
- **WHEN** the panel tab list is read
- **THEN** the Timeline entry's title is "Timeline: DOM events, messages, navigations, errors and warnings over time"

### Requirement: Open a saved profile without an app
In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia app detected" SHALL offer a text button "Load…" (title "Open a profile saved with the Profiler's Save") that opens a file with the same checks and messages as the Profiler's Load. The Elements pane SHALL NOT show it.

#### Scenario: Button in the panel only [unit]
- **WHEN** the panel and the Elements pane show the `not-found` notice
- **THEN** only the panel's notice has "Load…"

#### Scenario: Invalid file [unit]
- **WHEN** the user picks a file that is not a saved profile
- **THEN** Load's error text is shown under the button as an alert and the notice stays

### Requirement: Profiler for a file only
With a valid file and no app detected, the panel SHALL show only the Profiler tab with the file's loaded line and a toolbar of Load…, Compare… and "Close profile" (title "Close the profile and go back"); Record, Reload and record, Save and Clear SHALL NOT be rendered.

#### Scenario: File shown [unit]
- **WHEN** the user opens a valid profile from the notice
- **THEN** the tab bar lists only "Profiler", the loaded line starts with "Loaded from" and there is no Record, Save or Clear button

#### Scenario: In Chrome [e2e]
- **WHEN** the panel is open on a page without Aurelia and the user opens a saved profile from `e2e/fixtures/`
- **THEN** the Profiler lists the file's activities

### Requirement: Close a file-only profile
"Close profile" SHALL return to the notice. When an app is detected while a file-only profile is shown, the normal tabs SHALL appear and the Profiler SHALL keep showing the file.

#### Scenario: Close [unit]
- **WHEN** the user presses "Close profile"
- **THEN** the notice "No Aurelia app on this page yet" is shown again

#### Scenario: App starts meanwhile [unit]
- **WHEN** an app is detected while the file is shown
- **THEN** all tabs are listed, the Profiler is selected and still shows the loaded line

### Requirement: Long sessions stay within the caps
With the panel open on a page that updates, publishes and dispatches every 50 ms for ten minutes, with Timeline recording, Track updates and the Performance track on, the panel SHALL answer a Components refresh within 2 s every minute, and the Timeline buffer, Messaging log, profiler activities and interactions SHALL stay at or under their caps. The check SHALL run only when `SOAK=1` is set.

#### Scenario: Soak run [e2e]
- **WHEN** `SOAK=1 SOAK_MINUTES=10` runs `e2e/tests/soak.spec.ts` on the v2 fixture with `?soak`
- **THEN** every minute the tree refresh renders within 2 s and each buffer is at or under its cap

#### Scenario: Skipped by default [e2e]
- **WHEN** the default Playwright suite runs without `SOAK`
- **THEN** the soak spec is skipped

### Requirement: Soak heap baseline
The soak check SHALL read the page and panel heap after a full garbage collection and SHALL fail when either is more than twice the lowest reading taken so far in the run.

#### Scenario: Heap measured against the lowest reading [e2e]
- **WHEN** the soak run takes its minute readings
- **THEN** each heap reading is compared with the lowest earlier reading, not with the first

### Requirement: Every double-click has a visible action and a key
Every double-click gesture in the panel and the Elements pane SHALL do the same as a visible, named control and a key on the focused row or element; a double-click SHALL NOT be the only way to an action. The shortcut list SHALL hold one line for all lists, "Alt+Enter", "Any list row", "Same as a double-click"; the title of a row, or of its name, SHALL say where it leads.

#### Scenario: Control and key run the double-click's action [unit]
- **WHEN** a row whose double-click had no visible control is rendered and the user activates the new control, then presses the row's key
- **THEN** each runs the same action as the double-click

#### Scenario: Split pane reset by key [unit]
- **WHEN** the split-pane divider has focus and the user presses its reset key
- **THEN** the split returns to its default size, as on double-click

#### Scenario: Changed tab in real DevTools [e2e]
- **WHEN** the user activates a new visible control in a tab the inventory changed, on the Aurelia 2 fixture
- **THEN** the same result appears as after a double-click on the row

#### Scenario: One line [unit]
- **WHEN** the keyboard shortcuts are shown
- **THEN** exactly one line for "Any list row" names Alt+Enter

### Requirement: One Find shortcut
Ctrl+F (Cmd+F on macOS) and `/` SHALL focus the active tab's Find or Filter field where it has one (Components, Timeline, Services, Router, Messaging, Profiler, Resources, Store, i18n, the inspector's property filter), or "Find in graph" while the graph is open, through one `isFindShortcut` check in `src/shared/shortcuts.ts`. `/` SHALL do nothing special in a text field, select or editable element, or while Ctrl, Cmd or Alt is held. The keyboard shortcut list SHALL read "Ctrl+F / Cmd+F or /".

#### Scenario: Find keys [unit]
- **WHEN** `isFindShortcut` is asked for Ctrl+F, Cmd+F, `/` on a tree row, Shift+7 giving `/`, `/` inside an input, and Ctrl+`/`
- **THEN** it answers true, true, true, true, false, false

#### Scenario: Slash in Components [unit]
- **WHEN** a Components tree row is focused and the user presses `/`
- **THEN** the panel search is focused and the key's default is prevented

#### Scenario: Slash in the Timeline [unit]
- **WHEN** the Timeline list is focused and the user presses `/`
- **THEN** the Timeline filter is focused

#### Scenario: Slash on a tree row [e2e]
- **WHEN** on the v2 fixture a Components row is focused and the user presses `/`
- **THEN** the search field has the focus and holds no `/`

#### Scenario: Slash on the Timeline list [e2e]
- **WHEN** on the v2 fixture the Timeline list is focused and the user presses `/`
- **THEN** the Timeline filter has the focus

#### Scenario: Aurelia 1 slash [e2e]
- **WHEN** on the v1 fixture a Components row is focused and the user presses `/`
- **THEN** the search field has the focus

#### Scenario: Store and i18n [unit]
- **WHEN** the Store log or the i18n key list is focused and the user presses Ctrl+F
- **THEN** "Filter actions" or "Filter keys" has the focus and its text is selected

### Requirement: Each tab is mounted once
The Aurelia panel SHALL hold at most one mounted instance of each tab at any time, also when the detection state changes while the inspected page reloads. A tab instance that has been detached SHALL start no timer and SHALL change no panel state afterwards, even when an asynchronous call it started before detaching resolves later.

#### Scenario: Detection flips during a reload [unit]
- **GIVEN** the panel is mounted with a detected app and the Profiler tab is active
- **WHEN** the page reloads and the detection state goes to not detected and back to detected before the earlier tab activation has settled
- **THEN** the panel has exactly one element with id `panel-profiler`, and one with each other tab id

#### Scenario: Call resolves after detaching [unit]
- **GIVEN** the Profiler tab pressed "Reload and record" and the reload call has not resolved
- **WHEN** the tab is detached and the reload call then resolves
- **THEN** the detached instance starts no status poll and does not mark the panel as recording

#### Scenario: Reload and profile after the click loops [e2e]
- **WHEN** the measurement repeat runs the recording-cost click loops and then "Reload and record" on either fixture
- **THEN** after every step exactly one `#panel-profiler` exists, and its record button reads "Stop" while the page records

### Requirement: Command palette
Ctrl+K (Cmd+K on macOS) in the Aurelia panel SHALL open a dialog "Run a command" with a text field and these entries: "Go to <tab>" for each usable tab, the panel actions labelled by their state (picker, Highlight on hover, Track updates, Settings, keyboard shortcuts, and Show reactivity graph while a component is selected), "Record a profile", "Record the Timeline", and one per loaded component row. The key SHALL not be handled while Settings is open.

#### Scenario: Go to a tab [unit]
- **WHEN** the palette is open and the user types "mem" and presses Enter
- **THEN** the Memory tab is active and the palette is closed

#### Scenario: Show reactivity graph [unit]
- **WHEN** a component is selected and the user runs "Show reactivity graph"
- **THEN** the graph of the whole component opens; without a selected component the entry is not listed

### Requirement: Entries that need a typed word
The command palette SHALL list services, and the link attributes of the router, only once something is typed. Services SHALL come last, the app's own before Aurelia's, each with its container, and follow the app switcher. A service entry SHALL select the service in Services. The panel SHALL read them once per opening.

#### Scenario: Empty field [unit]
- **WHEN** the palette opens
- **THEN** no service and no link attribute is listed

#### Scenario: A service [unit]
- **WHEN** the user types "auth" and runs the entry `AuthService`
- **THEN** Services shows `AuthService` selected

### Requirement: Recordings in the palette
"Record a profile" and "Record the Timeline" SHALL show their tab and press its Record button, and read "Stop recording the profile" and "Stop recording the Timeline" while it records. They SHALL be left out while that button is: without an app, and for the Timeline while a file is loaded. The palette SHALL offer no other action of a tab.

#### Scenario: While recording [unit]
- **WHEN** the Profiler records and the palette opens
- **THEN** its entry reads "Stop recording the profile", and running it stops

#### Scenario: Loaded Timeline [unit]
- **WHEN** the Timeline shows a loaded file
- **THEN** the palette has no entry for the Timeline's recording

#### Scenario: Record in Chrome [e2e]
- **WHEN** the user presses Ctrl+K, types "record a profile" and presses Enter, on both fixtures
- **THEN** the Profiler tab is shown and records

### Requirement: Command palette filter and run
Typed words SHALL filter the entries in any order, case-insensitive; at most 50 rows SHALL show, followed by "<n> more, type to narrow" when more match. Enter or a click SHALL run the active entry through the same method as its button or shortcut and close the dialog; Escape SHALL close it. Each opening SHALL start with an empty field. Closing SHALL return focus to where it was, unless the entry moves it (a Go to entry focuses its tab, a component entry its tree row).

#### Scenario: Words in any order [unit]
- **WHEN** the entries hold a component "user-card" and the user types "card user"
- **THEN** the list shows "user-card"

#### Scenario: Long list capped [unit]
- **WHEN** 120 components match the query
- **THEN** 50 rows show and the line reads "70 more, type to narrow"

#### Scenario: Select a component in Chrome [e2e]
- **WHEN** the Timeline tab is active in real DevTools on the Aurelia 2 and the Aurelia 1 fixture and the user presses Ctrl+K, types "counter" and presses Enter
- **THEN** the Components tab is active with `counter` selected in the tree and the inspector, and DevTools still shows the Aurelia panel

#### Scenario: Escape returns focus [unit]
- **WHEN** the Components search field has the focus, the user opens the palette and presses Escape
- **THEN** the palette is closed and the Components search field has the focus again

#### Scenario: Second opening [unit]
- **WHEN** the user opens the palette, types "mem", presses Escape and opens it again
- **THEN** the field is empty, and Escape, Enter and a press outside each close it

### Requirement: Command palette is accessible
The palette SHALL be a `role="dialog"` with `aria-modal="true"` and the label "Run a command"; its text field SHALL be a `role="combobox"` that controls a `role="listbox"` and names the active `role="option"` through `aria-activedescendant`; ArrowDown and ArrowUp SHALL move the active row and wrap at the ends.

#### Scenario: Arrow keys move the active row [unit]
- **WHEN** the palette shows three rows and the user presses ArrowUp on the first
- **THEN** the third row has `aria-selected="true"` and the field's `aria-activedescendant` is its id

### Requirement: Command palette shortcut listed
The keyboard shortcut list and the Antora shortcuts page SHALL list "Ctrl+K / Cmd+K", where "Panel", action "Run a command: go to a tab, run a panel action, record, or select a component or service".

#### Scenario: Listed in Settings [unit]
- **WHEN** the shortcut list renders
- **THEN** it has the row "Ctrl+K / Cmd+K" for "Panel" after the Alt+[ / Alt+] row

### Requirement: Status bar
The panel SHALL have one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: its totals, separated by a 1 px divider, muted, cut with the full text in the title. It SHALL NOT be an `aria-live` region and SHALL NOT be rendered while Settings is open or without a tab bar; without a total, a Refresh and an editor message there SHALL be no bar. A tab SHALL NOT count what its list just shows.

#### Scenario: Totals of the active tab [unit]
- **WHEN** the Timeline tab is active with 12 events kept and no filter
- **THEN** the status bar reads "12 events" and switching to Components shows that tab's component count instead

#### Scenario: Plugins bar [unit]
- **WHEN** the Plugins tab is active with 3 panels
- **THEN** the status bar holds "Refresh plugin data" and no count

#### Scenario: No bar without stats [unit]
- **WHEN** Settings is open
- **THEN** no element named "Status" is rendered

#### Scenario: Not a live region [unit]
- **WHEN** the status bar is rendered
- **THEN** neither it nor any ancestor below the panel root has `aria-live`

#### Scenario: Nothing to say [unit]
- **WHEN** the Profiler is active
- **THEN** no element named "Status" is rendered

### Requirement: Refresh in the status bar
The status bar SHALL end with the active tab's Refresh (the shared `refresh-button`) when the tab reads data from the page, and that tab's toolbar SHALL hold none. Timeline, Profiler and Memory SHALL have no Refresh.

#### Scenario: Refresh of the active tab [unit]
- **WHEN** the Services tab is active, then the Store tab
- **THEN** the status bar's last button is "Refresh services", then "Refresh store state", and neither tab's toolbar holds a Refresh button

#### Scenario: No Refresh on recorders [unit]
- **WHEN** the Timeline, Profiler or Memory tab is active
- **THEN** the status bar holds no Refresh button

### Requirement: Match counts in the search row
While a search or filter has text, its search row SHALL show "N matches", or "k of N" once the user has stepped in a step-through search (Components, Router routes), followed by the previous and next buttons where the search steps. The status bar SHALL NOT repeat the count. The input's `aria-describedby` SHALL name the count's element, and the panel SHALL announce "N matches" (throttled) once the filter settles and "Match k of N: <name>" on each step.

#### Scenario: Before and after a step [unit]
- **WHEN** the Components search matches 2 rows, then the user presses Enter
- **THEN** the count in the search row reads "2 matches", then "1 of 2", the status bar holds no match count,, and "Match 1 of 2: <name>" is announced

#### Scenario: Described by the count [unit]
- **WHEN** the Services filter has text
- **THEN** the filter input's `aria-describedby` is the id of the count in its search row and that element's text is the match count

### Requirement: Status bar at narrow width
Below a 360 px panel width (container query) the status bar SHALL show only its first item and the active tab's Refresh; the hidden items' text SHALL be in the bar's title. The panel SHALL have no horizontal scroll.

#### Scenario: Narrow dock [e2e]
- **WHEN** the panel is 340 px wide with a Components search that matches
- **THEN** the count stands in the search row, only the first total and "Refresh components" are visible in the status bar and `scrollWidth <= clientWidth`

### Requirement: Aurelia logo is the Overview tab
The Overview tab SHALL show the 16 px Aurelia logo (`alt=""`) instead of a visible label, with "Overview" as screen-reader-only text inside the tab and in its title; its accessible name SHALL be "Overview" and the "More tabs" menu SHALL show the word. A separate decorative logo SHALL show left of the bar only while no Overview tab is in it (not detected, Settings open, a file-only profile).

#### Scenario: Logo tab [unit]
- **WHEN** the panel is detected
- **THEN** `#tab-overview` contains an `img` with `alt=""`, its `textContent` contains "Overview", the tab's name is "Overview" and there is no separate `.panel-logo`

#### Scenario: Not detected [unit]
- **WHEN** the panel has no tab bar
- **THEN** the decorative `.panel-logo` is shown

### Requirement: One chip style
Every on/off filter in a tab toolbar SHALL be a `layer-chip` button with `aria-pressed`, in the colours of a pressed button while on, also under the mouse, and outlined while off, with the hover colour of a button and no check glyph. A count on it SHALL read "(<n>)"; at 0 the chip SHALL be dimmed without a number and stay operable. A toolbar with fewer than 2 chips SHALL NOT be rendered; a single filter SHALL be one chip without a toolbar.

#### Scenario: No check glyph [unit]
- **WHEN** any tab renders a pressed chip
- **THEN** the chip's text has no "✓" and no `.chip-check` element exists in the panel

#### Scenario: Zero count [unit]
- **WHEN** the Timeline Warnings chip counts 0 rows
- **THEN** it has the class `chip-empty` and can still be pressed

### Requirement: Counts have a title or a word
A count behind a title SHALL read "(<n>)" and SHALL be left out at zero; the word "none" of a closed section without rows stays. A count without a title SHALL have its word in the right number: "1 item", "1 subscriber", "1 app in iframes", "6 actions before reload". A number of stores SHALL be labelled "Stores". A number in a table column and "0 of 12" in a search row stay as they are.

#### Scenario: One row in a repeat [unit]
- **WHEN** a `repeat` renders one row
- **THEN** its text reads "1 item"

#### Scenario: Zero [unit]
- **WHEN** Memory has no subscriptions, or a component has no lifecycle hooks
- **THEN** the titles read "Subscriptions" and "Lifecycle hooks" without a number

#### Scenario: Received by [unit]
- **WHEN** a message had two subscribers
- **THEN** the header reads "Received by (2)", and "Received by" without a number for a message nobody received

#### Scenario: Colours and counts in Chrome [e2e]
- **WHEN** a chip is switched on in the Timeline and in Services on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** its background is that of a pressed button, also under the mouse, and a chip that is off gets the hover colour

### Requirement: One filter field
Every tab list filter SHALL be a search row (`ui-theme` "One search row above every tree and list") with the `.*` regex toggle (see `ui-theme` "Filter regular expression toggle"), a 150 ms debounce, the match announcement of "Match counts in the search row", Ctrl/Cmd+F to focus it and select its text, and the keys of `ui-theme` "One keyboard for every search row".

#### Scenario: Esc twice [unit]
- **WHEN** the Resources filter holds "user" and the user presses Esc twice
- **THEN** the first Esc empties it and the second moves focus to the resource list's tab stop

### Requirement: Empty states with a way out
An empty list or tab SHALL say why it is empty and, when a control of the extension can change that, offer it as a button next to the text (for example "Clear filter", "Show framework services", "Show framework resources", "Refresh").

#### Scenario: Hidden by a toggle [unit]
- **WHEN** a filter matches only rows hidden by a Framework chip that is off
- **THEN** the empty text names that and a button turns the chip on

### Requirement: Detail facts
Fixed metadata in a detail pane SHALL be a plain `dl` (`.facts`): values as text without JSON quotes, and no row for an optional field of the extension's own that is missing, empty or 0 (values from the app, such as route params and data or an event's Subscribers 0, SHALL be kept as they are); a facts section without rows SHALL NOT be rendered. Live values (state, payloads, properties) SHALL stay `property-list`.

#### Scenario: No quoted facts [unit]
- **WHEN** a Services registration with no alias and no count is selected
- **THEN** the Registration facts have no `"` around values and no Alias or Count row

### Requirement: Detail toolbar model
A detail pane SHALL have one toolbar row, its head, in the order: name and summary, in-panel actions, open-actions (Sources, Editor) at the right end, then a "More actions" menu (`more-menu`) for rare actions when it has any. Blocks below SHALL be collapsible `.section`s like the Inspector's.

#### Scenario: Timeline detail [unit]
- **WHEN** a click row is selected in the Timeline
- **THEN** its detail has one action row with "Select in Components" and a "More actions" button whose menu holds "Exclude this event", and no Component section

### Requirement: One detail head
Every detail pane of a tab SHALL start with the shared head: a bar of 26 px in the toolbar colour, the name in bold 8 px from the edge with an optional muted text behind it, and the actions at the right end. A name that does not fit SHALL be cut, with its full text as title. Actions that do not fit beside the name SHALL take a line of their own, from the left, or at the right end if they hold a menu. The inspector's header SHALL have the same height, edge and colour.

#### Scenario: Same head [unit]
- **WHEN** the templates of all tabs with a detail pane are read
- **THEN** each uses the shared head and none has a bar of its own

#### Scenario: Same measures [e2e]
- **WHEN** a row is selected in each tab
- **THEN** its bar is 26 px high and its name starts at 8 px, on the Aurelia 2 and the Aurelia 1 fixture

#### Scenario: Menu beside a long title [e2e]
- **WHEN** a Timeline event has a title so long that the actions wrap, and "More actions" is opened
- **THEN** the whole menu lies inside the detail pane

### Requirement: One list look
Every list and table of the panel, the tables of plugins in the inspector included, SHALL have rows of 20 px, a header in the toolbar colour and the normal font, the same line, hover and selection colours, the default cursor and the focus ring of the panel. A table row SHALL be higher only while a text in it wraps. Numbers and their headers SHALL be right-aligned.

#### Scenario: Tables [e2e]
- **WHEN** i18n, Validation and Memory show rows
- **THEN** each row is 20 px high and the header has the colour of the Timeline's header

#### Scenario: Numbers [unit]
- **WHEN** Resources, Store and Validation show a number column
- **THEN** cells and header have the class for numbers

#### Scenario: Shared class [unit]
- **WHEN** the templates of the tabs are read
- **THEN** every table, every row of a list box and every header with a Columns button has the shared class

### Requirement: One text line
Text in the code font and in the normal font SHALL stand on one line in the rows of lists, tables, trees and values.

#### Scenario: Both fonts in a row [e2e]
- **WHEN** a row of the Timeline, Services or a table mixes both fonts, or a value row shows its colon
- **THEN** the baselines of its texts are at most half a pixel apart

### Requirement: Trees beside lists
Trees and the rows of the Waterfall SHALL have the row height, colours, cursor and focus ring of the lists, without a line between the rows.

#### Scenario: Focus in the Profiler [unit]
- **WHEN** the styles of the tabs are read
- **THEN** no row has a focus ring in another colour than the shared one

### Requirement: Second line of a detail head
A head with a second text line (Timeline, Problems, Profiler) SHALL put it below the bar on the same edge, and its name SHALL wrap instead of being cut.

#### Scenario: Long problem [unit]
- **WHEN** a head has a second text line
- **THEN** the line stands below the bar and the name wraps

### Requirement: Cause inside its section
"Caused by" SHALL stand inside the section it belongs to: Details in the Timeline, "Published from" in Messaging, "Dispatched from" in the Store. While that section has only the button that turns recording on, the line SHALL show below it.

#### Scenario: Cause of a message [unit]
- **WHEN** a message with a cause and without a stack is selected
- **THEN** "Caused by" stands in the section "Published from"

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load… and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record, also in i18n), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and record and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

### Requirement: Wording rules
Panel text SHALL capitalise DevTools panel names ("Open in Sources"), write counts as words ("15 updates", not "×15"), call Aurelia's own things "Aurelia" (not "fw"), write "attribute" out (not "attr" or "el"), show a missing value as a blank cell in text tables and "–" in number tables, and start palette toggles with a verb ("Turn on Track updates"). Quotes of the old strings in other requirements SHALL be read with these rules.

#### Scenario: Sources action [unit]
- **WHEN** a `nav-action` of kind sources renders for `UserCard`
- **THEN** its name is "Open UserCard in Sources"

#### Scenario: Palette toggle [unit]
- **WHEN** the palette opens while Track updates is off
- **THEN** it lists "Turn on Track updates"

### Requirement: Shortcuts in the palette
A palette entry whose action has a shortcut in `src/shared/shortcuts.ts` SHALL show it in the entry's detail slot as `<kbd>` (the picker Alt+P, Highlight on hover Alt+H, Track updates Alt+U, Show keyboard shortcuts ?); toggle entries SHALL use the setting's own label after the verb ("Turn off Highlight on hover").

#### Scenario: Track updates [unit]
- **WHEN** the palette lists the Track updates toggle
- **THEN** the entry reads "Turn on Track updates" and its detail slot shows "Alt+U"

### Requirement: App switcher
When the selected frame runs two or more Aurelia apps, the toolbar SHALL show an app switcher, reading "All apps ▾" while no app is picked and "<root name> ▾ 1 of 2" once one is. It SHALL open a menu with "All apps" and one item per app, each with its root name and one fact line, read when the menu opens. With one app there SHALL be none.

#### Scenario: One app [unit]
- **WHEN** `getApps()` answers one app
- **THEN** no switcher is rendered

#### Scenario: Two apps [unit]
- **WHEN** `getApps()` answers two apps whose roots are `app` and `second-app`
- **THEN** the switcher reads "All apps ▾", and its menu lists "All apps" checked, then `app` and `second-app`, each with a fact line, and the line "Scopes Components, Services and Messaging."

#### Scenario: Switcher in Chrome [e2e]
- **WHEN** the panel opens on the v2 and v1 fixtures with `?twoApps`, and again without it
- **THEN** the switcher is shown with `?twoApps` and absent without it

### Requirement: Narrow app switcher
Below 900 px of panel width the app switcher SHALL be one icon button among the panel actions, with the same accessible name and menu, so the tab bar loses at most that button's width and only on pages with two or more apps.

#### Scenario: Narrow switcher [unit]
- **WHEN** the panel is 554 px wide on a two-app page
- **THEN** the text switcher is hidden and an icon button labelled "App: All apps" opens the same menu

#### Scenario: Tab bar room [e2e]
- **WHEN** the panel is 420, 554 and 760 px wide on the v2 fixture with and without `?twoApps`
- **THEN** with `?twoApps` the bar shows the same tabs as without it, or at most one tab fewer

### Requirement: Callback form of the DevTools APIs
The DevTools page, the panel host and the resource reader SHALL call `chrome.devtools.inspectedWindow.eval`, `getResources` and `Resource.getContent` in their callback form. In Chromium 151 the Promise form of `eval` resolves the bare value and drops the code of a DevTools error (`E_NOTFOUND`). A page exception or a missing frame SHALL reach the caller with its `exceptionInfo`.

#### Scenario: Missing frame [unit]
- **WHEN** an eval in a frame answers its callback with `undefined` and `{ isError: true, code: 'E_NOTFOUND' }`
- **THEN** the frame is marked gone

#### Scenario: Panel works on Chrome 151 [e2e]
- **WHEN** the full e2e suite runs on Chromium 151
- **THEN** it passes as before the change

### Requirement: Empty sections close with none
A collapsible detail section with nothing to show SHALL render only its closed header with "none" (or "off" for a switched-off recorder) in the count slot and no body, as the inspector's Dependency injection section does; a reason, when one is needed, SHALL be in the header's title. A section with items SHALL show their count in the slot. The inspector's Updates section keeps its body, which offers Turn on or says how updates arrive. Services > Used by is one line instead.

#### Scenario: Service nobody injects [unit]
- **WHEN** a registration no component injects is selected in Services
- **THEN** one line replaces the section, as "Used by" says

#### Scenario: Idle page [unit]
- **WHEN** the Overview has no error and nothing records
- **THEN** no "This page" section and no "No router, no store" text is rendered

#### Scenario: Payload with only its type [unit]
- **WHEN** a Store action whose payload is `{ type: 'increment' }` and whose row label is "increment" is selected
- **THEN** no Payload section is shown

### Requirement: Row counts in words
Panel rows SHALL write counts as words ("2 updates", "user-card (3 instances)", "2 times") and SHALL NOT use "×N", "N×" or "(N)"; a count of one instance SHALL show the name only. Group headings MAY keep "(N)". Outline labels drawn on the page and sizes ("240 × 96") are not rows. A section's count SHALL equal the rows it shows.

#### Scenario: Memory summary [unit]
- **WHEN** the first Memory snapshot has three `user-card` and one `app`
- **THEN** the summary reads "user-card (3 instances)" and "app" without a count, and contains no "×"

#### Scenario: Repeat context count [unit]
- **WHEN** a repeated item's context has eight entries of which three are shown as rows
- **THEN** the Repeat context count reads 3

### Requirement: Empty list parts are hidden
A list part with no rows, such as the inspector's "Goes to" and the Overview "This page", SHALL be hidden, and the Overview SHALL NOT say "No router, no store".

#### Scenario: Nothing goes on [unit]
- **WHEN** the selected property's reactivity chain has no outgoing hop
- **THEN** no "Goes to" term is rendered

### Requirement: One fact per status item
Each tab's status bar item SHALL hold one fact, and a secondary item that would read 0 SHALL be hidden. Components SHALL count custom attributes apart from components and without template controllers; Store SHALL count this page's actions apart from those kept from before a reload.

#### Scenario: Other tabs [unit]
- **WHEN** Messaging Subscribers lists channels and message types, Resources hides framework rows, and the Router shows History
- **THEN** Messaging has one item per group, Resources adds nothing for them, and the Router sub-tab reads "History" without a count

#### Scenario: Components counts [unit]
- **WHEN** the scope holds 20 custom elements, 2 custom attributes and 5 template controllers
- **THEN** the status items are "20 components" and "2 attributes"

#### Scenario: Store after a reload [unit]
- **WHEN** Preserve log keeps 4 actions from before a reload and 1 action follows it
- **THEN** the status items are "1 action" and "4 actions before reload"

### Requirement: Actions shown in pairs and on hover
Open actions on rows follow "Row actions show on hover or focus". Where a panel row or detail opens a class in Sources it SHALL also offer Editor; without a class both SHALL be disabled with the reason in their title. Jumps to a component SHALL read "Select in Components", stand first and have the title "Select <name> in Components (Alt+C)". Save SHALL be hidden while there is nothing to save.

#### Scenario: Timeline without rows [unit]
- **WHEN** the Timeline has no rows and no file is loaded
- **THEN** the menu "More actions" has Load… and no Save

#### Scenario: Validation jump label [unit]
- **WHEN** a validation result owned by `counter` is selected
- **THEN** its button reads "Select in Components" and its title contains "counter"

### Requirement: Row actions show on hover or focus
Sources, Editor and Elements on the rows of every list, table and section SHALL be icons at the right end, visible only while the row is hovered or holds focus. They SHALL stay in the tab order while hidden. The text of the row SHALL NOT move when they appear. Toolbars, detail heads and notices keep the words.

#### Scenario: Same word for Elements [unit]
- **WHEN** a field row of Validation is hovered
- **THEN** its action is named "Elements" like in every other list

#### Scenario: Every row [unit]
- **WHEN** the templates are read
- **THEN** each Sources, Editor and Elements action on a row is an icon, and each icon stands on a row that shows it on hover and focus

### Requirement: List and detail keyboard
In a tab with a list and a detail, Enter on a list row SHALL move focus into the detail and Esc in the detail SHALL move focus back to the selected row, in Components as everywhere. Enter SHALL focus the detail pane itself, never a button in it. Selectable lists SHALL use `role="listbox"` with `role="option"` rows and `aria-selected`; a clickable row that expands SHALL be a `<button aria-expanded>`. This applies to every tab with a list and to the inspector's binding and controller rows.

#### Scenario: Resources detail by keyboard [unit]
- **WHEN** a Resources row has focus and the user presses Enter, then Esc
- **THEN** focus moves into the detail, then back to the same row

#### Scenario: History options [unit]
- **WHEN** the Router History shows three navigations and the second is selected
- **THEN** the list has `role="listbox"` and three `option` rows, only the second with `aria-selected="true"`

#### Scenario: Components [unit]
- **WHEN** a tree row of Components has the focus and the user presses Enter, then Esc
- **THEN** the inspector pane has the focus, then the same tree row

#### Scenario: Esc in an editor or menu [unit]
- **WHEN** a value editor or a menu is open in the inspector of Components and the user presses Esc twice
- **THEN** the first Esc closes it and stays in the inspector, the second goes to the tree row

#### Scenario: Selected row not listed [unit]
- **WHEN** the search of Components hides the selected row and the user presses Esc in the inspector
- **THEN** the tree row with the tab stop has the focus

#### Scenario: Second Enter [unit]
- **WHEN** the user presses Enter twice on a row in Timeline or Services
- **THEN** the tab, the selection and all sections stay as they were

### Requirement: Single choices and detail headers
Pressed chips (`aria-pressed`) SHALL be used only for choices that can be combined; a single choice SHALL be a segmented group like Waterfall/Ranked, and an on/off option in a toolbar SHALL be one toggle button. A detail SHALL start with the shared head ("One detail head"), then, where it has one, a muted "time · type" line, with no generic heading such as "Selected row".

#### Scenario: Profiler detail [unit]
- **WHEN** a Profiler row is selected
- **THEN** the detail's first heading is the row's name, no element reads "Selected row", and the region's accessible name is "Selected row"

#### Scenario: By component or by instance [unit]
- **WHEN** Ranked is shown
- **THEN** "By component" and "By instance" are a segmented group in the toolbar, one of them pressed, and no checkbox for it exists

### Requirement: Framework words
Shown words SHALL name things as the framework does: "template controller", "Registration" for the Services registration kind, "in inject", "DOM event" for handled DOM events, "Details" for the Timeline detail, "Name" for its title column, "attach" and "detach" for Aurelia 1 spans, and "property", "attribute" and "text" for binding kinds and "property" and "method" for Evaluate completions. Stored data, ids and file formats SHALL keep their names, so saved files and column settings still load.

#### Scenario: Template controller [unit]
- **WHEN** the selected node is an `if` template controller
- **THEN** the inspector's kind label reads "template controller"

#### Scenario: Services column [unit]
- **WHEN** the Services registration list is shown
- **THEN** the header reads "Service", "Registration", "Created" and no element reads "Lifetime"

#### Scenario: Timeline words [unit]
- **WHEN** a click row is selected on the Timeline
- **THEN** its type reads "DOM event", the layer chip reads "DOM events" and the detail region is named "Details"

#### Scenario: Aurelia 1 attach [unit]
- **WHEN** an Aurelia 1 profile has an `activate` span for `user-card`
- **THEN** its row reads "user-card attach"

### Requirement: Palette action words
The command palette SHALL label the Settings action "Open Settings" and the shortcuts action "Show keyboard shortcuts".

#### Scenario: Labels [unit]
- **WHEN** the palette opens
- **THEN** it lists "Open Settings" and "Show keyboard shortcuts"

### Requirement: Duplicate component rows say where
A palette component row whose name appears more than once SHALL show in its detail the parent row's name and its place among the rows of that name, "in <parent> · <i> of <n>", after the frame name when it has one. A name that appears once SHALL keep its detail as before.

#### Scenario: Two user-cards [unit]
- **WHEN** the tree has two `user-card` rows under `repeat`
- **THEN** their palette rows show "in repeat · 1 of 2" and "in repeat · 2 of 2"

### Requirement: Hook calls wait for a pending install
A panel, Elements pane or Sources pane call to the hook, made while hook.js is still installing in the page, SHALL wait for the install (at most 3 s) and then run, instead of answering "The page did not answer. Reload the page.". On a page without the hook global, the call SHALL answer at once, as before.

#### Scenario: Record while installing [unit]
- **GIVEN** the page has the prehook global but not yet `configureTimeline`
- **WHEN** the panel calls `configureTimeline` and the method appears 300 ms later
- **THEN** the call runs and returns its result

#### Scenario: No global [unit]
- **WHEN** the page has no hook global
- **THEN** the call answers "The page did not answer. Reload the page." without waiting

### Requirement: Shortcuts act before the DevTools forwarder
The Timeline, Profiler, Memory, Router and Messaging tabs, the inspector and the property list SHALL listen for their keyboard shortcuts on `window` in the capture phase and SHALL stop the propagation of a key they act on, so the DevTools keyboard forwarder on `document` never forwards it to DevTools. A key they do not act on SHALL pass on unchanged.

#### Scenario: Handled shortcut stays in the panel [unit]
- **GIVEN** a `document` keydown listener standing in for the DevTools forwarder
- **WHEN** Ctrl+E is pressed with the Profiler tab shown
- **THEN** the Profiler starts recording and the `document` listener sees no event

#### Scenario: Unhandled key reaches DevTools [unit]
- **GIVEN** the same `document` listener
- **WHEN** Ctrl+G is pressed with the Timeline tab shown
- **THEN** the `document` listener sees the event

#### Scenario: Find in real DevTools [e2e]
- **WHEN** the user presses Ctrl+F on the Timeline tab in real DevTools, also with `SLOW=4`
- **THEN** the Timeline filter field has focus and the DevTools Find bar stays closed

### Requirement: Find on a tab root stays in the panel
The Components, Services and Resources tabs SHALL stop the propagation of Ctrl/Cmd+F on their tab root element when they focus their find field, so the DevTools keyboard forwarder on `document` never forwards it to DevTools. A key they do not act on SHALL pass on unchanged.

#### Scenario: Find stays in the tab [unit]
- **GIVEN** a `document` keydown listener standing in for the DevTools forwarder
- **WHEN** Ctrl+F is pressed with focus inside the Services tab
- **THEN** Filter services has focus and the `document` listener sees no event

#### Scenario: Other keys reach DevTools [unit]
- **GIVEN** the same `document` listener
- **WHEN** Ctrl+G is pressed with focus inside the Resources tab
- **THEN** the `document` listener sees the event

#### Scenario: Find in real DevTools [e2e]
- **WHEN** the user presses Ctrl+F with focus inside the Components tab in real DevTools, also with `HEADED=1` and `SLOW=4`
- **THEN** Find component has focus and the DevTools Find bar stays closed

### Requirement: One order for Sources and Editor
Wherever a row, detail or menu offers both, Sources SHALL come directly before Editor, inside `open-actions` (`header-actions` in the inspector header) after the actions that stay in the panel, but on a Computed row before Copy and "More actions". A row, detail or menu that offers one SHALL offer the other, except a stack frame, whose own link is the Sources action, and a framework frame of the creation flame. A unit test SHALL read every template for it.

#### Scenario: Every template [unit]
- **WHEN** the templates are read
- **THEN** each Editor action follows the Sources action of the same subject

### Requirement: One notation
Every tab, the inspector and the texts agents get from the same modules SHALL write durations as "300 ms", "2.8 ms" and "<0.1 ms", numbers from 1,000 on as "2,025", percent as "12 %", sizes in MB of 1,000,000 bytes, the root container as "Root container", a component by its name without brackets and a slot with content as "filled". The functions SHALL stand once, in `src/shared`.

#### Scenario: Same number in two tabs [unit]
- **WHEN** Memory and the Profiler show 2025
- **THEN** both read "2,025"

#### Scenario: Same duration in two tabs [unit]
- **WHEN** the Timeline and the Profiler show 300.4 ms and 0.04 ms
- **THEN** both read "300 ms" and "<0.1 ms"

#### Scenario: Search for a large number [unit]
- **WHEN** a Timeline row ends with "(2,025 times)" and the filter is "2025"
- **THEN** the row is shown

### Requirement: What One notation leaves alone
Values of the app, tags of elements such as "<div>", the labels drawn on the page and the texts in Chrome's Performance panel SHALL keep their own form.

#### Scenario: Value of a property [unit]
- **WHEN** the inspector shows a property with the value 2025
- **THEN** it reads "2025"

### Requirement: Same buttons on every value row
Every row that shows a value in the shared property list or in a plugin section SHALL offer Copy, and the payload rows of Messaging, Timeline and Store SHALL also offer "More actions" with "Log to console". Controller and Scope rows SHALL have neither; a DOM element there keeps "Reveal in Elements".

#### Scenario: Plugin row [unit]
- **WHEN** a plugin section has a row with a value
- **THEN** the row has Copy on hover and focus

#### Scenario: Payload row [unit]
- **WHEN** the payload of a message is an object with `id`
- **THEN** the row `id` has Copy and "More actions" with "Log to console"

### Requirement: What a payload row logs
"Log to console" on a payload row SHALL log the live value while the page still holds the message's payload, else the copy the row shows: for a Timeline event, a store action, a message whose payload the page has freed, and a message or a store state from before a reload.

#### Scenario: Payload the page no longer has [unit]
- **WHEN** the user logs a payload row of a Timeline event, of a store action, of a message whose payload the page has freed or of a message from before a reload
- **THEN** the page console gets the shown copy of the value, labelled `<name> payload.<key>`

### Requirement: Arrows select in every list
In every list ArrowUp, ArrowDown, Home, End, PageUp and PageDown SHALL select the row they reach, through one shared handler; in a tree they SHALL move the focus only and Enter SHALL select. While a key is held down, what a selection loads SHALL be read once, for the row it stops on. No key of a list SHALL change the page, except Alt+Enter in the Store log (`store-tab` "Jump to state").

#### Scenario: Arrows select [unit]
- **WHEN** a row of Router History has focus and the user presses ArrowDown
- **THEN** the next row is selected and its detail is shown

#### Scenario: Every list [unit]
- **WHEN** a row has focus in Messaging, Store, Router, i18n, Validation, Plugins or the Profiler and the user presses Enter, then Esc
- **THEN** the focus is in the detail, then back on the row

### Requirement: Every menu opens with the arrow key
ArrowDown on a "More actions" button SHALL open its menu with the focus on the first entry, in rows, headers and toolbars.

#### Scenario: Component header [unit]
- **WHEN** "More actions" of the inspector header has focus and the user presses ArrowDown
- **THEN** the menu is open and its first entry has the focus

### Requirement: A key presses the visible button
Alt+O (Sources), Alt+Shift+O (Editor), Alt+C (Select in Components) and Alt+E (Elements) SHALL press the visible button of that name in the details of the shown tab, in every tab that has it, with the focus anywhere in the panel. Ctrl+E (also Pause and Resume), Ctrl+Shift+E and Ctrl+L SHALL press the recording buttons of the shown tab. Without the button nothing SHALL happen; a disabled button SHALL only keep the key from Chrome.

#### Scenario: Profiler [unit]
- **WHEN** a component is selected in the Profiler and the user presses Alt+C
- **THEN** the same happens as after a click on Select in Components

#### Scenario: While typing [unit]
- **WHEN** the cursor is in the Navigate field of the Router and the user presses Alt+C
- **THEN** nothing is selected and the key is not prevented

#### Scenario: No button [unit]
- **WHEN** the details have no Editor button and the user presses Alt+Shift+O
- **THEN** nothing happens

#### Scenario: Disabled button [unit]
- **WHEN** Clear is disabled and the user presses Ctrl+L
- **THEN** nothing is cleared and the key is prevented

#### Scenario: From the tab bar [e2e]
- **WHEN** a click of `counter` is selected in the Timeline, the focus is on the tab bar and the user presses Alt+C, on both fixtures
- **THEN** `counter` is selected in Components

#### Scenario: Pause [unit]
- **WHEN** Messages or Store is shown and the user presses Ctrl+E twice
- **THEN** recording is paused and then resumed

### Requirement: How a button gets its key
A button SHALL name its key in `aria-keyshortcuts` and in its title, unless the title gives the reason why the button is off. Icons on rows SHALL have no key. Alt keys SHALL be matched by their place on the keyboard; Ctrl+Alt (AltGr) SHALL press nothing. While the user types in a text field no Alt key SHALL act or be prevented. With the focus on a value, Alt+L SHALL log that value.

#### Scenario: AltGr [unit]
- **WHEN** a German keyboard sends Ctrl+Alt+E for "€"
- **THEN** no button is pressed and the key is not prevented

### Requirement: Keys in the graph and in More actions
While the reactivity graph is open, only its buttons SHALL have keys. In the inspector Alt+L (Log to console) and Alt+S (Show in Services) SHALL work while their menu "More actions" is closed, and Alt+E, Alt+O and Alt+Shift+O also in a pane so narrow that their buttons stand in that menu. In Services and Messaging Alt+L SHALL log what is selected while its menu is closed.

#### Scenario: Reactivity graph [unit]
- **WHEN** the graph is open with the details of a getter and the user presses Alt+O
- **THEN** the getter opens in Sources, not the component's class

### Requirement: Copy tells the result
Every Copy, by button, menu or key, SHALL announce what was copied. When the clipboard refuses, it SHALL say "Could not copy <what>: <reason>": as an alert at the value row or under the inspector's header, else in the live region.

#### Scenario: Copy a Timeline row [unit]
- **WHEN** a Timeline row is copied with Ctrl+C
- **THEN** the live region says "Copied the row"

#### Scenario: Refused [unit]
- **WHEN** the clipboard refuses a component copied as JSON
- **THEN** the notice under the header starts with "Could not copy the component"

### Requirement: Command palette without a match
When no entry matches, the dialog SHALL say `No commands match "<text>".` with a "Clear search" button that empties the field and focuses it.

#### Scenario: Clear search [unit]
- **WHEN** the user types "zzz" and presses Clear search
- **THEN** the field is empty and focused and all entries are listed

### Requirement: Every recording is visible from outside its tab
While Timeline, Profiler, Memory (creations) or i18n (missing keys) records, its tab SHALL have the recording dot and the Overview SHALL have a line for it that leads to the tab. Both SHALL go when the recording ends, also when an agent or a reload ended it while the tab was hidden, without a new poll of the page. The dot's title SHALL read "<tab> is recording" and its accessible name "recording".

#### Scenario: Creations [unit]
- **WHEN** Record creations runs and the user opens the Overview
- **THEN** Memory has the dot and the Overview has a line for it

#### Scenario: Stopped by an agent [unit]
- **WHEN** an agent stops its profile while Components is shown
- **THEN** the Profiler's dot goes without a visit to the tab

#### Scenario: Stopped at its limit [unit]
- **WHEN** a profile reached its limit while Components is shown and the user opens another tab
- **THEN** the panel reads the status once and the Profiler's dot goes

#### Scenario: Reload while hidden [unit]
- **WHEN** missing keys are recorded, Components is shown and the page reloads
- **THEN** the i18n tab has no dot

#### Scenario: Each of the four [e2e]
- **WHEN** each recording is started and the Overview is opened, on either fixture
- **THEN** its tab has the dot and the Overview has its line, whose link leads to the tab, until it is stopped

### Requirement: A used key does nothing else
A key that a list, graph, menu or field of the panel uses SHALL NOT also scroll a pane or reach DevTools.

#### Scenario: Waterfall and creation graph [unit]
- **WHEN** a row of the Waterfall has the focus and an arrow key, Home, End or Space moves or selects, or a cell of the creation graph has it and an arrow key or Space does
- **THEN** the event is prevented

#### Scenario: More tabs menu [unit]
- **WHEN** the More tabs menu is open and the user presses an arrow key, Home, End or Esc
- **THEN** the event is prevented, and Esc closes the menu and does not leave the panel

#### Scenario: Empty Navigate field [unit]
- **WHEN** the Navigate field of the Router is empty and the user presses Esc
- **THEN** the event is prevented and does not leave the panel

#### Scenario: Scroll position in Chrome [e2e]
- **WHEN** Space and ArrowDown are pressed in a Waterfall that is higher than its pane
- **THEN** only the row changes, or the pane scrolls just enough to show it

### Requirement: Clear says when nothing is there
In every tab with Clear (Ctrl+L), its title SHALL be "Nothing to clear (Ctrl+L)" while there is nothing to clear, from one function in `src/shared/sentences.ts`. When Clear is off for another reason, such as a snapshot being taken, the title SHALL keep saying what Clear does.

#### Scenario: Empty log [unit]
- **WHEN** the Messages log is empty
- **THEN** the title of Clear is "Nothing to clear (Ctrl+L)"

#### Scenario: Snapshot being taken [unit]
- **WHEN** one snapshot is shown and the next is being taken
- **THEN** Clear is disabled and its title is "Clear snapshots and creations (Ctrl+L)"

### Requirement: Names hold the visible words
The accessible name of a button with visible text SHALL contain that text.

#### Scenario: Every button [unit]
- **WHEN** the templates of the panel and the panes are read
- **THEN** no button with text has an `aria-label` without that text

### Requirement: One edge and one field style
The text of every list that fills its pane, and of its header, SHALL start 10px from the pane. All search fields, the one of the command palette included, SHALL show the same focus line. Text fields and choices SHALL have one style, except the fields inside a search row or a value row. In a narrow detail head the state SHALL be cut before the name.

#### Scenario: Left edge [e2e]
- **WHEN** the lists of the tabs are measured on both fixtures
- **THEN** their text starts at the same distance from the pane

#### Scenario: Narrow head [e2e]
- **WHEN** a detail head is 200px wide and has a long state
- **THEN** the name is shown in full while the state is cut

#### Scenario: Fields [e2e]
- **WHEN** a text field and a choice in Settings and the choice of the locale in i18n are shown
- **THEN** their height, border and background are equal

### Requirement: One name for Record
The record button of every tab SHALL have its visible word "Record" as the start of its accessible name, and "Stop" while it records.

#### Scenario: Timeline [unit]
- **WHEN** the Timeline does not record
- **THEN** the accessible name of the button starts with "Record"

### Requirement: Component header like the other heads
The header of the inspector SHALL have the gaps, the right edge and the font of the detail heads.

#### Scenario: Measures [unit]
- **WHEN** the styles of the component header are read
- **THEN** its gaps and its padding are those of a detail head, and its name is in the normal font
