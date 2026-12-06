## ADDED Requirements

### Requirement: Template binding targets and modes
Each binding row in the Template section SHALL name the binding's real target and SHALL NOT show `unknown`: the target property, `class.<name>` or `style.<name>`, the event name for listeners, `text` for a `${…}` content binding, `ref`, and otherwise the binding class name without `Binding`, lowercased, or `binding`.

#### Scenario: Content binding [unit]
- **WHEN** `user-card` renders `${email}` in a text node
- **THEN** its binding row shows kind `${}`, target `text`, mode `toView` and expression `email`

#### Scenario: Fixture has no unknown targets [e2e]
- **WHEN** the template snapshot of every fixture component is read on the dev and production builds
- **THEN** no binding target is `unknown`

### Requirement: Binding mode words in the inspector
The Template mode column and the Bindables rows of bound bindables SHALL read `oneTime`, `toView`, `fromView` or `twoWay` with the titles of the data flow chains; listener rows SHALL read "event" with the title "event → handler".

#### Scenario: fromView is not twoWay [e2e]
- **WHEN** a component's template has `value.from-view="x"` on a child bindable
- **THEN** the Template row shows `fromView`

## REMOVED Requirements

### Requirement: Template binding targets
**Reason**: Replaced by "Template binding targets and modes" (Aurelia mode names instead of arrows).
**Migration**: None.
