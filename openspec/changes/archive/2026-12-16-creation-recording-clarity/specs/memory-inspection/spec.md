## MODIFIED Requirements

### Requirement: Creation sampling in the hook
`startCreations()` SHALL count every Aurelia component, view, binding and subscription creation per kind and keep the trimmed JS stack of the 1st, 11th, 21st … creation per kind (1 in 10, starting with the first), merged by kind and stack text with a count, until `stopCreations()`; `getCreations()` SHALL return the totals, the stacks, `capped` and the kinds whose creation point was not found. Aurelia 1 and Aurelia 2.

#### Scenario: Ten bindings sampled once [unit]
- **WHEN** recording is on and a component creates 20 bindings from one call site
- **THEN** `totals.binding` is 20 and one `binding` stack has `count` 2

#### Scenario: First creation sampled [unit]
- **WHEN** recording is on and 4 views are created
- **THEN** `totals.view` is 4 and the `view` stacks' counts sum to 1

#### Scenario: Aurelia 1 kinds [unit]
- **WHEN** recording is on in an Aurelia 1 fake app that composes a component with a view, bindings and a subscription
- **THEN** `totals` counts each kind and no kind is listed in `unavailable`
