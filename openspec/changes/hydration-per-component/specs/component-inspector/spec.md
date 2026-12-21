## ADDED Requirements

### Requirement: Server HTML row on hydrated apps
In an app started with `Aurelia.hydrate()`, the Definition section SHALL show a "Server HTML" row after Shadow DOM for a custom element: "Adopted" when its controller took over server HTML (it has an `ssrScope`), else "Rendered in the browser". Apps without hydration and Aurelia 1 SHALL show no such row.

#### Scenario: Adopted child [unit]
- **WHEN** the definition of a hydrated app's custom element whose controller has an `ssrScope` is read
- **THEN** the answer has `ssr: 'adopted'` and the row reads "Server HTML: Adopted"

#### Scenario: Client element [unit]
- **WHEN** the definition of a custom element without `ssrScope` in a hydrated app is read
- **THEN** the row reads "Server HTML: Rendered in the browser"

#### Scenario: Not hydrated [unit]
- **WHEN** the definition of an element in an app started with `start()` is read
- **THEN** the answer has no `ssr` field and there is no Server HTML row

#### Scenario: Hydrated child in Chrome [e2e]
- **WHEN** `ssr-child` is selected on the hydrate fixture page and Definition is expanded
- **THEN** it shows "Server HTML: Adopted"
