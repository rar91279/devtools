## ADDED Requirements

### Requirement: Framework resources by registered name
On Aurelia 2 a resource SHALL count as framework when its class name is a known Aurelia class or interface name, or when its kind and registered name are one Aurelia 2 itself registers. The length of a class name SHALL NOT decide it. An app resource registered with a framework kind and name SHALL count as framework.

#### Scenario: Short app class [unit]
- **WHEN** a custom element class named `e` is registered as `my-card`
- **THEN** its row is not framework

#### Scenario: Short framework class [unit]
- **WHEN** a custom attribute class named `t` is registered as `if`
- **THEN** its row is framework

#### Scenario: Minified production build [e2e]
- **WHEN** the Resources tab reads the v2 production build
- **THEN** `user-card` is listed with Framework off and `if` only with Framework on
