## ADDED Requirements

### Requirement: Definition shows only what says something
A Definition row that would say "No", "none", 0 or "–" SHALL be left out. Name, Server HTML and Template SHALL show whenever they apply.

#### Scenario: Plain element [unit]
- **WHEN** the definition has only a name, no slot, no shadow DOM, no resources and no watches
- **THEN** Name is the only row, and the section still shows

## MODIFIED Requirements

### Requirement: Definition section
The inspector SHALL show a "Definition" section, collapsed by default, between Slots and Template, read through the hook's `getDefinition(id)` from public definition fields only. Rows in order: Name, Aliases, Containerless, Shadow DOM (`open`, `closed`), Server HTML, Native <slot>, Capture, Registered resources (template resources count; names in the title), Watches and Template. No row SHALL be labelled "Dependencies".

#### Scenario: Aurelia 2 element [e2e]
- **WHEN** `shadow-card` is selected in the real DevTools panel and Definition is expanded
- **THEN** it shows "Name: shadow-card" and "Shadow DOM: open" and no Containerless row

#### Scenario: Row label [unit]
- **WHEN** Definition renders for a component with two template resources
- **THEN** it has a "Registered resources" row reading 2 and no row labelled "Dependencies"

### Requirement: Definition section on Aurelia 1 and missing fields
Aurelia 1 SHALL read Name, Containerless and Shadow DOM from the behavior resource, Native <slot> of an element from the native `<slot>` elements left in its compiled template (emulated light DOM slots do not count), and Registered resources of an element from its own view resources (what it `<require>`s; none with only the global resources). Missing or empty fields, and element-only fields of attributes, SHALL have no row.

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note and Containerless Yes, and no other row but Template shows

#### Scenario: Aurelia 1 local resource [e2e]
- **WHEN** `service-scope` is selected on the Aurelia 1 fixture
- **THEN** Registered resources reads 1 and its title names `local-tag`

#### Scenario: Aurelia 1 dependencies from fakes [unit]
- **WHEN** `definitionInfo` reads a v1 element whose view resources hold a converter and differ from the global resources
- **THEN** `dependencies` lists the converter's name; with the global resources it is `[]`

### Requirement: Native slot row title
The Definition row Native <slot> SHALL carry the title "Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.", and no Definition row SHALL read "Has slots".

#### Scenario: Native slot row [unit]
- **WHEN** the definition of a component that projects into `<au-slot>` and has no shadow-DOM `<slot>` is shown
- **THEN** there is no Native <slot> row and no row reads "Has slots"

#### Scenario: Native slot used [unit]
- **WHEN** the definition of a component with a shadow DOM `<slot>` is shown
- **THEN** the row reads "Native <slot>: Yes" with the title above

### Requirement: Watches list in Definition
On Aurelia 2, a Definition Watches row with a count above 0 SHALL expand to one line per watch: its expression (or "function") and Open in Sources and Open in editor for its callback. Without a watch, and on Aurelia 1, there SHALL be no Watches row.

#### Scenario: Watches list [e2e]
- **WHEN** `counter` is selected on the v2 fixture and Definition › Watches is expanded
- **THEN** it lists `value` and Open in Sources opens its `logValue` callback

#### Scenario: Watch rows [unit]
- **WHEN** the definition has two watches, one with a member-name callback and one with a function callback
- **THEN** the Watches row shows 2 and expands to two lines whose buttons ask `openMemberSource` and `openWatchSource`

### Requirement: Empty Dependency injection
When the component injects nothing and the section has no error, the Dependency injection section SHALL NOT be shown. "Not available for this build." SHALL still show. With rows the section SHALL be expanded until the user collapses it; a state the user set SHALL be kept.

#### Scenario: First selection with nothing injected [unit]
- **WHEN** the inspector renders a component whose Injected services list is empty
- **THEN** there is no Dependency injection section

#### Scenario: Read failed [unit]
- **WHEN** reading the dependencies fails
- **THEN** the section shows the error with Retry

#### Scenario: Retry finds nothing [unit]
- **WHEN** Retry then finds that nothing is injected
- **THEN** the section is gone and the focus is on the inspector header

### Requirement: Injected services in the inspector
The Dependency injection section SHALL show one list "Injected services": declared and held services merged, one row per key, each row one line as in "Answered-by line on injected rows". When the list is empty there SHALL be no section (see "Empty Dependency injection").

#### Scenario: Injected service found in a field [unit]
- **WHEN** the inspector renders a snapshot whose held services hold `ea` → `IEventAggregator` from Root, singleton
- **THEN** "Injected services" shows one row `ea`, `IEventAggregator`, "singleton · Root"

#### Scenario: Nothing injected [e2e]
- **WHEN** the user selects `second-note` in the panel on the v2 fixture with `?twoApps`
- **THEN** there is no Dependency injection section

#### Scenario: resolve() component in the panel [e2e]
- **WHEN** the user selects `second-app` in the panel
- **THEN** "Injected services" lists `service` and `events`, and activating `IEventAggregator` opens the Services tab with that registration selected

### Requirement: Kind label for every way of selecting
The inspector's kind label SHALL read "template controller" for a selected component that has force info or a built-in template controller name (`if`, `else`, `repeat`, `with`, `switch`, `case`, `default-case`, `promise`, `pending`, `then`, `catch`, `portal`, `virtual-repeat`, `replaceable`), whether it was picked in the Elements panel, the Components tree or the Sources pane; an attribute SHALL read "custom attribute". A custom element SHALL have no kind label.

#### Scenario: Selected from the tree [unit]
- **WHEN** a `promise` template controller is selected by key and the host reports it as a custom element
- **THEN** the kind label reads "template controller"

#### Scenario: Custom element stays [unit]
- **WHEN** `user-card` is selected by key
- **THEN** no kind label is shown

### Requirement: Repeat context order
The repeat detail SHALL show the item value, `$index` and `$length` first. The flags (`$first`, `$last`, `$middle`, `$even`, `$odd`) SHALL stand in the scope chain only, not in the repeat detail nor at the items of the Template section.

#### Scenario: Second of three [unit]
- **WHEN** the repeat item at index 1 of 3 is shown
- **THEN** the detail reads the item, "$index 1" and "$length 3", and the scope chain lists `$middle` and `$odd` as true

## REMOVED Requirements

### Requirement: Aurelia 1 Template section tags
**Reason**: the Definition section shows Containerless and Shadow DOM, on both versions, when they are true.
**Migration**: component-inspector "Definition section".
