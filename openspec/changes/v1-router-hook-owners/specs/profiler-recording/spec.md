## ADDED Requirements

### Requirement: Aurelia 1 router hooks before the controller
While profiling an Aurelia 1 page, a `router-hook` span of a routed view-model whose controller does not exist yet SHALL be named after the view-model's element name, else its class name in kebab case, and SHALL get the controller's component id when that controller binds. The routed view-models SHALL be reached through one wrap of `CompositionEngine.prototype.ensureViewModel`, restored on stop.

#### Scenario: Activate before bind [unit]
- **WHEN** a v1 navigation to `/users/1` runs `UserDetail.activate` before its controller's `bind`, while recording
- **THEN** the `router-hook` span `activate` names `user-detail`, and after `bind` it carries that controller's `componentId`

#### Scenario: Restore [unit]
- **WHEN** profiling stops
- **THEN** `CompositionEngine.prototype.ensureViewModel` is the original again

#### Scenario: Fixture [e2e]
- **WHEN** the Profiler records a navigation to `/users/1` on the Aurelia 1 fixture
- **THEN** the `activate` router-hook row names `user-detail`
