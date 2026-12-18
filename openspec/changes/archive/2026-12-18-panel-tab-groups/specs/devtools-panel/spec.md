## ADDED Requirements

### Requirement: Tab groups
Each panel tab SHALL belong to one group: Overview; Inspect (Components, Services, Resources); Performance (Timeline, Profiler, Memory); App state (Router, Store, Messaging); Plugins. Among the tabs shown in the bar, a tab whose group differs from the tab shown before it, other than the first shown tab, SHALL start with a 1 px `--divider` line inside its own padding.

#### Scenario: Lines at full width [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels and every tab fits
- **THEN** exactly Components, Timeline and Router carry the group-start mark

#### Scenario: Line next to an active tab from a later group [unit]
- **WHEN** the shown tabs are Overview, Components, Services, Resources, Timeline and Messaging, with Messaging active and the others in the "More tabs" menu
- **THEN** Components, Timeline and Messaging carry the group-start mark

#### Scenario: No width cost [e2e]
- **WHEN** the panel is 554 px wide on the v2 fixture
- **THEN** the tabs in the bar are Overview, Components, Services, Resources, Timeline and Profiler, and Memory, Router, Store and Messaging are in the "More tabs" menu

### Requirement: Group lines stay visual
The group lines SHALL add no width, no text, no role and no accessible name. Group names SHALL NOT be shown in the panel. In the "More tabs" menu an item whose group differs from the item before it, other than the first, SHALL be preceded by a non-focusable `role=separator` line.

#### Scenario: Not announced [unit]
- **WHEN** the tab list is rendered
- **THEN** it owns only elements with `role=tab`, and each tab's accessible name is its label

#### Scenario: Lines in the More tabs menu [unit]
- **WHEN** the menu holds Memory, Router, Store and Messaging
- **THEN** one `role=separator` sits between Memory and Router, none before Memory, and ArrowDown from Memory focuses Router

## MODIFIED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store, Messaging and Plugins, in that order, leaving out Plugins while the page has no plugin panel.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store and Messaging, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store and Messaging in that order

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel
- **THEN** a Plugins tab appears last in the tab list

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
- **AND** the tab list has `aria-keyshortcuts="Alt+BracketLeft Alt+BracketRight"` and the title "Previous / next tab: Alt+[ / Alt+]"
- **AND** each tab's own title, which hides the tab list title, ends with "(Alt+[ / Alt+] to switch tabs)"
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
- **THEN** its title starts with the tab label and says what the tab shows, for example Timeline: "Timeline: DOM events, event bus messages, lifecycle hooks and navigations over time"

### Requirement: Memory tab in the tab list
The tab list SHALL include "Memory" directly after "Profiler", on Aurelia 1 and 2 pages.

#### Scenario: v2 [unit]
- **WHEN** the panel is detected on Aurelia 2
- **THEN** the tab list has Components, Services, Resources, Timeline, Profiler, Memory, Router, Store and Messaging in that order

#### Scenario: v1 [unit]
- **WHEN** the panel is detected on Aurelia 1
- **THEN** the tab list has Memory after Profiler
