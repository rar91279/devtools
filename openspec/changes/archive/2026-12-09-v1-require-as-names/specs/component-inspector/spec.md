## ADDED Requirements

### Requirement: Header and Dependencies under the written name
The inspector header SHALL show a component with a `tag` as the tag with the registered name muted after it, and Aurelia 1 Definition Dependencies SHALL list a resource required under another name by that name, with the registered name in parentheses.

#### Scenario: Header [unit]
- **WHEN** the inspected component has `name` "user-card" and `tag` "person-card"
- **THEN** the header reads "person-card" with "(user-card)" muted after it

#### Scenario: Dependencies by used name [unit]
- **WHEN** a view's registry holds `person-card` for a behaviour with `elementName` `user-card`
- **THEN** Dependencies list "person-card (user-card)", and an aliased attribute is still listed once by its canonical name

#### Scenario: Header and Dependencies [e2e]
- **WHEN** the user selects the required element and then its requiring view on the Aurelia 1 fixture
- **THEN** the header reads "person-card (user-card)" and the view's Dependencies list `person-card (user-card)`
