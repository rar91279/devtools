# devtools-panel Specification

## Purpose

Provides the top-level Aurelia DevTools panel: a tabbed surface (Components, Timeline, Router, Services, Store) that hosts every global feature of the extension.

## Requirements

### Requirement: Aurelia panel registration
The extension SHALL register a DevTools panel titled "Aurelia" whose page is `panel.html`, packaged in the build output and listed in `web_accessible_resources`.

#### Scenario: Panel page loads with a debug host
- **WHEN** Playwright opens `chrome-extension://<id>/panel.html` without a DevTools window
- **THEN** the page renders the panel shell element without console errors
- **AND** the panel uses the same debug host as `sidebar.html`, so tests can set detection state through the view-model

#### Scenario: Panel is created from the devtools page
- **WHEN** the devtools page script runs with a mocked `chrome.devtools.panels.create`
- **THEN** it is called once with title "Aurelia" and page `panel.html`

### Requirement: Feature tab list
The panel SHALL render one `role=tablist` containing the tabs Components, Timeline, Profiler, Router, Services, Store and Messaging, in that order, then Plugins only while a plugin panel exists, each a `role=tab` controlling a `role=tabpanel` via `aria-controls`/`aria-labelledby`. The Profiler tab's title SHALL be "Profiler: how long components take to activate, deactivate and update while recording (Alt+[ / Alt+] to switch tabs)".

#### Scenario: Tabs are rendered
- **WHEN** `panel.html` loads with detection state "detected" on a page without plugin panels
- **THEN** `getByRole('tablist')` contains seven tabs with accessible names Components, Timeline, Profiler, Router, Services, Store, Messaging
- **AND** exactly one tab has `aria-selected="true"`, and by default it is Components

#### Scenario: Plugins tab is last when present
- **WHEN** the page has at least one plugin panel
- **THEN** the tab list has eight tabs and the last is Plugins

### Requirement: Tab keyboard navigation
The tab list SHALL use automatic activation with roving tabindex: arrow keys move focus and selection together, Home/End go to the first/last tab, and movement wraps at the ends.

#### Scenario: Right and Left arrows move the selection
- **WHEN** focus is on the Components tab and the user presses ArrowRight
- **THEN** the Timeline tab is focused and has `aria-selected="true"`, Components has `aria-selected="false"`
- **AND** pressing ArrowLeft returns focus and selection to Components

#### Scenario: Wrap and Home/End
- **WHEN** focus is on the Messaging tab and the user presses ArrowRight
- **THEN** Components is focused and selected
- **AND** End selects Messaging and Home selects Components

#### Scenario: Alt+] and Alt+[ cycle tabs by physical key
- **WHEN** focus is anywhere in the panel in real DevTools outside a text field, Store is selected and the user presses Alt+] and then Alt+[
- **THEN** Messaging is selected and then Store again, and DevTools still shows the Aurelia panel
- **AND** the keys are matched by `event.code` BracketRight / BracketLeft, so on a de-DE layout Alt++ and Alt+Ü do the same
- **AND** the tab list has `aria-keyshortcuts="Alt+BracketLeft Alt+BracketRight"` and the title "Previous / next tab: Alt+[ / Alt+]"
- **AND** each tab's own title, which hides the tab list title, ends with "(Alt+[ / Alt+] to switch tabs)"
- **AND** the narrow-width tab menu button is titled "<active tab> tab is open: choose another tab" and each menu item carries its tab title

#### Scenario: Ctrl+[ and Ctrl+] stay with DevTools
- **WHEN** the user presses Ctrl+] in the Aurelia panel in real DevTools
- **THEN** the panel does not handle or stop the key, and DevTools switches to the next DevTools panel
- **AND** AltGr (Ctrl+Alt), Alt+Shift, Alt+Meta, and Alt+[ / Alt+] typed in an input or textarea do not cycle tabs

#### Scenario: Single tab stop
- **WHEN** the tab list is rendered
- **THEN** only the selected tab has `tabindex="0"` and the others have `tabindex="-1"`

#### Scenario: Tab tooltips
- **WHEN** the user hovers a panel tab
- **THEN** its title starts with the tab label and says what the tab shows, for example Timeline: "Timeline: DOM events, event bus messages, lifecycle hooks and navigations over time"

### Requirement: Inactive tabs stay mounted
Switching tabs SHALL hide inactive tab panels with the `hidden` attribute instead of destroying them, and SHALL pause the timers of hidden tabs.

#### Scenario: State survives a tab switch
- **WHEN** the user resizes the Components split, switches to Router, and back to Components
- **THEN** the Components split keeps its size and the inspector keeps its selected component

#### Scenario: Hidden panel runs no timers
- **WHEN** the panel receives a hidden notification in a unit test with a fake debug host and fake timers
- **THEN** no interval or timeout callback of the panel shell fires until it is shown again

### Requirement: Last active tab is remembered
The panel SHALL persist the active tab id and restore it on the next load, falling back to Components for missing or unknown values.

#### Scenario: Restore the last tab
- **WHEN** the user selects Router and reloads `panel.html`
- **THEN** the Router tab is selected after load

#### Scenario: Invalid stored value
- **WHEN** the stored tab value is "bogus"
- **THEN** Components is selected and no error is thrown

### Requirement: Placeholder feature tabs
Until their own changes ship, the Timeline, Router, Services and Store tabs SHALL render the shared split layout with an empty-state notice "Coming in a later version." for both Aurelia 1 and Aurelia 2 apps.

#### Scenario: Placeholder content
- **WHEN** the user selects the Store tab
- **THEN** its tab panel contains a `role=separator` and the text "Coming in a later version."

### Requirement: Narrow tab overflow
When the panel is narrower than 400px, the tab list SHALL collapse to a menu button showing the active tab label, whose menu lists all tabs as `menuitemradio` with `aria-checked`.

#### Scenario: Tabs collapse below 400px
- **WHEN** the viewport is resized to 360px wide
- **THEN** a button with `aria-haspopup="menu"` labelled with the active tab is visible and the tablist is not displayed
- **AND** choosing "Router" in its menu selects the Router tab

### Requirement: Panel actions toolbar
The tab bar SHALL contain a separate `role=toolbar` labelled "Panel actions" with a picker button and a hover-highlight toggle, both disabled until the overlay feature ships, and the settings gear.

#### Scenario: Actions are present and labelled
- **WHEN** the panel is detected
- **THEN** the "Panel actions" toolbar contains buttons with `aria-label` for picker and highlight (both `disabled`) and an enabled "Settings" button

### Requirement: Open-panel request handling
The panel SHALL be brought to front when the Elements sidebar requests it on Chrome versions that support `panel.show()`, and SHALL otherwise leave the request to the sidebar fallback.

#### Scenario: Panel shown on request
- **WHEN** the devtools page receives an open-panel message for its inspected tab and the panel handle has `show`
- **THEN** `show()` is called once (unit test with a `chrome` mock)

#### Scenario: Message for another tab is ignored
- **WHEN** an open-panel message carries a `tabId` different from the inspected tab
- **THEN** `show()` is not called

### Requirement: Panel preselects the requested component
The panel page SHALL handle the same `au-devtools:open-panel` message through `SidebarDebugHost.onRuntimeMessage`. When the message's `tabId` equals the inspected tab and it carries a `componentId`, the panel SHALL activate the Components tab and select that component through the existing `selectComponentByKey` inspector path. Messages for another tab, or without `componentId`, SHALL change nothing.

#### Scenario: Component preselected
- **WHEN** `panel-app` receives `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'c7' }` (unit test with a fake debug host) while the Router tab is active
- **THEN** the Components tab is selected and `selectComponentByKey` is called once with `'c7'`

#### Scenario: Other tab ignored by the panel
- **WHEN** the same message carries another `tabId`
- **THEN** `selectComponentByKey` is not called and the active tab is unchanged

### Requirement: Single visibility hook point
The panel's visibility SHALL be exposed only as the `au-devtools:visibility` `CustomEvent` with detail `{ visible: boolean }`, dispatched by the devtools page on the panel window from `onShown`/`onHidden`, and handled by the panel shell, which calls `debugHost.setActive(visible)`. Features SHALL subscribe through the panel shell or the debug host and SHALL NOT register their own `onShown`/`onHidden` listeners.

#### Scenario: Devtools page dispatches visibility
- **WHEN** the mocked panel's `onShown` and then `onHidden` callbacks fire (unit test with a `chrome` mock on `devtools.ts`)
- **THEN** the panel window receives `au-devtools:visibility` with `visible: true` and then `visible: false`

#### Scenario: Panel shell forwards visibility to the debug host
- **WHEN** `panel-app` receives `au-devtools:visibility` with `visible: false` and then `visible: true` (unit test with a fake debug host, task 7.2)
- **THEN** `debugHost.setActive` is called with `false` and then `true`
