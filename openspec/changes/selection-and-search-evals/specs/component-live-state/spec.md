## ADDED Requirements

### Requirement: Watch before the fallback poll
On selection the shell SHALL ask the hook to watch the component first, and SHALL install the legacy property watchers and start the fallback poll only when the watch answers false. On Aurelia 2 a selection SHALL make no `attachPropertyWatchers` or `detachPropertyWatchers` call.

#### Scenario: Aurelia 2 selection [unit]
- **WHEN** a v2 component is selected and `watchComponent` answers true
- **THEN** no `attachPropertyWatchers` and no `detachPropertyWatchers` eval is made

#### Scenario: Aurelia 1 selection [unit]
- **WHEN** a component is selected and `watchComponent` answers false
- **THEN** the legacy watchers are installed and the 500 ms poll runs

### Requirement: Bounded property values
Property values sent to the inspector by the watchers, the property snapshot and Evaluate SHALL be copied with the same bounds as the Timeline: depth 5, 30 keys per object, 50 items per array, cycles marked. Copying SHALL NOT throw for cyclic or very large values.

#### Scenario: Large and cyclic values [unit]
- **WHEN** a selected component's property changes to a 10 000-item array or to a cyclic object
- **THEN** the pushed value holds 50 items with the more mark, or the cycle mark, and no error is raised
