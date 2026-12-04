# component-source-navigation Specification

## Purpose

Defines the inspector header's Reveal in Elements and Open in Sources actions: the id-based eval contracts, result and error handling, and when each action is available.

## Requirements

### Requirement: Reveal in Elements
The inspector header SHALL offer "Reveal in Elements" (`[<>]`, title "Reveal the host element in the Elements panel (Alt+E)", aria-label "Reveal in Elements panel") on both surfaces. Activating it SHALL evaluate in the inspected page an expression that calls `inspect(hook.getComponentHost(id))`. The same expression SHALL be used for every component kind and for double-clicking a panel tree row. A single click on a tree row SHALL only select it and SHALL NOT switch to the Elements panel.

#### Scenario: Works for every component kind
- **WHEN** reveal is invoked for a containerless component
- **THEN** the same expression is used (the hook resolves the first rendered element)

#### Scenario: Double click reuses Reveal
- **WHEN** a component row in the panel tree is double-clicked
- **THEN** the row is selected and `debugHost.revealInElements(id)` is called once with that id, with no `highlight(null)`, whatever the follow-selection setting; a single click selects without calling it

### Requirement: Id-based eval contract
Reveal and Open evals SHALL embed the component id with `JSON.stringify`, be wrapped in `try`, and return a `SourceNavResult = boolean | HookCallError`: `true` when inspected, `false` when the hook has no host or type, and a `HookCallError` (`{ error: string }`, the `aurelia-panel-shell` type) on exception. The UI SHALL detect errors only with `isHookCallError`. The `findElementByComponentInfo`-based reveal path SHALL be removed.

#### Scenario: Reveal eval string is id-based
- **WHEN** a unit test calls reveal for id `aui-4` on `SidebarDebugHost` with a mocked `chrome.devtools.inspectedWindow.eval`
- **THEN** the evaluated string contains `getComponentHost("aui-4")` and `inspect(`, and does not contain `findElementByComponentInfo`

### Requirement: Open in Sources
The inspector header SHALL offer "Open in Sources" (`[{}]`, title "Open the component class in Sources (Alt+O)", aria-label "Open component class in Sources panel"). Activating it SHALL evaluate an expression that calls `inspect(hook.getComponentType(id))`, where the type is the component's `definition.Type`, so DevTools opens the class source.

#### Scenario: Open eval string uses getComponentType
- **WHEN** a unit test calls open-in-sources for id `aui-4`
- **THEN** the evaluated string contains `getComponentType("aui-4")` and `inspect(`

#### Scenario: Hook exposes getComponentType
- **WHEN** a Playwright test injects the hook on the fixture and evaluates `typeof hook.getComponentType(id)` for a fixture component
- **THEN** the result is `"function"`

#### Scenario: Lands on the original file (CDP e2e)
- **GIVEN** the fixture ships source maps
- **WHEN** Open in Sources is activated on `user-card` in the Components inspector of the real DevTools panel
- **THEN** Sources shows `user-card.ts`, never the bundle or `@aurelia/*`

### Requirement: Scroll into view
The inspector `⋯` menu SHALL offer "Scroll into view" (no shortcut) on both surfaces, for Aurelia 1 and 2. It SHALL call the hook's `scrollComponentIntoView(id)`, which calls `scrollIntoView({ block: 'nearest', inline: 'nearest' })` on the element `getComponentHost(id)` resolves (the host, or the first rendered element for containerless components and template controllers) and returns `true`, or returns `false` when there is no element. It follows the same in-flight, unavailable (detached) and error rules as Reveal, with the error "Could not scroll into view". Hover highlighting SHALL still never scroll the page.

#### Scenario: Containerless component scrolled into view [e2e]
- **WHEN** the page is scrolled past `plain-note` and the user picks Scroll into view for it in the real DevTools panel, on Aurelia 2 and on Aurelia 1
- **THEN** its span is inside the viewport

#### Scenario: Nothing rendered [unit]
- **WHEN** the component renders no element
- **THEN** the hook returns `false` and the inspector shows "Could not scroll into view"

### Requirement: Navigation errors
A result of `false` or a `HookCallError` (per `isHookCallError`) from Reveal or Open SHALL render an inline `.notice-error` (`role=alert`) under the inspector header with a message naming the action. The notice SHALL clear on the next selection.

#### Scenario: False result shows an error
- **WHEN** the mocked eval returns `false` for Open in Sources
- **THEN** a `.notice-error` with `role=alert` containing "Could not open in Sources" is rendered, and it is gone after selecting another component

#### Scenario: Error object shows its message
- **WHEN** the mocked eval returns `{ error: "boom" }` for Reveal
- **THEN** the notice text contains "boom"

### Requirement: In-flight and pre-eval behaviour
While a Reveal or Open eval is in flight the button SHALL have `aria-disabled="true"` and ignore further activation. Before evaluating, the UI SHALL clear any highlight.

#### Scenario: Double activation
- **WHEN** the button is clicked twice before the first eval callback runs
- **THEN** only one eval is sent, preceded by `highlight(null)`

### Requirement: Unavailable actions stay focusable
Unavailable actions SHALL use `aria-disabled="true"` (not `disabled`) so they stay focusable with a reason in the title, and activating them (click or shortcut) SHALL send no eval. For a stale (detached) component both buttons are unavailable.

#### Scenario: Keyboard shortcut respects availability
- **WHEN** Alt+O is pressed while `[{}]` is `aria-disabled`
- **THEN** no eval is sent

### Requirement: Aurelia 1 availability
For Aurelia 1 components, or a hook without `getComponentType`, Open in Sources SHALL be unavailable with the title "Not supported in Aurelia 1". Reveal in Elements SHALL keep working for v1 custom elements that have a host element (see `component-overlay` "Aurelia 1 custom elements").

#### Scenario: Aurelia 1 component
- **WHEN** the selected component is from an Aurelia 1 app
- **THEN** `[{}]` has `aria-disabled="true"` and remains focusable, and `[<>]` is enabled

### Requirement: Narrow layout menu
In narrow layouts (panel under 400px, sidebar at 200px) both actions SHALL be reached only through the always-present `role=menu` overflow under `[⋯]` with `menuitem` entries; Escape closes it and returns focus to `[⋯]`.

#### Scenario: Narrow sidebar
- **WHEN** the inspector is rendered at 200px width
- **THEN** Reveal in Elements and Open in Sources are `menuitem`s in the `[⋯]` menu
