## MODIFIED Requirements

### Requirement: Show an injected dependency in Services
In the Aurelia panel, the name of each dependency in the Dependency injection section's "Injected services" list (Aurelia 1 and Aurelia 2) SHALL be a link (title and `aria-label` "Show <name> in Services") that opens the Services tab at the container the row names as its owner (the component's container when it names none) with that registration selected and focused; the row SHALL have no separate "Show in Services" button. The Elements pane SHALL show the name as plain text.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates the dependency's name on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Name link calls Show in Services [unit]
- **WHEN** the inspector renders an injected dependency with `registrationName` `ScopedCounter` and name `NewInstance.of(ScopedCounter)` in the panel and the user clicks the name
- **THEN** `showRegistration` receives `ScopedCounter`, the row has one tab stop and no `dep-show` button exists

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** the dependency name is plain text and no "Show <name> in Services" control exists

#### Scenario: Link follows the from line [unit]
- **WHEN** a row names Root container as its owner with the owner id of the app root and the user clicks its name
- **THEN** `showRegistration` is called with the app root's id, so the root container's registration is selected

### Requirement: Container owners link to Components
In the Dependency injection section's "Container hierarchy" (Aurelia 2), each ancestor container whose owner component the hook reports (`ContainerInfo.ownerId`) SHALL render its owner name (or "Root container") as a link button with `aria-label` and title "Select <name> in Components". In the panel it SHALL select that component in the Components tab and focus its tree row.

#### Scenario: Owner selected in the panel [e2e]
- **WHEN** the user selects a nested fixture component in the panel and activates its parent owner's link
- **THEN** the Components tab's selected row is that owner and the inspector shows it

### Requirement: Reveal slot content in Elements
Each Slots row with content SHALL read "filled" and have an icon button with `aria-label` "Reveal <slot> slot content in Elements" and title "Reveal in Elements", on both surfaces. It SHALL select the slot's first projected element (else its first node) in the Elements panel and announce "Revealed the <slot> slot content in Elements". When the slot is empty by then it SHALL announce "This slot has no content on the page anymore.". A row without content SHALL read "empty" and have no button.

#### Scenario: Projected content revealed [e2e]
- **WHEN** the user inspects the fixture component with a filled default slot and activates its Reveal button
- **THEN** the Elements panel's selected node is the projected element

#### Scenario: Empty slot [unit]
- **WHEN** a slot row reports no content
- **THEN** the row has no Reveal button

#### Scenario: Content gone [unit]
- **WHEN** `getSlotNode` returns `{ error: 'empty' }`
- **THEN** "This slot has no content on the page anymore." is announced

### Requirement: Slots and Route found on real apps
The hook SHALL list a component's slots from its `au-slot` controllers (public `children`, `name` and `nodes`; `au-slot` is containerless, so it is not in the DOM) and from the native `slot` elements of its shadow root, or of its host when it has none. On Aurelia 2, when the view-model carries no route, the Route section SHALL show the path and params of the active route node that renders the component (the Router tab's tree, matched by `componentId`).

#### Scenario: Projected au-slot [unit]
- **WHEN** a component's controller has an `au-slot` child whose nodes include an element
- **THEN** the Slots section lists that slot as filled and `getSlotNode` returns the element

#### Scenario: Routed component [unit]
- **WHEN** the router tree has an active node with `componentId` `aui-17` and final path `users/2`
- **THEN** the inspector's route for `aui-17` is `/users/2` with its params

### Requirement: Answered-by line on injected rows
Each Injected services entry SHALL be one line in the panel and the panes: field (when a field holds it), key (the Services link in the panel), kind, then, joined by " · ", the lifetime (unless unknown) and the answering owner (a select link when it has an owner id, else its name or "a parent container"). When no container answers, the head of the resolver or not-registered text (up to its first ":" or " (") SHALL replace lifetime and owner. No second line, no instance preview.

#### Scenario: Line rendered [unit]
- **WHEN** the inspector renders a dependency `ScopedCounter` (kind class) held in field `counter`, answered by `service-scope` as `singleton` and shadowing the root container
- **THEN** the row reads "counter ScopedCounter class · singleton · service-scope in 2 containers" on one line, `service-scope` is a link, the title contains "from service-scope · singleton" and "also registered in Root container (not used)", and the row has no `.dep-preview`

#### Scenario: No container answers [unit]
- **WHEN** the inspector renders `Lonely` with the not-registered text for a class and no `answeredBy`
- **THEN** the row reads "Lonely class · not registered" and its title holds the full not-registered text

#### Scenario: Unnamed owner [unit]
- **WHEN** a dependency is answered by a container with no owner name and lifetime `unknown`
- **THEN** the row ends with "a parent container" as plain text

#### Scenario: Narrow pane [e2e]
- **WHEN** the user selects `service-scope` on the v2 fixture with the Elements pane about 300 px wide
- **THEN** every Injected services row is one row high, no kind word is visible and the ScopedCounter row shows no shadow count, its title still saying "also registered in"

#### Scenario: Aurelia 1 aggregator in real DevTools [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** its `EventAggregator` row reads "singleton · service-scope" and "in 2 containers", and its title says "also registered in Root container (not used)"

### Requirement: Aurelia 1 Parent.of dependency in real DevTools
On Aurelia 1, an Injected row for a `Parent.of(Key)` dependency SHALL say that the value comes from the parent container, even when the component's own container registers the key.

#### Scenario: Parent.of row [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** the `Parent.of(EventAggregator)` row says the value comes from the parent container ("Root container"), not from `service-scope`

### Requirement: Injected services in the inspector
The Dependency injection section SHALL show one list "Injected services": declared and held services merged, one row per key, each row one line as in "Answered-by line on injected rows". When the list is empty there SHALL be no section (see "Empty Dependency injection").

#### Scenario: Injected service found in a field [unit]
- **WHEN** the inspector renders a snapshot whose held services hold `ea` → `IEventAggregator` from the root container, singleton
- **THEN** "Injected services" shows one row `ea`, `IEventAggregator`, "singleton · Root container"

#### Scenario: Nothing injected [e2e]
- **WHEN** the user selects `second-note` in the panel on the v2 fixture with `?twoApps`
- **THEN** there is no Dependency injection section

#### Scenario: resolve() component in the panel [e2e]
- **WHEN** the user selects `second-app` in the panel
- **THEN** "Injected services" lists `service` and `events`, and activating `IEventAggregator` opens the Services tab with that registration selected

### Requirement: Unused registration flag and row title
When a farther container registers an injected key too, its row SHALL end with "in <n> containers" in the warning colour (hidden below 320 px, no short form), n counting the answering and the shadowed containers. Each row's title SHALL hold "from <owner> · <lifetime>", "also registered in <owners> (not used)" when shadowed, and the full resolver text. The Injected services list SHALL be `role="list"` with `role="listitem"` rows.

#### Scenario: Flag and title [unit]
- **WHEN** the inspector renders a dependency answered by `service-scope` as `singleton` and shadowing the root container
- **THEN** the row ends with "in 2 containers", its title contains "also registered in Root container (not used)", and the list has `role="list"`

#### Scenario: Resolver text in the title [unit]
- **WHEN** the inspector renders a v1 `Lazy.of(ApiClient)` dependency answered by the root container with resolver text "resolved when first used"
- **THEN** the row reads "Lazy.of(ApiClient) singleton · Root container" and its title contains "resolved when first used"

### Requirement: Container hierarchy on one line
The Dependency injection section's "Container hierarchy" SHALL be one line from the root to the component's container ("Root container › app › service-scope"), wrapping when narrow, with the same owner links as before and the current container in the accent colour; the separators SHALL be drawn by CSS so they are not part of the text.

#### Scenario: One line [unit]
- **WHEN** the inspector renders a hierarchy Root container > detached-thing > user-list > user-card
- **THEN** one `.container-tree` element holds the four names in that order, the ancestors with an owner id as `button.container-owner`, and its text content has no "›"

#### Scenario: Two apps [e2e]
- **WHEN** the user selects `second-app` in the panel on the v2 fixture with `?twoApps`
- **THEN** the section's text contains "Container hierarchy Root container second-app" and the hierarchy is one row high at panel width
