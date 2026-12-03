## MODIFIED Requirements

### Requirement: Inspector sections
The inspector SHALL keep today's component sections (Bindables, Properties, Context, Controller, Custom attributes, Lifecycle, Computed, Reactivity, Dependencies, Route, Slots, Template, Evaluate) with their `aria-expanded` headers, counts, editing and expression evaluation, and SHALL render all key/value lists through `<property-list>`. The Reactivity section lists dependencies, not values, and renders through `<tree-view>` instead.

#### Scenario: Section toggle
- **WHEN** the user focuses a section header in the inspector and presses Space
- **THEN** the section body becomes visible and the header has `aria-expanded="true"`

#### Scenario: Existing inspector unit tests
- **WHEN** the unit suite runs
- **THEN** the inspector behaviors previously covered in `sidebar-app.spec.ts` pass against the inspector element

#### Scenario: Reactivity header is present
- **WHEN** any component is selected on either surface
- **THEN** a section header with `data-section="reactivity"` and the text "Reactivity" exists inside `inspector-view`
