## MODIFIED Requirements

### Requirement: Config section
The route detail SHALL show a read-only Config section after the Route section, as a list of names and plain values (no quotes), with the settings that differ from the router's defaults plus `id`, `redirectTo` and `fallback` when the snapshot carries them. With nothing to list and no read error the section SHALL NOT be rendered. For a redirect route, the Route section SHALL omit the `component` row.

#### Scenario: Config of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e), whose settings are all defaults
- **THEN** there is no region "Config"

#### Scenario: Config of a redirect
- **WHEN** the user selects `old-users`
- **THEN** the region "Config" contains `redirectTo` with `users/1` and no `viewport` row, and the region "Route" has no `component` row

## ADDED Requirements

### Requirement: Router config defaults
The defaults left out of Config SHALL be, on Aurelia 2, `viewport` default, `transitionPlan` replace, `caseSensitive` false and `nav` true, and on Aurelia 1, `viewport` default, `transitionPlan` no-change, `caseSensitive` false and `nav` false.

#### Scenario: Aurelia 1 nav [unit]
- **WHEN** an Aurelia 1 route has `nav: true` and otherwise defaults
- **THEN** Config lists only `nav` with the value `true`

#### Scenario: Aurelia 2 transition plan [unit]
- **WHEN** an Aurelia 2 route has `transitionPlan: 'invoke-lifecycles'` and otherwise defaults
- **THEN** Config lists only `transitionPlan` with the value `invoke-lifecycles`
