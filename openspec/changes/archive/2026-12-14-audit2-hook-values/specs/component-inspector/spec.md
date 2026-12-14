## ADDED Requirements

### Requirement: Bindings are recognised by shape
The hook SHALL treat a value as a binding only when it is an Aurelia 2 binding instruction (`from`, `to`, `mode` and a string `type`), or has an AST (`ast` or `sourceExpression`) together with a bind method or a target, or its class name contains "binding" and it has an AST or a bind method. Other objects SHALL show their properties.

#### Scenario: Look-alikes are not bindings [unit]
- **WHEN** `{ from: 'a', to: 'b' }` and an instance of `class KeyBindingService {}` are checked
- **THEN** neither is a binding

#### Scenario: Real bindings [unit]
- **WHEN** an Aurelia 2 `PropertyBinding` double with `ast` and `updateTarget`, an Aurelia 1 `Binding` double with `sourceExpression` and `updateTarget`, and an Aurelia 2 instruction `{ from, to, mode: 2, type: 'rg' }` are checked
- **THEN** all three are bindings

### Requirement: Aurelia 2 template expression hints
The Template section SHALL read an Aurelia 2 controller's bindings from `controller.bindings` and an Aurelia 1 controller's from its view, and SHALL NOT read `view` or `$view` from the view-model.

#### Scenario: Aurelia 2 interpolation [unit]
- **WHEN** the Template rows of an Aurelia 2 component with `${firstName}` in its view are read
- **THEN** that row has the expression hint `firstName`

#### Scenario: No view-model getter [unit]
- **WHEN** the view-model has a `view` getter that counts its calls
- **THEN** reading the Template rows does not call it
