## ADDED Requirements

### Requirement: BigInt, Symbol and non-finite values are read
A component read SHALL send BigInt, Symbol, NaN, Infinity and -Infinity values as their previews (`10n`, `Symbol(busy)`, `NaN`, `Infinity`, `-Infinity`) with their type, at the top level and nested, so the inspector shows them and the read never fails with "Object couldn't be returned by value".

#### Scenario: Top-level values [unit]
- **WHEN** a component has `total = 10n`, `status = Symbol('busy')` and `progress = NaN`
- **THEN** the debug infos carry the values `'10n'`, `'Symbol(busy)'` and `'NaN'` with the types `bigint`, `symbol` and `number`

#### Scenario: Real DevTools answer [e2e]
- **WHEN** the panel evaluates `({a:1n})` and `({a:NaN})` through `chrome.devtools.inspectedWindow.eval` in real headless DevTools
- **THEN** the recorded answers match the design Results, and selecting a fixture component with a BigInt property shows its row with `10n`

### Requirement: Watch owners per surface
A live watch SHALL be owned per surface, named by the extension page that asks (`/panel.html`, `/sidebar.html`, `/sources.html`): watching an id adds the owner and subscribes only for the first owner; unwatching removes the owner and unsubscribes only when no owner is left. A call without an owner SHALL use the owner `default`. A component the leak check finds removed SHALL drop every owner.

#### Scenario: Panel and Elements pane watch the same component [unit]
- **GIVEN** the panel and the Elements pane both watch `aui-3`
- **WHEN** the panel unwatches `aui-3` and the component's observer then reports a change
- **THEN** one `property-changed` event is emitted for the Elements pane, and each observer's `unsubscribe` is called only after the Elements pane unwatches too

#### Scenario: Elements pane after the panel moves on [e2e]
- **GIVEN** real headless DevTools with the Elements pane showing `counter`
- **WHEN** the panel selects `counter`, then `app`, the Elements panel is shown again and the page sets `value` to 42 and then 43
- **THEN** the pane shows 42 and then 43 on Aurelia 1 and 2
