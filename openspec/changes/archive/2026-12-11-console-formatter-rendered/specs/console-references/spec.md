## MODIFIED Requirements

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

#### Scenario: Rendered in the Console [e2e]
- **WHEN** Chrome's "Enable custom formatters" is on, the user selects `user-card` in the panel on either fixture, and the page logs `$au0`
- **THEN** the Console shows the header `UserCard <user-card>`, and expanding it lists `name` first and `$controller` last

#### Scenario: Plain object unchanged [e2e]
- **WHEN** with the setting on the page logs a plain object next to the view-model on the v2 fixture
- **THEN** the plain object renders as Chrome's own, without an Aurelia header
