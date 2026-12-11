## ADDED Requirements

### Requirement: Console formatter for view-models
While the hook is in the page it SHALL add one entry to `window.devtoolsFormatters`, after the page's own entries and only once. For a component view-model the hook has listed, on Aurelia 1 and Aurelia 2, the entry SHALL give the header `<ClassName> <tag>` and a body of the bindables first, then the other own properties without Aurelia internals, at most 100 rows, then a `$controller` row. An accessor Aurelia did not install SHALL show `(getter)` and SHALL NOT be called.

#### Scenario: Header [unit]
- **WHEN** `header` is called with a listed `user-card` view-model of class `UserCard`
- **THEN** it returns JsonML that reads `UserCard <user-card>`

#### Scenario: Body order and internals [unit]
- **WHEN** `body` is called with a view-model that has the bindable `user`, a field `count`, `$controller` and `$observers`
- **THEN** the rows are `user`, `count`, then `$controller`, and `$observers` is not listed

#### Scenario: User getter [unit]
- **WHEN** the view-model has an accessor the app defined and an accessor Aurelia installed for an observed property
- **THEN** the app's accessor shows `(getter)` and is not called, and the observed property shows its value

#### Scenario: Page formatters kept [unit]
- **WHEN** the page set `window.devtoolsFormatters` to one entry and the hook installs twice
- **THEN** the array holds the page's entry first and one Aurelia entry

#### Scenario: Formatter in the page [e2e]
- **WHEN** the user selects `user-card` in the panel on either fixture
- **THEN** the Aurelia entry's `header($au0)` names `<user-card>` and its `body($au0)` holds the bindable `name` with its value

### Requirement: Console formatter is safe for other objects
For any object that is not a listed view-model, the formatter SHALL return `null` after one map lookup, without reading a property of the object, and no entry function SHALL throw into the Console.

#### Scenario: Other objects [unit]
- **WHEN** `header` is called with a plain object, a Proxy whose traps throw, `null`, a number and a DOM node
- **THEN** each call returns `null` and no trap or getter is called

#### Scenario: Removed during a leak check [unit]
- **WHEN** `header` is called with a removed component's view-model during a leak check's second trip
- **THEN** it returns `null`
