## MODIFIED Requirements

### Requirement: Pre-hook is inert on non-Aurelia pages
On a page without Aurelia, the pre-hook SHALL NOT mutate the DOM, write to the console or start a repeating timer, and from 3 seconds after the page's `load` event it SHALL leave no patch on `Object.prototype` and no accessor of its own on `window.__REDUX_DEVTOOLS_EXTENSION__`. Its minified size SHALL be at most 3840 bytes, which keeps 100 bytes of headroom under the 3940-byte rule.

#### Scenario: Non-Aurelia page
- **WHEN** a page without Aurelia is loaded with the extension
- **THEN** no console errors or messages come from the extension, and `hook.apps.length === 0`

#### Scenario: Size budget
- **WHEN** the extension is built
- **THEN** `dist/build/prehook.js` is at most 3840 bytes

## ADDED Requirements

### Requirement: Stand-down runs once
The pre-hook SHALL remove its `eventLookup` setter and restore the Redux global at most once per page. A `teardown()` after a stand-down SHALL NOT restore the Redux global again.

#### Scenario: Teardown after stand-down keeps the page's Redux global [unit]
- **GIVEN** fake timers and a page without Aurelia, and the pre-hook stood down 3000 ms after `load`
- **WHEN** the page assigns its own object to `window.__REDUX_DEVTOOLS_EXTENSION__` and then an opt-out makes the pre-hook tear down
- **THEN** `window.__REDUX_DEVTOOLS_EXTENSION__` is still the page's object
