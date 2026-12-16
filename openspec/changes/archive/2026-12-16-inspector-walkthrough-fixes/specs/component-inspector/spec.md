## ADDED Requirements

### Requirement: Function values read as functions
A property whose value is a function SHALL be listed with type `function` and the value text `function <name>`, or `function` when it has no name, on every surface and in Copy; it SHALL NOT read `{}`.

#### Scenario: Named and anonymous functions [unit]
- **WHEN** the info of a component is read whose view-model holds `run` (a function named `run`) and `getApi` (an arrow function with no name)
- **THEN** the rows read `function run` and `function`, both with type `function`

#### Scenario: Aurelia 1 lazy resolver [e2e]
- **WHEN** `profile-card` is selected on the v1 fixture `/?profile`
- **THEN** the `getApi` row reads as a function, not `{}`

### Requirement: Pane links select in Elements
In the Elements pane with Follow Elements selection on, a component link SHALL select the component's host element in Elements through `inspect()`, and the pane SHALL follow the new `$0`. A component without a host element (containerless), every link while Follow Elements selection is off, and every link in the Sources pane SHALL show the component in the pane.

#### Scenario: Host revealed [unit]
- **WHEN** the Elements pane follows the selection and the user activates a child link whose host is an element
- **THEN** that host is revealed in Elements and the component is not selected in the pane directly

## MODIFIED Requirements

### Requirement: Definition section
The inspector SHALL show a "Definition" section, collapsed by default, between Slots and Template, read through the hook's `getDefinition(id)` from public definition fields only. Rows in order: Name, Aliases, Containerless, Shadow DOM (`open`, `closed`, `none`), Native <slot>, Capture, Registered resources (template resources count; names in the title) and Watches (count). No row SHALL be labelled "Dependencies".

#### Scenario: Aurelia 2 element [e2e]
- **WHEN** `shadow-card` is selected in the real DevTools panel and Definition is expanded
- **THEN** it shows "Name: shadow-card", "Containerless: No" and "Shadow DOM: open"

#### Scenario: Row label [unit]
- **WHEN** Definition renders for a component with two template resources
- **THEN** it has a "Registered resources" row reading 2 and no row labelled "Dependencies"

### Requirement: Definition section on Aurelia 1 and missing fields
Aurelia 1 SHALL read Name, Containerless and Shadow DOM from the behavior resource, Native <slot> of an element from the native `<slot>` elements left in its compiled template (emulated light DOM slots do not count), and Registered resources of an element from its own view resources (what it `<require>`s; none with only the global resources). Missing or empty fields, and element-only fields of attributes, SHALL show "–".

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note, Aliases –, Containerless Yes, Shadow DOM none, Native <slot> No, Registered resources 0, and – for Capture and Watches

#### Scenario: Aurelia 1 local resource [e2e]
- **WHEN** `service-scope` is selected on the Aurelia 1 fixture
- **THEN** Registered resources reads 1 and its title names `local-tag`

#### Scenario: Aurelia 1 dependencies from fakes [unit]
- **WHEN** `definitionInfo` reads a v1 element whose view resources hold a converter and differ from the global resources
- **THEN** `dependencies` lists the converter's name; with the global resources it is `[]`

### Requirement: Aurelia 1 definition aliases
On Aurelia 1, Internals › Definition SHALL list a custom attribute's aliases and SHALL show "–" for a custom element's; Registered resources SHALL count a `<require>`d aliased resource once.

#### Scenario: Attribute and element [unit]
- **WHEN** `definitionInfo` reads a v1 attribute controller whose behaviour has `aliases` `['hl']` and a v1 element controller
- **THEN** the attribute gives `['hl']` and the element `null`

#### Scenario: Aliased require counted once [unit]
- **WHEN** a v1 element's own view resources hold an attribute under `highlight` and `hl`
- **THEN** its Registered resources list `highlight` once

### Requirement: Header and Dependencies under the written name
The inspector header SHALL show a component with a `tag` as the tag with the registered name muted after it, and Aurelia 1 Definition Registered resources SHALL list a resource required under another name by that name, with the registered name in parentheses.

#### Scenario: Header [unit]
- **WHEN** the inspected component has `name` "user-card" and `tag` "person-card"
- **THEN** the header reads "person-card" with "(user-card)" muted after it

#### Scenario: Dependencies by used name [unit]
- **WHEN** a view's registry holds `person-card` for a behaviour with `elementName` `user-card`
- **THEN** Registered resources list "person-card (user-card)", and an aliased attribute is still listed once by its canonical name

#### Scenario: Header and Dependencies [e2e]
- **WHEN** the user selects the required element and then its requiring view on the Aurelia 1 fixture
- **THEN** the header reads "person-card (user-card)" and the view's Registered resources list `person-card (user-card)`

### Requirement: Owner links in the pane and without an owner
In the Elements pane and the Sources pane an owner link, a declaring-component link, a child link, a Data flow hop and a slot frame link, labelled "Select <name>", SHALL bring up that component as requirement "Pane links select in Elements" says. Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page. Select it again.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane with Follow Elements selection on and the user activates an owner link whose host is an element
- **THEN** the host of that owner is revealed in Elements, `selectComponentByKey` is not called and no open-panel message is sent

#### Scenario: Containerless target [unit]
- **WHEN** the same link targets a component whose host reveal answers `false`
- **THEN** `selectComponentByKey` is called with that component's id

#### Scenario: Follow off [unit]
- **WHEN** Follow Elements selection is off and the user activates an owner link in the Elements pane
- **THEN** no reveal is made and `selectComponentByKey` is called with that owner's id

#### Scenario: Sources pane [unit]
- **WHEN** the inspector renders in the Sources pane and the user activates an owner link
- **THEN** `selectComponentByKey` is called with that owner's id and no reveal is made

#### Scenario: Labels per surface [unit]
- **WHEN** the declared-in link renders in the Elements pane and in the panel
- **THEN** its `aria-label` is "Select app" in the pane and "Select app in Components" in the panel

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

#### Scenario: Owner link in Chrome [e2e]
- **WHEN** the user selects `user-card` in Elements and activates, on the v2 fixture, its container owner link "Select app" and, on the v1 fixture (whose containers name no owner), its Scope chain link "Select app view-model" in the pane
- **THEN** with Follow Elements selection on, `$0` is the host element of `app` and the pane's header names `app`; with it off, `$0` stays on `user-card`'s host and the pane's header names `app`
