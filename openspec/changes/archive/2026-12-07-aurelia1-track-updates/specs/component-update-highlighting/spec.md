## ADDED Requirements

### Requirement: Aurelia 1 update counting
On Aurelia 1, the hook SHALL find binding prototypes by walking `Object.getPrototypeOf` from the bindings in controllers' views (and template-controller views) until a prototype owns `updateTarget`, patch each once inside `try`, and count one update per `updateTarget` call while the owner component is attached. `call` SHALL NOT be counted separately.

#### Scenario: Patched once [unit]
- **WHEN** update tracking is enabled twice on Aurelia 1 fakes whose binding class has a mangled name
- **THEN** the prototype owning `updateTarget` is patched exactly once

#### Scenario: Only while attached [unit]
- **WHEN** a patched `updateTarget` runs for a binding whose owner has `isAttached` false, then true
- **THEN** only the second call is counted

#### Scenario: Counter click [e2e]
- **WHEN** Track updates is on and the user clicks Increment on the v1 fixture
- **THEN** `counter` flashes and its tree row shows a count badge

### Requirement: Aurelia 1 update owner
On Aurelia 1 an update SHALL count on the nearest custom-element controller whose view, or a template-controller view below it, holds the binding. A binding with no known owner SHALL cause one re-index on the next tree change and SHALL NOT be counted until it has an owner.

#### Scenario: Repeat view [unit]
- **WHEN** a binding inside a `repeat` view below `user-list` updates
- **THEN** the count is recorded on `user-list`

#### Scenario: Unknown binding [unit]
- **WHEN** a binding not in the owner map updates
- **THEN** nothing is counted and the next tree change re-indexes once

## MODIFIED Requirements

### Requirement: Update count hook contract
The hook SHALL expose `enableUpdateHighlight(on)`, `getUpdateCounts()`, `clearUpdateCounts()`, `getRecentUpdates(componentId)` and the read-only test seam `getUpdateFlashes()`, keyed by `aui-N` id. While enabled and streaming it SHALL push an `update-counts` event with the totals of the changed components at most once per animation frame. Counts of a component that leaves the tree SHALL be dropped.

#### Scenario: Counts pushed and pulled [unit]
- **WHEN** an owner updates three times in one frame with streaming on
- **THEN** one `update-counts` event carries `{ counts: { [id]: 3 } }` (plus `last`, see Last update in update counts) and `getUpdateCounts()` returns the same total

#### Scenario: Clear resets [unit]
- **WHEN** `clearUpdateCounts()` is called after updates
- **THEN** `getUpdateCounts()` returns `{}`

#### Scenario: Aurelia 1 [unit]
- **WHEN** `enableUpdateHighlight(true)` is called on a v1 page
- **THEN** it returns `{ enabled: true, status: 'ok' }` once the page has bindings

### Requirement: Update highlighting error states
When `enableUpdateHighlight` is missing or returns `{ error }`, the Settings page SHALL keep the checkbox checked and show a `.notice-error` with `role=alert` "Could not attach to bindings: <message>" and a Retry button that calls enable again, and tree count badges and `Clear counts` SHALL be hidden. Status `pending` SHALL show no error.

#### Scenario: Patch failure with Retry [unit]
- **WHEN** the debug host returns `{ error: 'boom' }` for enable
- **THEN** the dialog shows "Could not attach to bindings: boom" with Retry, and Retry calls enable again

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Settings page renders with `aureliaVersion === 1`
- **THEN** the "Track updates" checkbox is shown and there is no update error

### Requirement: Describe recent updates
`getRecentUpdates(componentId)` SHALL return the entries newest first as `{ t, target, expression }`: `target` is "text" for a text node, `<name>.<property>` for a child component's bindable and `<tag>.<property>` for an element; `expression` is the unparsed binding expression cut to 120 characters. On Aurelia 1 the target SHALL come from the binding's `targetProperty` and the expression from its `sourceExpression`.

#### Scenario: Description [unit]
- **WHEN** a content binding for `${value}` and a property binding `value.bind="user.name"` on an `input` update
- **THEN** the entries read `{ target: 'text', expression: 'value' }` and `{ target: 'input.value', expression: 'user.name' }`

#### Scenario: Aurelia 1 description [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` on a text node updates
- **THEN** the entry reads `{ target: 'text', expression: 'count' }`

### Requirement: Clear counts in place
The Components toolbar SHALL always show a "Clear counts" text button that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared". It SHALL be disabled while every count is 0, and while tracking is off with the title "Turn on Track updates in Settings to count updates". It SHALL never shorten to `×0`. This SHALL hold on Aurelia 1 and Aurelia 2.

#### Scenario: Tracking off [unit]
- **WHEN** tracking is off on an Aurelia 2 page
- **THEN** "Clear counts" is present and disabled with that title

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Components tab renders for a shell reporting Aurelia 1
- **THEN** "Clear counts" is present

### Requirement: Alt+U toggles Track updates
Alt+U (`event.code === 'KeyU'` with Alt, without Ctrl, Meta or Shift) anywhere in the visible panel or pane SHALL toggle the setting and announce "Track updates on" or "Track updates off", on Aurelia 1 and Aurelia 2.

#### Scenario: Toggle [unit]
- **WHEN** the shell receives keydown `KeyU` with Alt, then with Alt+Ctrl
- **THEN** the setting flips once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1 and receives Alt+U
- **THEN** the setting flips and "Track updates on" is announced
