## ADDED Requirements

### Requirement: Evaluate on a strict CSP page
When the page's Content Security Policy blocks `new Function`, `evaluateInComponentContext` SHALL return `{ success: false, error: 'csp' }` and the inspector SHALL show "This page's Content Security Policy blocks Evaluate." in a `role=alert` element. Other evaluation errors SHALL keep their text.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** the inspector shows "This page's Content Security Policy blocks Evaluate."

#### Scenario: Strict CSP in Chrome [e2e]
- **GIVEN** the Aurelia 2 fixture is served with `Content-Security-Policy: script-src 'self'; object-src 'none'`
- **WHEN** the user selects `app` and runs `this.users.length`
- **THEN** the sentence is shown, and the Components tree still lists `user-card`
