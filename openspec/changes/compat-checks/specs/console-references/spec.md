## ADDED Requirements

### Requirement: Log an expression on a strict CSP page
When creating the function throws an `EvalError` (a Content Security Policy that blocks `new Function` even for DevTools), `logExpression` SHALL return `{ error: 'csp' }`, log nothing and the panel SHALL show "This page's Content Security Policy blocks Evaluate." in its existing error notice.

#### Scenario: Blocked [unit]
- **WHEN** creating the function throws an `EvalError`
- **THEN** `logExpression` returns `{ error: 'csp' }` and nothing is logged
