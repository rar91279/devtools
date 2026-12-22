## ADDED Requirements

### Requirement: Converter caller owner under a viewport
While the Timeline records, a value converter call from a binding that the tree walk does not reach, such as a binding of a routed component under `au-viewport`, SHALL still name its component. The owner SHALL come from the binding's own controller, without a new tree walk. Aurelia 2.

#### Scenario: Routed component [unit]
- **GIVEN** `home-page` is rendered under `au-viewport`, and the owner index was built from a walk that does not reach it
- **WHEN** a binding of `home-page` calls `probeLocale` while recording
- **THEN** the call names `home-page` with its component id

#### Scenario: Routed component in Chrome [e2e]
- **WHEN** the user records, uses the home page and opens `probeLocale` in Resources on the Aurelia 2 fixture
- **THEN** the caller row links to `home-page`

### Requirement: Aurelia 1 converter owner index on demand
While recording, the Aurelia 1 converter owner index SHALL be rebuilt only on the first lookup miss after a tree change, not on every tree change.

#### Scenario: Tree changes without calls [unit]
- **WHEN** three tree changes arrive while recording and no converter is called
- **THEN** the index is not rebuilt; the next call rebuilds it once
