## ADDED Requirements

### Requirement: Aurelia 1 lifecycle errors
On Aurelia 1 the hook SHALL wrap `bind`, `attached`, `detached` and `unbind` of the v1 `Controller.prototype` once, whatever Timeline layers are on, record a custom element's throw with the component id and element name, and rethrow the same error. This adds a `lifecycle` source on Aurelia 1 to "Error sources".

#### Scenario: Aurelia 1 attached throws [unit]
- **GIVEN** a v1 custom element `failing-panel` whose `attached` throws
- **WHEN** its controller's `attached` runs
- **THEN** one entry with source `lifecycle`, the component id and the name `failing-panel` is recorded, and the same error object is thrown to the caller

#### Scenario: Aurelia 1 custom attribute [unit]
- **WHEN** a v1 custom attribute's `bind` throws
- **THEN** no `lifecycle` entry is recorded and the error is rethrown

#### Scenario: Aurelia 1 fixture [e2e]
- **WHEN** the Timeline records Errors on the v1 fixture and the user presses "Throw in attached"
- **THEN** exactly one Errors row "Fixture attached failure" naming `failing-panel` is shown
