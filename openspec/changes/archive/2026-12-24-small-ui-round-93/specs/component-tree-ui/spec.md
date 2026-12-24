## ADDED Requirements

### Requirement: Host tag on attribute rows
A custom attribute row in the component tree SHALL read `<host tag>[<attribute name>]`, for example `a[load]`, on Aurelia 1 and Aurelia 2. Template controllers SHALL keep their label. Search SHALL find the row by the attribute name alone and by the shown text. Stars and the selection after a reload SHALL keep using the attribute name. Without a known host tag the row SHALL show the attribute name.

#### Scenario: Attribute on a link [unit]
- **WHEN** the tree holds the attribute `load` on an `a` element
- **THEN** its row reads `a[load]`, and the searches `load` and `a[load]` both find it

#### Scenario: Template controller [unit]
- **WHEN** the tree holds an `if`
- **THEN** its row has no brackets

#### Scenario: Both fixtures [e2e]
- **WHEN** the tree is shown on both fixtures
- **THEN** each custom attribute row names the tag it stands on in the template
