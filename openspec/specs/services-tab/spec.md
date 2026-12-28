# services-tab Specification

## Purpose

Provides the Services tab in the Aurelia panel, where users browse DI containers and their registrations, see lifetime, origin and instantiation, inspect and edit service state, and jump there from a component.

## Requirements

### Requirement: Services tab content
The Services tab of the panel `role=tablist` SHALL replace its placeholder with a split layout: a container tree (`role=tree`, name "Containers") above a registration list (`role=listbox`, name starting "Registrations in"), and a registration detail pane.

#### Scenario: Tab shows the root container
- **WHEN** the panel is connected to the fixture and the user selects the Services tab
- **THEN** a tree named "Containers" has a selected item "Root container" and the listbox is named "Registrations in Root container"

### Requirement: Container tree
The tree SHALL show the containers from the hook nested by `parentId`, label component containers with the component name, show per row the count of own registrations that match the active categories and the text filter, expand to depth 2, and select the root by default. While the text filter is set, containers without a match SHALL be hidden, except the parents of matches and the selected container.

#### Scenario: Component container appears
- **WHEN** the fixture's `service-scope` element owns a registration
- **THEN** the tree contains an item named "service-scope, 1 services" under "Root container"

#### Scenario: Selection kept across refresh
- **WHEN** the user selects the `service-scope` container and the tab refreshes
- **THEN** the same tree item stays selected

#### Scenario: Selected container removed
- **WHEN** the selected container is no longer returned by the hook
- **THEN** its nearest listed ancestor is selected and the live region says "Container removed, showing <parent>"

#### Scenario: Counts follow the text filter [unit]
- **WHEN** the root is selected and the user types a text that matches 1 own row of `service-scope` and 2 of the root
- **THEN** the root row reads 2 services and the `service-scope` row reads 1 service

#### Scenario: Counts follow the text filter in Chrome [e2e]
- **WHEN** on the v2 and the v1 fixture the user types `zzz` in Filter services
- **THEN** only the selected container row is left, it reads 0 services, and the empty message sits under the list header

#### Scenario: Containers without a match [unit]
- **WHEN** the text matches rows of one nested container only
- **THEN** the tree lists that container, its parents and the selected container

### Requirement: Registration rows
The list SHALL show the selected container's own registrations, app first, then framework, then resources, each group by name, with columns name, lifetime and origin badge. Singleton rows SHALL show a state marker. Each option's accessible name SHALL spell out name, lifetime, origin and, for singletons, the state.

#### Scenario: Singleton row before first use
- **WHEN** the fixture has not used `AuthService`
- **THEN** the root list has an option whose name is "AuthService, singleton, app, not created yet"

#### Scenario: Singleton row after first use
- **WHEN** Playwright clicks the fixture button that uses `AuthService`
- **THEN** within 3 seconds that option's name is "AuthService, singleton, app, created"

#### Scenario: No marker on transients
- **WHEN** the `ApiClient` transient row is rendered
- **THEN** its accessible name is "ApiClient, transient, app" and it shows no state marker

### Requirement: Registration row names and lifetimes
Class keys show their real, possibly minified names; a row the hook flags `minified` SHALL show "(minified)" after its name, in the row title, its accessible name ("<name>, minified, ...") and the detail header. The lifetime column SHALL stay on one line, cut with an ellipsis, with the full lifetime as its title. The lifetime reads `alias → <target>` for an alias and `array (<n>)` for a key registered n times, in the row, its accessible name and the detail chip.

#### Scenario: Minified row
- **WHEN** the hook flags a row named `Xe` as `minified`
- **THEN** the row reads "Xe (minified)" and its accessible name starts with "Xe, minified,"

### Requirement: Category filters
App registrations SHALL always be listed. The tab SHALL offer one chip, Framework (`layer-chip`, default not pressed), that adds Aurelia's own registrations. Resource registrations SHALL NOT be listed (the Resources tab shows them). The Framework state SHALL persist in `au-devtools.services.filters` and fall back to the default when the stored value is invalid; a stored value from before, with an `app` or `resource` field, SHALL still load, and a stored `app: false` SHALL be ignored.

#### Scenario: Defaults hide framework rows
- **WHEN** the Services tab opens with default filters on the fixture
- **THEN** the root list contains `AuthService`, `ApiClient` and `IAppConfig` and no option named starting "IEventAggregator"

#### Scenario: Framework toggle
- **WHEN** the user presses the Framework chip
- **THEN** it has `aria-pressed="true"` and an option starting "IEventAggregator" appears

#### Scenario: All categories off
- **WHEN** the Framework chip is not pressed
- **THEN** app rows are still listed and no text "All categories are filtered out" is shown

#### Scenario: Old saved filter [unit]
- **WHEN** the stored filter is `{ app: true, framework: true, resource: true }`
- **THEN** Framework is pressed and no resource row is listed

#### Scenario: App hidden before [unit]
- **WHEN** the stored filter is `{ app: false, framework: false }`
- **THEN** `AuthService` is listed and there is no App chip

### Requirement: Text filter
A search input named "Filter services" SHALL filter rows by case-insensitive substring of name or string key, combined with the Framework chip, update tree counts and the count in its search row, and follow `devtools-panel` "One filter field". With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression.

#### Scenario: Filter by name
- **WHEN** the user types "auth"
- **THEN** only the `AuthService` option remains and the count in the search row reads "1 match"

#### Scenario: No match
- **WHEN** the filter matches no row
- **THEN** the list shows `No services match "<text>".`

### Requirement: Registration detail
Selecting a row SHALL show a read-only Registration section as a facts list (see `devtools-panel` "Detail facts"): origin ("Aurelia" for framework rows, none for app rows), key kind, and `aliasOf` or `count` only where present; no key, lifetime or container row, all without quotes. Instantiated singletons and instances SHALL also show a State section with the shared `<property-list>`, expandable and editable.

#### Scenario: Plain facts [unit]
- **WHEN** a framework `IEventAggregator` singleton is selected
- **THEN** the Registration `dl` has Origin "Aurelia" and Key kind, no Key, Lifetime or Container row, no value in quotes and no Alias or Count row

#### Scenario: Instantiated service state
- **WHEN** `AuthService` is created and the user selects it
- **THEN** a region named "State" contains a `property-list` with its properties

#### Scenario: Edit service state
- **WHEN** the user edits a State value of `AuthService`
- **THEN** the hook receives `setServiceProperty` with JSON-encoded arguments and the list is re-read

#### Scenario: Not created yet
- **WHEN** the user selects `AuthService` before first use
- **THEN** the detail shows "Not created yet" and no button matches `/instantiate|resolve/i`

#### Scenario: Transient detail
- **WHEN** the user selects `ApiClient`
- **THEN** the detail shows "A new instance is created on every resolve." and no State section

### Requirement: Show in Services from a component
The panel's component inspector SHALL offer "Show in Services" (Alt+S) as the last item of its More actions menu for custom elements. It SHALL switch to the Services tab, select the component's nearest listed container and focus its tree row, keeping the filters.

#### Scenario: Component with own registrations
- **WHEN** the user selects `service-scope` in Components and activates "Show in Services"
- **THEN** the Services tab has `aria-selected="true"` and the "service-scope" tree item has `aria-selected="true"`

#### Scenario: Component without own registrations
- **WHEN** the user activates "Show in Services" on a component without own registrations
- **THEN** the nearest listed container is selected and the live region says "<component> has no own registrations, showing <container>"

#### Scenario: Not in the Elements sidebar
- **WHEN** the inspector renders in `sidebar.html`
- **THEN** it has no "Show in Services" menu item or button

### Requirement: Refresh
The tab SHALL pull containers and the selected container's registrations when shown, on Refresh, on `tree-changed` events (at most once per 250 ms) and after an edit, and SHALL re-pull the selected container every 2 s while visible. It SHALL run no timers while hidden.

#### Scenario: Hidden tab is idle
- **WHEN** the panel is hidden (unit test, fake host, fake timers) and 10 s pass
- **THEN** no services hook method is called

#### Scenario: Instantiation detected while visible
- **WHEN** a selected singleton that is not created yet gets created in the page
- **THEN** within one 2 s re-pull its marker flips and the live region says "<name> created"

### Requirement: Loading, error and unsupported states
The tab SHALL show "Loading services…" after 300 ms on first load, and per-zone `role=alert` errors with a Retry that re-runs only that zone's call. Aurelia 1 apps SHALL be shown like Aurelia 2 apps.

#### Scenario: Container list error
- **WHEN** `listContainers` returns `{ error: 'boom' }`
- **THEN** the tree zone shows an alert with "Could not read containers" and a "Retry containers" button, and the detail zone keeps its content

#### Scenario: Aurelia 1
- **WHEN** the shell's detected Aurelia version is 1
- **THEN** the tab shows the container tree and reads `listContainers`

#### Scenario: Aurelia 1 fixture (e2e)
- **WHEN** the Services tab opens on the Aurelia 1 fixture
- **THEN** the root container lists AuthService (singleton), ApiClient (transient), IAppConfig (instance), IClock (callback), ISettings (alias → IAppConfig) and IGreeter (array (2)), and the di-modes container is listed with RequestId (transient)

### Requirement: Keyboard and narrow layout
The Framework chip SHALL be one tab stop, the tree and list SHALL each be one tab stop with arrow, Home/End and type-ahead navigation, Enter on a row SHALL move focus into the detail, and Ctrl/Cmd+F SHALL focus the text filter. At a 380px pane width the tab SHALL have no horizontal scroll.

#### Scenario: Keyboard path
- **WHEN** the user tabs to the Framework chip, toggles it twice with Space, types "auth" in the filter, tabs to the list and presses Enter on `AuthService` after it was created
- **THEN** focus lands in the detail and the State region is visible

#### Scenario: Narrow pane
- **WHEN** the panel is 380px wide
- **THEN** `scrollWidth <= clientWidth` for the tab panel and the chip keeps the accessible name Framework

### Requirement: Open the service class
The Services detail header SHALL show "Open <name> in Sources" (title "Open the <name> class in Sources (Alt+O)") and "Open <name> in editor" (title "Open the <name> class in <program> (Alt+Shift+O)"). Open in Sources SHALL reveal the registration's class or factory function in Sources (`inspect()`, so the workspace or original file opens); Open in editor SHALL open the same function's file and line, with no name fallback.

#### Scenario: Service class in Sources [e2e]
- **WHEN** the user selects the fixture's `ScopedCounter` registration and activates "Open ScopedCounter in Sources"
- **THEN** Sources shows a file ending in `src/services.ts`

### Requirement: Service class buttons without a class
An `instance` registration of a literal object, array or primitive SHALL carry `noClass: true` in its row, and its Sources and Editor buttons SHALL be disabled (`aria-disabled`) with the tooltip "<name> is registered as a value, so there is no class to open.". Any other registration whose class cannot be found SHALL announce the same text. When Open in editor is not set up, its button SHALL carry the editor's unavailable reason as everywhere.

#### Scenario: Plain value buttons [unit, e2e]
- **WHEN** `IAppConfig` (registered as `{ apiUrl: '/api' }`) or `BuildInfo` is selected
- **THEN** Sources and Editor are disabled, their tooltip names the reason and a click opens nothing

#### Scenario: Value registration [unit]
- **WHEN** `getServiceSource` returns `{ error: 'no-class' }` for `AppConfig`
- **THEN** "AppConfig is registered as a value, so there is no class to open." is announced

#### Scenario: Editor target [unit]
- **WHEN** the user activates "Open ScopedCounter in editor" with a project root set
- **THEN** the debug host's `openInEditor` receives `{ kind: 'service', containerId, name: 'ScopedCounter' }`

### Requirement: Collapsible detail sections
The Services detail sections "Registration" and "State" SHALL have toggle-button headers with a disclosure mark and `aria-expanded`, like the inspector's sections. Both SHALL be expanded by default; their state SHALL persist while the tab lives, across selections.

#### Scenario: Collapse Registration [unit]
- **WHEN** the user activates the "Registration" header
- **THEN** `aria-expanded` is "false", the property list is gone, and it stays collapsed after selecting another service

#### Scenario: Keyboard [unit]
- **WHEN** the "State" header has focus and the user presses Enter
- **THEN** the State section collapses

### Requirement: Inspector links to Services
In the panel, the inspector SHALL reach the Services tab through the `⋯` menu item "Show in Services" and the injected dependencies' name links only; it SHALL not list available services.

#### Scenario: No available services list [unit]
- **WHEN** the inspector shows DI data for `<app>` on the fixture
- **THEN** there is no "Available services" list and no footer "Show in Services" button

### Requirement: Registration table header
The registration list SHALL have a header row "Service", "Registration", "Created", plus "Origin" only while the Framework chip is pressed (otherwise no origin column). A created singleton SHALL show "yes" under Created and a singleton not created yet a muted "no"; other rows show nothing there. Accessible names SHALL stay as today.

#### Scenario: App only [unit]
- **WHEN** the Framework chip is not pressed
- **THEN** the header reads "Service", "Registration", "Created" and no row shows an origin

#### Scenario: Not created yet [unit]
- **WHEN** the list shows a singleton that is not created yet
- **THEN** its Created cell reads "no" in the muted colour

### Requirement: Counts with units
Container tree rows SHALL show their count as "<n> services", except a container whose own registrations are all framework ones, which SHALL read "framework only" while the Framework chip is off and the filter is empty. The status bar SHALL show "<n> services" for the selected container; while the Framework chip hides some, its title SHALL end with "(<m> hidden)"; the list SHALL have no header row.

#### Scenario: Filtered root [unit]
- **WHEN** the root container has 185 registrations, 11 of them app ones, and Framework is off
- **THEN** the status bar reads "11 services", the Framework chip's title ends with "(174 hidden)", and no `.services-header` exists

#### Scenario: Framework only [unit]
- **WHEN** a component container holds only a framework event aggregator, Framework is off and the filter is empty
- **THEN** its tree row reads "framework only", and with Framework on it reads "1 service"

### Requirement: Created wording
A singleton's state SHALL be named "created" or "not created yet" everywhere the Services tab names it: the option's accessible name ("<name>, singleton, <origin>, created" or "…, not created yet"), the marker title ("Created" or "Not created yet"), the detail text "Not created yet. It is created the first time something resolves it." and the announcement "<name> created". The words "instantiated" and "not instantiated" SHALL not appear in the tab.

#### Scenario: Before first use [e2e]
- **WHEN** the fixture has not used `AuthService`
- **THEN** the root list has an option named "AuthService, singleton, app, not created yet"

#### Scenario: After first use [e2e]
- **WHEN** Playwright clicks the fixture's Log in button
- **THEN** within 3 seconds that option is named "AuthService, singleton, app, created" and "AuthService created" is announced

### Requirement: Detail toolbar order
The Services detail toolbar SHALL show, from the left, the service name and the lifetime and state text (see "Detail header state text") next to each other, and "Open in Sources" and "Open in editor" at the right end.

#### Scenario: Created singleton [e2e]
- **WHEN** the user selects a singleton that was created
- **THEN** the header text reads "singleton · created · class · in Root container" without a border and the open actions end at the toolbar's right edge

### Requirement: State list stays put across reads
The Services State list SHALL keep its row objects across the 2 s poll, the re-read after a write and the re-read after a tree change when the service's property names and their order are unchanged, updating values and types in place. A field opened in the list SHALL stay open and focused, and an open More actions menu SHALL stay open, across those reads. When the names change, the rows of the names that stay SHALL be kept. Aurelia 1 and Aurelia 2.

#### Scenario: Poll keeps the rows [unit]
- **GIVEN** the State list of a selected service shows `count: 1` and `label: "a"`
- **WHEN** the poll reads `count: 2` and `label: "a"`
- **THEN** the `count` row shows `2` and both rows are the same `Property` objects as before

#### Scenario: Names change [unit]
- **WHEN** the next read lists `count` and `total`
- **THEN** the list shows both rows, and the `count` row is the same as before

#### Scenario: Edit then edit the next value [e2e]
- **WHEN** on the v1 fixture the user edits a State value of the created AuthService singleton, presses Enter and at once clicks the next value and types
- **THEN** the second field stays open, takes the typed text and its Enter writes it; the same passes on the v2 fixture

#### Scenario: More actions survives the poll [e2e]
- **WHEN** on the v1 fixture the user opens a State row's More actions, waits 2.5 s and picks "Log to console"
- **THEN** the menu stayed open until the pick and the status says "Logged user to console"; the same passes on the v2 fixture

#### Scenario: Field survives the poll [e2e]
- **WHEN** a State field is open on the v1 fixture and 2.5 s pass
- **THEN** the field is still open and focused

### Requirement: Resource target from Resources
When Show in Services comes from the Resources tab, Services SHALL select the resource's registration in its container and list it even though no category shows resources, with the line "<name> is a resource; shown because you came from Resources." under the header, where <name> is the resource name without the `au:resource:<kind>:` prefix (for example `local-tag`). The row SHALL stay listed until another container is selected or the tab is left.

#### Scenario: Pinned resource [unit]
- **WHEN** `showRegistration` finds the target row with origin `resource` while only App is on
- **THEN** that row is listed and selected, the note line names it, and after another container is selected and the first one again it is no longer listed

### Requirement: Hidden count without resources
The "N hidden" in the Framework chip's title SHALL count only rows that the Framework chip hides (the text filter's count is in the search row); resource rows SHALL NOT be counted.

#### Scenario: Resource rows not hidden [unit]
- **WHEN** a container has 2 app, 3 framework and 4 resource rows and Framework is off
- **THEN** the status bar reads "2 services" and the chip's title ends with "(3 hidden)"

### Requirement: Empty filter message under the header
When no row of the selected container passes the filters, the empty message and its Clear filter or Show framework services button SHALL sit directly under the list header, where the first row would be.

#### Scenario: Message position [unit]
- **WHEN** the text filter matches no row
- **THEN** the element after the list header is the message `No services match "<text>".` with Clear filter

### Requirement: Container tree on the first visit
The Services tab SHALL show the container tree on its first visit without Refresh, also when it is opened right after the page loads or through Components › Show in Services right after DevTools opens; an empty container list while an app is detected SHALL be read again at the latest with the next 2 s re-pull. Aurelia 1 and Aurelia 2.

#### Scenario: Opened right after page load [e2e]
- **WHEN** on the v2 and the v1 fixture DevTools opens right after the page loads and the user opens Services at once
- **THEN** within 3 s the tree lists "Root container" and the header names the selected container, with no Refresh

#### Scenario: Show in Services right after DevTools opens [e2e]
- **WHEN** on the v2 fixture DevTools opens, the user selects `service-scope` in Components and activates Show in Services as soon as the row exists
- **THEN** the tree lists "Root container" with `service-scope` selected and the header reads "service-scope · <n> services"

### Requirement: Names registered in more than one container
A row of app origin whose name (without a `#n` copy suffix) is also an app registration of another container of the same app SHALL show "in <n> containers" after its name as muted text, with "also registered in <container labels>" in its title and accessible name, computed from the container list with no extra hook call. Resource rows are not marked; framework rows follow "Framework names in more than one container"; another app root does not count. Aurelia 1 and Aurelia 2.

#### Scenario: Late registration on Aurelia 2 [e2e]
- **WHEN** the v2 fixture is open and the user opens Services
- **THEN** the root row of ScopedCounter (by its fixture name) shows "in 2 containers" and its accessible name contains "also registered in service-scope", and no framework row is marked

#### Scenario: Two NewInstance.of instances on Aurelia 1 [e2e]
- **WHEN** the user selects the `service-scope` container on the v1 fixture
- **THEN** the `ScopedCounter` row shows "in 2 containers" and its accessible name contains "also registered in di-modes"

#### Scenario: Another app's root does not count [unit]
- **WHEN** `Root container` and `Root container (app 2)` both list `SessionStore` in `ownNames.app` and no other container does
- **THEN** neither row is marked

### Requirement: Notice for names in more than one container
When the selected container's app has names marked as registered in more than one container, the list SHALL show one line under the list header: "<n> service(s) registered in more than one container:" followed by the first 3 names as links and "+<m> more" for the rest. Activating a name SHALL select the first container (in tree order) that registers it and select its row, turning the App category on and clearing a text filter that would hide it. Without such names the line SHALL NOT be shown.

#### Scenario: Notice on the v2 fixture [e2e]
- **WHEN** the user opens Services on the v2 fixture, where the Root list shows ScopedCounter, and then types a filter that hides every row
- **THEN** no line is shown at first; with the filter the line reads "1 service registered in more than one container:" with the ScopedCounter name as a link, and activating it selects that row in the Root container

#### Scenario: No duplicates [unit]
- **WHEN** no app name is in more than one container of the selected app
- **THEN** no notice is rendered

### Requirement: Framework names in more than one container
While the Framework category is on, a framework row whose name is also a framework registration of another container of the same app SHALL be marked like an app row, and the notice SHALL add a second line "Framework: <n> service(s) registered in more than one container:" with the same links, a link turning the Framework category on when needed. While Framework is off, no framework name SHALL be marked or named. Names Aurelia registers in every component container SHALL never be marked.

#### Scenario: Feature's own event aggregator [e2e]
- **WHEN** on the v2 fixture the user presses Framework in Services with the Root container selected
- **THEN** the `IEventAggregator` row of Root shows "in 2 containers" in the muted colour and no notice is shown, because the list shows `IEventAggregator`

#### Scenario: Framework off by default [unit]
- **WHEN** two containers of one app list `IEventAggregator` in `ownNames.framework` and Framework is off
- **THEN** no "Framework:" line is rendered

#### Scenario: Per-component providers [unit]
- **WHEN** two containers of one app list `INode` and `IController` in `ownNames.framework` and Framework is on
- **THEN** neither row is marked and the "Framework:" line does not name them

### Requirement: Registered in
Selecting a marked row SHALL add a "Registered in" group to the Registration section, read with one `listRegistrations` call per container of the app that registers the name, with one row "<container> · <lifetime> · <created | not created yet>" per container (the state only for singletons), each a link that selects that container and row, and one sentence under the rows saying how many instances exist.

#### Scenario: One created, one waiting [e2e]
- **WHEN** the user selects the ScopedCounter row in the v2 Root container
- **THEN** "Registered in" lists "Root container · singleton · created" and "service-scope · singleton · not created yet", and the sentence reads "One instance, in Root container. service-scope registered it too, but nothing resolved it there yet; the first resolve there creates a second instance."

#### Scenario: Transient in two containers [unit]
- **WHEN** the marked registration is transient in both containers
- **THEN** the rows show "transient" without a state and no sentence is shown

#### Scenario: Two instances [e2e]
- **WHEN** the user selects `ScopedCounter` in `service-scope` on the v1 fixture
- **THEN** the sentence reads "2 instances exist, one per container."

### Requirement: Matches in other containers
When the text filter hides every row of the selected container while other containers have matching rows under the active categories, the empty message SHALL add "Found in <container labels>." with each label a link selecting that container, keeping the filter.

#### Scenario: Filter with Root selected on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture the user types "ScopedCounter" with the Root container selected
- **THEN** the message reads `No services match "ScopedCounter". Found in service-scope, di-modes.` and activating `di-modes` selects that container with the row listed

### Requirement: Notice hidden when its names are in view
When every name the notice for names in more than one container would list is a row of the current list of the selected container, the notice SHALL NOT be shown.

#### Scenario: Names already in view [unit]
- **WHEN** the only name registered in more than one container is `ScopedCounter` and the selected container's list shows its row
- **THEN** no notice is rendered

### Requirement: Detail header state text
The registration detail header SHALL show the lifetime, for a singleton its state, the key kind when the Registration section is not shown, and "in <container>" as one muted text without a border joined with " · " ("singleton · created · in Root container"), at every panel width, ellipsized when narrow with the full text as its title.

#### Scenario: Narrow panel [unit]
- **WHEN** a created singleton is selected and the tab is narrower than the narrow breakpoint
- **THEN** the header text starts with "singleton · created", ends with "in Root container" and has no border

### Requirement: Used by
The registration detail SHALL show a "Used by components" section after "Registered in", read once when the registration is selected, listing the consumers as "Used by groups" says. Its count slot SHALL show the consumer count (instances). Without a consumer one muted line SHALL replace the section: "No component injects it. Services are not checked." A read error SHALL show as an error notice with Retry, aligned under the section header like every section body. Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** there is no Used by header and the line "No component injects it. Services are not checked." is shown

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once

#### Scenario: Error notice under the header [e2e]
- **WHEN** the Used by read fails and the section shows its error notice
- **THEN** the services section-indent check finds the notice's left edge at the section body's inset, not 16 px further

#### Scenario: Title with consumers [unit]
- **WHEN** one component injects the selected registration
- **THEN** the header reads "Used by components" with the count 1 and the title "Services that inject it are not listed."

### Requirement: Used by groups
Used by SHALL show one row per component name and way of injecting: a link with the name (title "Select <name> in Components", with " (the first of <n>)" added for a group of two or more, selecting the group's first instance), then "in inject" or "field <name>", then "<n> instances" for a group of two or more. At most 200 groups SHALL be listed, then "and <n> more".

#### Scenario: Grouped consumers [unit]
- **WHEN** the consumers answer holds twelve `counter` entries with field `ea` and one `app` entry with `in inject`
- **THEN** Used by shows two rows, "counter · field ea · 12 instances" and "app · in inject", and the count slot shows 13

#### Scenario: Many groups [unit]
- **WHEN** the consumers answer holds 205 differently named components
- **THEN** 200 rows are listed, followed by "and 5 more"

### Requirement: No Registration section for the key kind alone
When the key kind would be the only Registration fact and there is no "Registered in" list, the Registration section SHALL NOT show and the key kind SHALL be in the header text instead.

#### Scenario: Key kind only [unit]
- **WHEN** an app singleton `AuthService` with a class key, registered in one container, is selected
- **THEN** there is no Registration region and the header text contains "class · in Root container"

#### Scenario: More facts [unit]
- **WHEN** a framework `IEventAggregator` singleton is selected
- **THEN** the Registration region shows Origin "Aurelia" and Key kind, and the header text has no key kind

### Requirement: Registration section for names in several containers
For a name registered in more than one container, the Registration section SHALL show from the moment the row is selected, while the "Registered in" list still loads, and SHALL NOT hide and reappear.

#### Scenario: Section while loading [unit]
- **WHEN** a class-key singleton registered in two containers is selected and the second container's `listRegistrations` has not answered yet
- **THEN** the Registration region is shown and the header text has no key kind

### Requirement: Services poll never sticks
A Services read that gets no answer within two poll intervals (4 s) SHALL end that poll, so the next poll reads the containers or registrations again.

#### Scenario: Read without an answer [unit]
- **GIVEN** the first `listContainers` call never resolves
- **WHEN** the timeout passes and the next poll runs
- **THEN** `listContainers` is called again, and its answer fills the list

### Requirement: Late poll answer dropped
Each Services read SHALL carry a number. An answer from a read that is no longer the latest SHALL be dropped before it changes the container list, the registrations or the selection.

#### Scenario: Timed-out read answers late [unit]
- **GIVEN** a `listContainers` read times out and the next poll's read answers with the current containers
- **WHEN** the first read answers afterwards with older containers
- **THEN** the list and the selected container stay as the newer read left them

### Requirement: Used by components that cannot be read
When the consumers of a service cannot be read, the section "Used by components" SHALL say "Could not read the components that use it." with the reason and Retry.

#### Scenario: Read fails [unit]
- **WHEN** the page answers the read with an error
- **THEN** the notice title is "Could not read the components that use it."

### Requirement: Container and origin in plain words
The link in "Found in" that selects a container SHALL have the title "Select <container>" with its name once. The Origin of a resource row SHALL read "Resource" in the list and in the detail, not a cut word.

#### Scenario: Root container [unit]
- **WHEN** a filter matches only in the root container
- **THEN** the title of its link is "Select Root container"

#### Scenario: Resource shown from Resources [unit]
- **WHEN** Show in Services in the Resources tab leads to a resource
- **THEN** its Origin reads "Resource" in the row and in the Registration section

### Requirement: Container tree as high as its rows
Until the user drags the divider, the container tree SHALL be as high as its rows and at most 35 % of the height it shares with the list below it.

#### Scenario: Two containers [unit]
- **WHEN** the tree has two rows and no size is stored
- **THEN** its pane is as high as two rows

#### Scenario: Dragged [unit]
- **WHEN** a size is stored
- **THEN** that size is used

### Requirement: Log a service to the console
The detail of a created service SHALL offer "Log to console" (Alt+L) in its "…" menu. A service that is not created, a transient and a factory SHALL NOT.

#### Scenario: Created service [unit]
- **WHEN** `AuthService` is created, selected and the user presses Alt+L
- **THEN** the host is asked to log that service of that container

#### Scenario: In Chrome [e2e]
- **WHEN** the user runs Log to console for a created service on both fixtures
- **THEN** the page console holds the instance

### Requirement: Watched values in State
The header of State SHALL read "<n> watched" while values of the service are watched, and nothing at zero. The badge of a row SHALL be right after every read.

#### Scenario: Read again [unit]
- **WHEN** a value logs changes and the tab reads the service again
- **THEN** the row still shows "logs changes" and the header "1 watched"
