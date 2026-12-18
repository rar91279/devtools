## ADDED Requirements

### Requirement: Status bar
The panel SHALL show one status bar (`<footer>` named "Status") under the tab panels, fed by the active tab: the tab's match item first while its search or filter has text, then its totals, items separated by a 1 px divider line, in muted text, ellipsized with the full text in the title. The bar SHALL NOT be an `aria-live` region. It SHALL NOT be rendered while Settings is open, while there is no tab bar, or for a tab without stats (Plugins); a tab with stats SHALL render it also at zero.

#### Scenario: Totals of the active tab [unit]
- **WHEN** the Timeline tab is active with 12 events kept and no filter
- **THEN** the status bar reads "12 events" and switching to Components shows that tab's component count instead

#### Scenario: No bar without stats [unit]
- **WHEN** the Plugins tab is active, or Settings is open
- **THEN** no element named "Status" is rendered

#### Scenario: Not a live region [unit]
- **WHEN** the status bar is rendered
- **THEN** neither it nor any ancestor below the panel root has `aria-live`

### Requirement: Match counts in the status bar
While a tab's search or filter has text, the status bar's first item (id `status-match`) SHALL read "N matches", or "k of N" once the user has stepped in a step-through search (Components, Router routes). Previous and next buttons SHALL stay by the search box. The input SHALL have `aria-describedby="status-match"`, and the tab SHALL announce "N matches" (throttled) once the filter settles and "Match k of N: <name>" on each step.

#### Scenario: Before and after a step [unit]
- **WHEN** the Components search matches 2 rows, then the user presses Enter
- **THEN** the match item reads "2 matches", then "1 of 2", and "Match 1 of 2: <name>" is announced

#### Scenario: Described by the count [unit]
- **WHEN** the Services filter has text
- **THEN** the filter input's `aria-describedby` is `status-match` and that element's text is the match count

### Requirement: Status bar at narrow width
Below a 360 px panel width (container query) the status bar SHALL show only its first item and the Overview Refresh; the hidden items' text SHALL be in the bar's title. The panel SHALL have no horizontal scroll.

#### Scenario: Narrow dock [e2e]
- **WHEN** the panel is 340 px wide with a Components search that matches
- **THEN** only the match item is visible in the status bar and `scrollWidth <= clientWidth`

### Requirement: Aurelia logo is the Overview tab
The Overview tab SHALL show the 16 px Aurelia logo (`alt=""`) instead of a visible label, with "Overview" as screen-reader-only text inside the tab and in its title; its accessible name SHALL be "Overview" and the "More tabs" menu SHALL show the word. A separate decorative logo SHALL show left of the bar only while no Overview tab is in it (not detected, Settings open, a file-only profile).

#### Scenario: Logo tab [unit]
- **WHEN** the panel is detected
- **THEN** `#tab-overview` contains an `img` with `alt=""`, its `textContent` contains "Overview", the tab's name is "Overview" and there is no separate `.panel-logo`

#### Scenario: Not detected [unit]
- **WHEN** the panel has no tab bar
- **THEN** the decorative `.panel-logo` is shown

### Requirement: One chip style
Every on/off filter in a tab toolbar SHALL be a `layer-chip` button with `aria-pressed`, filled while pressed and outlined while not, without a check glyph. A chip that shows a count SHALL be dimmed while the count is 0 and stay operable. A chip toolbar with fewer than 2 chips SHALL NOT be rendered; a single on/off filter SHALL be one chip without a toolbar.

#### Scenario: No check glyph [unit]
- **WHEN** any tab renders a pressed chip
- **THEN** the chip's text has no "✓" and no `.chip-check` element exists in the panel

#### Scenario: Zero count [unit]
- **WHEN** the Timeline Warnings chip counts 0 rows
- **THEN** it has the class `chip-empty` and can still be pressed

### Requirement: One filter field
Every tab list filter SHALL be a `filter-field` with the `.*` regex toggle (see `ui-theme` "Filter regular expression toggle"), a 150 ms debounce, the match announcement of "Match counts in the status bar", Ctrl/Cmd+F to focus it, Esc to clear it, and Esc in an empty field to move focus to the list's tab stop.

#### Scenario: Esc twice [unit]
- **WHEN** the Resources filter holds "user" and the user presses Esc twice
- **THEN** the first Esc empties it and the second moves focus to the resource list's tab stop

### Requirement: Empty states with a way out
An empty list or tab SHALL say why it is empty and, when a control of the extension can change that, offer it as a button next to the text (for example "Clear filter", "Show framework services", "Show framework resources", "Refresh").

#### Scenario: Hidden by a toggle [unit]
- **WHEN** a filter matches only rows hidden by a Framework chip that is off
- **THEN** the empty text names that and a button turns the chip on

### Requirement: Detail facts
Fixed metadata in a detail pane SHALL be a plain `dl` (`.facts`): values as text without JSON quotes, and no row whose value would be "none", empty or 0; a facts section without rows SHALL NOT be rendered. Live values (state, payloads, properties) SHALL stay `property-list`.

#### Scenario: No quoted facts [unit]
- **WHEN** a Services registration with no alias and no count is selected
- **THEN** the Registration facts have no `"` around values and no Alias or Count row

### Requirement: Detail toolbar model
A detail pane SHALL have one toolbar row in the order: name and summary, in-panel actions, open-actions (Sources, Editor) at the right end, then a "More actions" menu (`more-menu`) for rare actions when it has any. Blocks below SHALL be collapsible `.section`s like the Inspector's.

#### Scenario: Timeline detail [unit]
- **WHEN** a click row is selected in the Timeline
- **THEN** its detail has one action row with "Select in Components" and a "More actions" button whose menu holds "Exclude this event", and no Component section

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then the filter, then Save, Load, Compare, with the shortcuts Ctrl+E (Record), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`

### Requirement: Wording rules
Panel text SHALL capitalise DevTools panel names ("Open in Sources"), write counts as words ("15 updates", not "×15"), call Aurelia's own things "Aurelia" (not "fw"), write "attribute" out (not "attr" or "el"), show a missing value as a blank cell in text tables and "–" in number tables, and start palette toggles with a verb ("Turn on Track updates"). Quotes of the old strings in other requirements SHALL be read with these rules.

#### Scenario: Sources action [unit]
- **WHEN** a `nav-action` of kind sources renders for `UserCard`
- **THEN** its name is "Open UserCard in Sources"

#### Scenario: Palette toggle [unit]
- **WHEN** the palette opens while Track updates is off
- **THEN** it lists "Turn on Track updates"

## MODIFIED Requirements

### Requirement: Tabs the page can use
The panel SHALL render one `role=tablist` with Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store, Messaging and Plugins, in that order, leaving out Plugins without a plugin panel, Router when no app of the inspected frame has a router, and Store when none has a store. Presence SHALL come from the existing `getApps()` and `getPlugins()` calls (detection, reload, frame change); a tab SHALL be kept while its presence is unknown and it is active.

#### Scenario: v2 without plugins [unit]
- **WHEN** the panel is detected on Aurelia 2 without plugin panels, with a router and a store
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store and Messaging, and Components is selected by default

#### Scenario: v1 [e2e]
- **WHEN** the panel is opened on the v1 fixture
- **THEN** the tab list has Overview, Components, Services, Resources, Timeline, Profiler, Memory, Router, Store and Messaging in that order

#### Scenario: Plugin registers [e2e]
- **WHEN** the `?plugins` fixture registers a plugin panel
- **THEN** a Plugins tab appears last in the tab list

#### Scenario: No router [e2e]
- **WHEN** the panel is opened on the v2 fixture with `?noRouter`
- **THEN** the tab list has no Router tab and Store is still listed

#### Scenario: One app with a store is enough [unit]
- **WHEN** `getApps()` returns two apps and only the first has a store and a router
- **THEN** Store and Router are listed

### Requirement: Fallback when a tab is left out
A remembered or requested tab that is left out SHALL fall back to Components. When the last plugin panel goes while Plugins is active, or the page turns out to have no router or no store while Router or Store is active, Components SHALL be selected and "<Tab> tab closed: no <thing> on this page" announced ("Plugins tab closed: no plugin panels on this page", "Router tab closed: no router on this page", "Store tab closed: no store on this page").

#### Scenario: Last plugin goes [unit]
- **WHEN** Plugins is active and the last plugin panel unregisters
- **THEN** Components is selected and the announcement is made

#### Scenario: Store remembered on a page without a store [unit]
- **WHEN** the remembered tab is Store and `getApps()` reports no store
- **THEN** Components is selected and "Store tab closed: no store on this page" is announced
