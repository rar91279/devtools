## MODIFIED Requirements

### Requirement: Owner links in the pane and without an owner
In the Elements pane and the Sources pane an owner link, a declaring-component link, a child link, a Data flow hop and a slot frame link, labelled "Select <name>", SHALL bring up that component as requirement "Pane links select in Elements" says. Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane with Follow Elements selection on and the user activates an owner link whose host is an element
- **THEN** the host of that owner is revealed in Elements, `selectComponentByKey` is not called and no open-panel message is sent

#### Scenario: Containerless target [unit]
- **WHEN** the same link targets a component whose host reveal answers `false`
- **THEN** `selectComponentByKey` is called with that component's id

#### Scenario: Follow off [unit]
- **WHEN** Follow Elements selection is off and the user activates an owner link in the Elements pane
- **THEN** no reveal is made and `selectComponentByKey` is called with that owner's id

#### Scenario: Sources pane [unit]
- **WHEN** the inspector renders in the Sources pane and the user activates an owner link
- **THEN** `selectComponentByKey` is called with that owner's id and no reveal is made

#### Scenario: Labels per surface [unit]
- **WHEN** the declared-in link renders in the Elements pane and in the panel
- **THEN** its `aria-label` is "Select app" in the pane and "Select app in Components" in the panel

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

#### Scenario: Owner link in Chrome [e2e]
- **WHEN** the user selects `user-card` in Elements and activates, on the v2 fixture, its container owner link "Select app" and, on the v1 fixture (whose containers name no owner), its Scope chain link "Select app view-model" in the pane
- **THEN** with Follow Elements selection on, `$0` is the host element of `app` and the pane's header names `app`; with it off, `$0` stays on `user-card`'s host and the pane's header names `app`

### Requirement: Evaluate with one button
Evaluate SHALL have one "Run" button. After a result it SHALL show a link button "Log to console" (`aria-label` "Log the result of the expression to console") that logs the value to the page console and announces "Logged to console". There SHALL be no hint paragraph.

#### Scenario: Log after a result [unit]
- **WHEN** the user runs `this.value` and activates "Log to console"
- **THEN** `logExpression` is called with that expression and "Logged to console" is announced

### Requirement: Evaluate on a strict CSP page
Evaluate SHALL keep working on a page whose Content Security Policy blocks `new Function` for page scripts, because DevTools runs the hook call with eval allowed. When creating the function still throws an `EvalError`, `evaluateInComponentContext` SHALL return `{ success: false, error: 'csp' }` and the inspector SHALL show "This page's Content Security Policy blocks Evaluate." in a `role=alert` element. Other evaluation errors SHALL keep their text.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** the inspector shows "This page's Content Security Policy blocks Evaluate."

#### Scenario: Strict CSP in Chrome [e2e]
- **GIVEN** the Aurelia 2 fixture is served with `Content-Security-Policy: script-src 'self'; object-src 'none'`, so page code gets an `EvalError` from `new Function`
- **WHEN** the user selects `app`, runs `this.users.length` and presses Log to console
- **THEN** the result is `2` with no alert, "Logged to console" is announced, the Components tree lists `user-card` and the Timeline records a click
