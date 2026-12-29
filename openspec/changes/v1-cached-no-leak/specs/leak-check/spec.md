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

## MODIFIED Requirements

### Requirement: Kept, footer and next steps
The results SHALL then show a collapsed disclosure "Kept for reuse by Aurelia (<n>)" with "These are expected: cached views and reused route components.", and always "Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element." "Start again" SHALL return to step 1 and "Close" SHALL bring the table back.

#### Scenario: Kept collapsed [unit]
- **WHEN** a report has two kept components
- **THEN** "Kept for reuse by Aurelia (2)" has `aria-expanded="false"`

### Requirement: Aurelia 1 kept for reuse
On Aurelia 1 a removed component still in memory SHALL count as kept for reuse when its view is held by an `if`/`else` of the app that caches its view, also when a hidden or cached view holds that `if`, or by the router's current view ports.

#### Scenario: Cached if [unit]
- **WHEN** a removed v1 component's view is the cached view of a bound `if`
- **THEN** it is counted under "Kept for reuse by Aurelia" and not listed as a leak

#### Scenario: Cached if in a layout page or a dialog [unit]
- **WHEN** that `if` stands in the page of a router layout or in an open dialog
- **THEN** the component is counted as kept for reuse too

#### Scenario: If inside a hidden view [unit]
- **WHEN** an `if` hid its component before the `if` or cached row around it was hidden
- **THEN** the component is counted as kept for reuse too
