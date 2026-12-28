# console-references Specification

## Purpose

Gives developers live page objects in the browser Console from the extension: `$au0..$au4` for recently selected components, and "Log to console" for components and inspected values in the Aurelia panel and the Elements sidebar.

## Requirements

### Requirement: Recent selections as page globals
The page SHALL expose `$au0`..`$au4` on `window` as the view-models of the last five components selected in the Aurelia panel or the Elements sidebar, most recent first. A selection counts when the selected component changes in either surface: by tree, keyboard, picker, Elements `$0`, breadcrumb or cross-tab select.

#### Scenario: Two selections fill two slots
- **GIVEN** the fixture app is inspected through real DevTools
- **WHEN** the user selects `counter` in the panel tree and then `app`
- **THEN** in the page `$au0.constructor.name` is the `app` class and `$au1.constructor.name` is the `counter` class

#### Scenario: Elements sidebar selection feeds the same slots
- **GIVEN** the fixture app is inspected through real DevTools
- **WHEN** the user selects the `counter` host element in the Elements panel
- **THEN** `$au0` in the page is the `counter` view-model

#### Scenario: Slots are view-models, not controllers
- **WHEN** a component is selected
- **THEN** `$au0` is the object the component's template binds to, so `$au0.count` reads the counter's `count`

#### Scenario: Refreshing the same selection does not reorder
- **GIVEN** `counter` is `$au1` and `app` is `$au0`
- **WHEN** the inspector refreshes `app` or the tree snapshot reloads
- **THEN** the slots are unchanged

### Requirement: Re-selection and capacity
Selecting a component that already holds a slot SHALL move it to `$au0` and remove its older slot. The list SHALL hold at most five components. The oldest one drops off when a sixth is selected.

#### Scenario: Re-select moves to front without duplicate
- **GIVEN** `$au0` is `app` and `$au1` is `counter`
- **WHEN** the user selects `counter` again
- **THEN** `$au0` is `counter`, `$au1` is `app`, and `$au2` is `undefined`

#### Scenario: Capacity is five
- **WHEN** six different components are selected in turn
- **THEN** `$au0`..`$au4` hold the last five, most recent first, and the first one selected is in no slot

### Requirement: Globals resolve live and survive detachment
Each global SHALL resolve its component when it is read. A detached or collected component SHALL read as `undefined`, and the other slots SHALL keep their positions.

#### Scenario: Detached slot reads undefined
- **GIVEN** `$au1` is a component that is then removed from the page
- **WHEN** `$au1` is read
- **THEN** it is `undefined`, and `$au0` and `$au2` still return their components

#### Scenario: Works with hidden refs
- **GIVEN** the page sets `refs.hideProp = true` (fixture `?hideProp`)
- **WHEN** a component is selected
- **THEN** `$au0` is its view-model

### Requirement: Globals never take over page names
The extension SHALL NOT define a bare `$au` global. If the page already owns one of `$au0`..`$au4`, the extension SHALL leave it alone and show no hint for that slot. Opted-out pages SHALL get no globals.

#### Scenario: No bare global
- **WHEN** components have been selected
- **THEN** `'$au' in window` is `false`

#### Scenario: Page-owned slot is kept
- **GIVEN** the page defined `window.$au2 = 'mine'` before the hook installed
- **WHEN** three components are selected
- **THEN** `$au2` is still `'mine'`, and `$au0`, `$au1`, `$au3` and `$au4` work

#### Scenario: Opted-out page
- **GIVEN** the page opts out (fixture `?optout=meta`)
- **WHEN** the extension's hook is offered to the page
- **THEN** `$au0` to `$au4` are not defined on `window`

### Requirement: Log to console output
Each "Log to console" action SHALL make exactly one `console.log` call in the inspected page. The call SHALL carry a magenta `[Aurelia DevTools]` prefix, a plain-text label that starts with the component's name without brackets and the live value read in the page at the moment of the action. A `%` in the label SHALL print literally. The console used SHALL be the one present when the hook was installed, so a later page wrapper around `console.log` does not change the output.

#### Scenario: Logging a primitive property
- **GIVEN** `counter` is selected and its `count` is 3 in the page
- **WHEN** the user logs the `count` row
- **THEN** the page console gets one message whose text starts with `[Aurelia DevTools] counter.count` and whose last argument is `3`

#### Scenario: Value is live, not the panel copy
- **GIVEN** the inspector shows `count: 3`, and the page has since set `count` to 4 without the panel refreshing yet
- **WHEN** the user logs `count`
- **THEN** the logged value is `4`

#### Scenario: Objects log as the page object
- **WHEN** the user logs an object-valued row
- **THEN** the logged argument is the same object the page holds (identity), so the Console can expand it and store it as a global

#### Scenario: Nested rows log their own path
- **GIVEN** a property `user` is expanded and shows `profile.theme`
- **WHEN** the user logs the `theme` row
- **THEN** the label is `<element>.user.profile.theme`, array indices print as `[i]`, and the value is that nested value

### Requirement: Log targets per surface
Rows SHALL offer "Log to console" in Bindables, Properties, Repeat context, Custom attributes, Computed, Services State, Store state and the payload of a message, and nowhere else. The inspector's More actions menu SHALL offer it (Alt+L) for the whole view-model. Services SHALL offer it (Alt+L) for a created service. Labels SHALL be `<name>.path`, `Services › <registration>[.path]` or `Store <name> › path`.

#### Scenario: Component header logs the view-model
- **WHEN** the user chooses More actions > "Log to console" on `counter`
- **THEN** the page console gets `[Aurelia DevTools] <counter>` with the `counter` view-model

#### Scenario: Service state row
- **GIVEN** an instantiated service registration is selected in the Services tab
- **WHEN** the user logs its `user` state row
- **THEN** the label is `Services › <registration>.user` and the value is the live service instance's `user`

#### Scenario: Store state row
- **GIVEN** the Store tab shows the current state of store `default`
- **WHEN** the user logs the `user.profile` row
- **THEN** the label is `Store default › user.profile` and the value is read from the store's current state

#### Scenario: No action on description rows
- **WHEN** Lifecycle, Dependencies, Route, Template, Controller, Router-tab or Timeline rows are shown
- **THEN** they have no "Log to console" action

### Requirement: Log failure states
Logging SHALL NOT throw in the page. A detached component SHALL show the existing "This component is no longer on the page." notice and log nothing. A path that no longer resolves SHALL log `undefined` with its label, and the live region SHALL say "<name> no longer exists".

#### Scenario: Detached component
- **GIVEN** the selected component was removed from the page
- **WHEN** the user logs a row or the header
- **THEN** nothing is logged and the header error notice is shown

#### Scenario: Path gone
- **GIVEN** the logged row's property was deleted in the page
- **WHEN** the user logs it
- **THEN** the console gets the label with `undefined`, and the live region says "count no longer exists"

### Requirement: Log feedback
The polite live region SHALL announce "Logged <name> to console". There SHALL be no toast. Every successful log, from any surface, SHALL open the Console in the DevTools drawer below the current panel. No extension API selects the Console panel, so the extension dispatches DevTools' own "Show Console" shortcut (Ctrl+`) through the DevTools key forwarder; the active DevTools panel stays the same and focus moves to the Console prompt. A failed log or a path that is gone SHALL NOT open the drawer.

#### Scenario: Confirmation after logging
- **WHEN** the user logs `count`
- **THEN** the live region text is "Logged count to console", and the active DevTools panel is unchanged

#### Scenario: The Console drawer opens
- **GIVEN** the DevTools drawer is closed
- **WHEN** the user presses Alt+L on a component row in the Aurelia panel in real DevTools
- **THEN** the drawer opens on the Console, the Aurelia panel stays selected, and logging again keeps the drawer open on the Console

#### Scenario: Actions stay enabled while loading
- **GIVEN** the inspector is refreshing (dimmed)
- **WHEN** the user logs a row
- **THEN** the action runs and logs the current page value

### Requirement: Log shortcut
Alt+L SHALL log the focused property row when focus is on a loggable row. Anywhere else in the visible Components tab or Elements pane, it SHALL log the selected component. It SHALL require Alt with no Ctrl, Meta or Shift, match the physical L key, and do nothing while focus is in an input, textarea or editable field.

#### Scenario: Focus on a row
- **GIVEN** focus is on the `count` row
- **WHEN** the user presses Alt+L
- **THEN** `count` is logged as if its row action had been pressed

#### Scenario: Focus on the tree logs the component
- **GIVEN** `counter` is selected and focus is on the tree in the panel
- **WHEN** the user presses Alt+L
- **THEN** the page console gets `[Aurelia DevTools] <counter>` with the view-model

#### Scenario: Focus on a row in Services or Store
- **GIVEN** focus is on a Services State or Store state row
- **WHEN** the user presses Alt+L
- **THEN** that row's value is logged

#### Scenario: Hidden Components tab does not log
- **GIVEN** `counter` is selected in the Components tab, and the Services or Store tab is now visible with focus not on a row
- **WHEN** the user presses Alt+L
- **THEN** nothing is logged and nothing is announced

#### Scenario: Editable field keeps typing
- **GIVEN** focus is in the property editor, a search box or the Evaluate input
- **WHEN** the user presses Alt+L (Option+L on macOS)
- **THEN** nothing is logged and the key reaches the field

#### Scenario: Other modifiers ignored
- **WHEN** the user presses Ctrl+Alt+L or Alt+Shift+L
- **THEN** nothing is logged

### Requirement: Accessible references and actions
Each tree row that holds a slot SHALL carry `aria-description="Console: $auN"`, and the visual hint SHALL be `aria-hidden`. The More actions item "Log to console" of a row SHALL have `aria-keyshortcuts="Alt+L"`. Row actions SHALL NOT add tab stops.

#### Scenario: Screen reader gets the slot
- **WHEN** `counter` is selected
- **THEN** its treeitem has `aria-description="Console: $au0"`

#### Scenario: Action names and shortcut
- **WHEN** a loggable row renders
- **THEN** its More actions menu has "Log to console" with `aria-keyshortcuts="Alt+L"`

### Requirement: Narrow layouts
The tree hint SHALL hide before the row name ellipsizes, using a container query on the tree pane. "Log to console" SHALL stay in the More actions menu at every width.

#### Scenario: Narrow tree
- **GIVEN** the tree pane is narrower than about 240px
- **WHEN** `counter` is selected
- **THEN** no `$au0` hint is visible in the row, and the inspector header line still shows it

#### Scenario: 200px sidebar
- **GIVEN** the Elements sidebar is 200px wide
- **WHEN** the user opens the More actions menu
- **THEN** it contains "Log to console"

### Requirement: Aurelia 1 support
On Aurelia 1 apps, the globals, log actions, hints and shortcut SHALL behave as on Aurelia 2. The view-model comes from the v1 controller.

#### Scenario: v1 view-model in slot
- **GIVEN** a v1 component whose host has `au.controller.viewModel`
- **WHEN** it is selected
- **THEN** `$au0` is that `viewModel`

### Requirement: inspectAurelia in the page
The hook SHALL define `inspectAurelia(target)` on the page window (non-enumerable, never replacing a page's own `inspectAurelia`). For an element it SHALL use the nearest component, for a view-model or a controller that component. It SHALL return "Selecting <name> in the Aurelia panel." and post an `inspect-request` event with the component id at once, outside the streaming gate.

#### Scenario: Element [unit]
- **WHEN** `inspectAurelia` is called with a button inside `user-card`
- **THEN** it returns "Selecting user-card in the Aurelia panel." and posts one batch with `{ kind: 'inspect-request', payload: { componentId } }`

#### Scenario: Page owns the name [unit]
- **WHEN** the page defined its own `inspectAurelia` before the hook installed
- **THEN** the page's function is kept

### Requirement: inspectAurelia errors
`inspectAurelia` SHALL return "inspectAurelia: this element is not inside an Aurelia component." for an element outside every component and "inspectAurelia: pass an element, a component view-model or a controller." for any other value, and SHALL post nothing.

#### Scenario: Plain object [unit]
- **WHEN** `inspectAurelia({})` is called
- **THEN** it returns "inspectAurelia: pass an element, a component view-model or a controller." and posts nothing

### Requirement: Log an expression
`logExpression(componentKey, expression)` SHALL evaluate the expression as Evaluate does and log the value to the page console with the expression as label (the page logger prefixes "[Aurelia DevTools]"), returning `{ ok: true }`, or the error without logging.

#### Scenario: Logged value [unit]
- **WHEN** `logExpression` runs `this.value` on a counter with value 3
- **THEN** the page logger receives "this.value" and 3

### Requirement: Console line
In the Elements and Sources panes the inspector header SHALL show the component's slot as a muted "== $auN" behind its name, with the title "Type $auN in the Console to use this component". In the panel tree, the selected row and a hovered or focused row SHALL show that row's own slot as "$auN", and the panel inspector header SHALL show none. Rows without a slot and slots the page owns SHALL show nothing.

#### Scenario: Selected row and header [unit]
- **WHEN** the user selects `counter` in the panel tree
- **THEN** its row shows "$au0" and the panel inspector header has no "== $au0"

#### Scenario: Elements pane [unit]
- **WHEN** `counter` is inspected in the Elements pane with slot 0
- **THEN** its title line ends with "== $au0", read out as "In the Console: $au0", and there is no separate line

### Requirement: Log an expression on a strict CSP page
When creating the function throws an `EvalError` (a Content Security Policy that blocks `new Function` even for DevTools), `logExpression` SHALL return `{ error: 'csp' }`, log nothing and the panel SHALL show "This page's Content Security Policy blocks Evaluate." in its existing error notice.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** `logExpression` returns `{ error: 'csp' }` and nothing is logged

### Requirement: Console formatter for view-models
While the hook is in the page it SHALL add one entry to `window.devtoolsFormatters`, after the page's own entries and only once. For a component view-model the hook has listed, on Aurelia 1 and Aurelia 2, the entry SHALL give the header `<ClassName> <tag>` and a body of the bindables first, then the other own properties without Aurelia internals, at most 100 rows, then a `$controller` row. An accessor Aurelia did not install SHALL show `(getter)` and SHALL NOT be called.

#### Scenario: Header [unit]
- **WHEN** `header` is called with a listed `user-card` view-model of class `UserCard`
- **THEN** it returns JsonML that reads `UserCard <user-card>`

#### Scenario: Body order and internals [unit]
- **WHEN** `body` is called with a view-model that has the bindable `user`, a field `count`, `$controller` and `$observers`
- **THEN** the rows are `user`, `count`, then `$controller`, and `$observers` is not listed

#### Scenario: User getter [unit]
- **WHEN** the view-model has an accessor the app defined and an accessor Aurelia installed for an observed property
- **THEN** the app's accessor shows `(getter)` and is not called, and the observed property shows its value

#### Scenario: Page formatters kept [unit]
- **WHEN** the page set `window.devtoolsFormatters` to one entry and the hook installs twice
- **THEN** the array holds the page's entry first and one Aurelia entry

#### Scenario: Formatter in the page [e2e]
- **WHEN** the user selects `user-card` in the panel on either fixture
- **THEN** the Aurelia entry's `header($au0)` names `<user-card>` and its `body($au0)` holds the bindable `name` with its value

#### Scenario: Rendered in the Console [e2e]
- **WHEN** Chrome's "Enable custom formatters" is on, the user selects `user-card` in the panel on either fixture, and the page logs `$au0`
- **THEN** the Console shows the header `UserCard <user-card>`, and expanding it lists `name` first and `$controller` last

#### Scenario: Plain object unchanged [e2e]
- **WHEN** with the setting on the page logs a plain object next to the view-model on the v2 fixture
- **THEN** the plain object renders as Chrome's own, without an Aurelia header

### Requirement: Console formatter is safe for other objects
For any object that is not a listed view-model, the formatter SHALL return `null` after one map lookup, without reading a property of the object, and no entry function SHALL throw into the Console.

#### Scenario: Other objects [unit]
- **WHEN** `header` is called with a plain object, a Proxy whose traps throw, `null`, a number and a DOM node
- **THEN** each call returns `null` and no trap or getter is called

#### Scenario: Removed during a leak check [unit]
- **WHEN** `header` is called with a removed component's view-model during a leak check's second trip
- **THEN** it returns `null`

### Requirement: Superseded selections still fill a slot
Every component the user selects SHALL get its console slot in the order of selection, also when a later selection is made before the inspector shows the earlier one. The inspector SHALL still show only the last selection (component-tree-ui "The last tree choice wins").

#### Scenario: Selection eval records the reference [unit]
- **WHEN** `aui-1` and then `aui-2` are selected by key
- **THEN** each selection eval sent to the page records that component's console reference before it returns, and `onElementPicked` is called only with `aui-2` when the `aui-1` answer arrives last

#### Scenario: Fast clicks keep click order [e2e]
- **GIVEN** the fixture app is inspected through real DevTools
- **WHEN** the user clicks `counter` and then `app` in the panel tree without waiting for the inspector
- **THEN** `$au0.constructor.name` is the `app` class and `$au1.constructor.name` is the `counter` class

### Requirement: Log to console is the first menu entry
Wherever a detail or row offers "Log to console" it SHALL be the first entry of its "More actions" menu, and no button. Alt+L SHALL run it with the menu closed for the selected component, service, message and subscriber. The result of Evaluate SHALL keep its button.

#### Scenario: Closed menu [unit]
- **WHEN** a message is selected, its menu is closed and the user presses Alt+L
- **THEN** its payload is logged once

#### Scenario: First entry [unit]
- **WHEN** the menu of a component, a service, a message, a subscriber, a leak row or a value row is open
- **THEN** its first entry is "Log to console"
