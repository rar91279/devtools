## MODIFIED Requirements

### Requirement: Definition section on Aurelia 1 and missing fields
Aurelia 1 SHALL read Name, Containerless and Shadow DOM from the behavior resource, Native <slot> of an element from the native `<slot>` elements left in its compiled template (its view factory's template; the emulated light DOM slots are replaced by anchors and do not count), and Dependencies of an element from its own view resources (the elements, attributes, value converters and binding behaviours it `<require>`s; none when it uses only the global resources). Missing or empty fields, and element-only fields of attributes, SHALL show "–".

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note, Aliases –, Containerless Yes, Shadow DOM none, Native <slot> No, Dependencies 0, and – for Capture and Watches

#### Scenario: Aurelia 1 local resource [e2e]
- **WHEN** `service-scope` is selected on the Aurelia 1 fixture
- **THEN** Dependencies reads 1 and its title names `local-tag`

#### Scenario: Aurelia 1 dependencies from fakes [unit]
- **WHEN** `definitionInfo` reads a v1 element whose view resources hold a converter and differ from the global resources
- **THEN** `dependencies` lists the converter's name; with the global resources it is `[]`

## ADDED Requirements

### Requirement: Aurelia 1 Template section tags
The Template section SHALL show the "containerless" and shadow DOM tags of an Aurelia 1 element as it does on Aurelia 2, from the same definition reading the Definition section uses. A template with such tags and no bindings SHALL still show the section.

#### Scenario: Containerless and shadow DOM on Aurelia 1 [e2e]
- **WHEN** `plain-note` and then `shadow-card` are selected on the Aurelia 1 fixture
- **THEN** `plain-note`'s Template shows "containerless" and `shadow-card`'s shows "open shadow DOM", although `shadow-card`'s template has no bindings

#### Scenario: Template snapshot [unit]
- **WHEN** the template snapshot is read for a v1 containerless element and a v1 shadow-DOM element
- **THEN** the first has `isContainerless: true` and the second `shadowMode: 'open'`
