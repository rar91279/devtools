## MODIFIED Requirements

### Requirement: Unobserved and unsupported properties
The hook SHALL NOT create observers. It SHALL use `$observers` on Aurelia 2 and `__observers__` on Aurelia 1. When the property's observer is missing or has no `subscribe` function, `setPropertyWatch` SHALL return `{ error }` and leave the view-model untouched. For an unknown instance id it SHALL return `{ error }`.

#### Scenario: Property not observed
- **WHEN** `setPropertyWatch` is called for a plain field that no binding reads
- **THEN** it returns `{ error: '<prop> is not observed yet' }` and `Object.getOwnPropertyDescriptor(vm, prop)` is unchanged (still a data property)

#### Scenario: Detached or unknown instance
- **WHEN** the instance id no longer resolves to an active controller
- **THEN** the call returns `{ error: 'This component is no longer on the page.' }`

### Requirement: Cleanup on detach
When a watched component detaches, the hook SHALL remove its watch subscriptions. It does so on the `tree-changed` diff that lists the component's id as removed. The subscriber itself also unsubscribes, without logging or pausing, once the controller is no longer active.

#### Scenario: Detached component stops logging
- **WHEN** a watched component is removed by an `if.bind` turning false and code later writes the property on the old view-model
- **THEN** nothing is logged, the page does not pause, and the observer holds no subscriber from the hook

#### Scenario: Removed id clears state
- **WHEN** `tree-changed` lists a watched component's id under `removed`
- **THEN** a later `setPropertyWatch` for that id returns `{ error: 'This component is no longer on the page.' }`

### Requirement: Watch interaction and hook reconciliation
Choosing "Log changes to console" or "Pause when it changes" (or pressing W or B) SHALL switch the state and the badge at once, call `setPropertyWatch` through the debug host with the full `{ log, break }` pair, and then take the hook's returned state as final. On success the shell's polite live region SHALL announce the change.

#### Scenario: Optimistic then confirmed
- **WHEN** the user chooses "Log changes to console" for `value` and the host resolves `{ log: true, break: false }`
- **THEN** the row shows "logs changes" immediately and keeps it, and the live region reads "Watching counter.value. Changes are logged in the page console."

#### Scenario: Other announcements
- **WHEN** Break is turned on, Watch is turned off, and Break is turned off, each confirmed by the host
- **THEN** the live region reads "Pause when it changes set for counter.value.", "Stopped watching counter.value." and "Pause when it changes removed from counter.value." in turn

### Requirement: Detached watch
When the inspected component becomes stale (detached), the badges, the watch menu items and the watched counts SHALL disappear. The live region SHALL announce "Stopped N watches on <name>: it is no longer on the page." once when N > 0.

#### Scenario: Component detaches while watched
- **WHEN** a component with two active watches is removed from the page
- **THEN** the inspector shows the detached header, no row has a badge, and the live region reads "Stopped 2 watches on <name>: it is no longer on the page."

### Requirement: Reload is no detach
While the panel looks for the selected component on the reloaded page, the "Stopped N watches on <name>: it is no longer on the page." message SHALL NOT be announced. When a watch is set again on the selected component, the inspector SHALL read that component again.

#### Scenario: Looking for the component [unit]
- **WHEN** the selected component has two watches and the page reloads
- **THEN** the badges hide while it is looked for and nothing about stopped watches is announced

#### Scenario: Badge after the restore [unit]
- **WHEN** the watch is set again after the selected component was read
- **THEN** the component is read once more, so its row shows the badge
