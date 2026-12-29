## ADDED Requirements

### Requirement: Aurelia 1 view caches are no leaks
On Aurelia 1 a removed component SHALL count as kept for reuse when it stands in a view that waits in the cache of its view factory (`view-cache` on a template or on a `repeat`), or in the default content of a slot in a hidden cached `if`, also when that content is never shown. When a listener, message, interval or signal of the component in a view cache is still there, it SHALL be reported as leaked with that reason.

#### Scenario: Layout with view-cache [unit]
- **WHEN** a layout with `view-cache="*"` and its page left the page and wait in the cache
- **THEN** both are counted under "Kept for reuse by Aurelia" and none is listed as a leak

#### Scenario: Rows of a repeat with view-cache [unit]
- **WHEN** the rows of a `repeat` with `view-cache="*"` were removed
- **THEN** the components in them are counted as kept

#### Scenario: Slot that hands its content on [unit]
- **WHEN** the default content of a plain slot directly in another component stands in a hidden cached `if`
- **THEN** its components are counted as kept

#### Scenario: Listener left behind [unit]
- **WHEN** a component in a cached layout did not remove its window listener
- **THEN** it is reported with the listener as the reason

#### Scenario: Planted leak [unit]
- **WHEN** a removed component is held by a global array and its view is in no cache
- **THEN** it is reported as before

#### Scenario: Cached layout in Chrome [e2e]
- **WHEN** the leak check runs over two pages of the Aurelia 1 fixture that share a layout with `view-cache`
- **THEN** no component is listed as leaked
