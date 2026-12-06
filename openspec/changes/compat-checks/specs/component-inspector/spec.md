## ADDED Requirements

### Requirement: Evaluate on a strict CSP page
Evaluate SHALL keep working on a page whose Content Security Policy blocks `new Function` for page scripts, because DevTools runs the hook call with eval allowed. When creating the function still throws an `EvalError`, `evaluateInComponentContext` SHALL return `{ success: false, error: 'csp' }` and the inspector SHALL show "This page's Content Security Policy blocks Evaluate." in a `role=alert` element. Other evaluation errors SHALL keep their text.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** the inspector shows "This page's Content Security Policy blocks Evaluate."

#### Scenario: Strict CSP in Chrome [e2e]
- **GIVEN** the Aurelia 2 fixture is served with `Content-Security-Policy: script-src 'self'; object-src 'none'`, so page code gets an `EvalError` from `new Function`
- **WHEN** the user selects `app`, runs `this.users.length` and presses Log to console
- **THEN** the result is `2` with no alert, "Logged to the Console" is announced, the Components tree lists `user-card` and the Timeline records a click
