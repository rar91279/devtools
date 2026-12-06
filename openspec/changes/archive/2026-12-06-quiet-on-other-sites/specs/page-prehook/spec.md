## MODIFIED Requirements

### Requirement: Pre-hook is inert on non-Aurelia pages
On a page without Aurelia, the pre-hook SHALL NOT mutate the DOM, write to the console or start a repeating timer, and from 3 seconds after the page's `load` event it SHALL leave no patch on `Object.prototype` and no accessor of its own on `window.__REDUX_DEVTOOLS_EXTENSION__`. Its minified size SHALL be at most 3940 bytes.

#### Scenario: Non-Aurelia page
- **WHEN** a page without Aurelia is loaded with the extension
- **THEN** no console errors or messages come from the extension, and `hook.apps.length === 0`

#### Scenario: Size budget
- **WHEN** the extension is built
- **THEN** `dist/build/prehook.js` is at most 3940 bytes

## ADDED Requirements

### Requirement: Pre-hook stands down on pages without Aurelia
3 seconds after the page's `load` event, when no Aurelia app was detected and no event aggregator was created, the pre-hook SHALL remove its `Object.prototype.eventLookup` setter and restore `window.__REDUX_DEVTOOLS_EXTENSION__` to its original descriptor, or to the value a real extension assigned meanwhile. It SHALL keep its event listeners and the hook global. Otherwise it SHALL change nothing.

#### Scenario: Plain page [unit]
- **GIVEN** fake timers and a page without Aurelia
- **WHEN** `load` fires and 3000 ms pass
- **THEN** `Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup')` is undefined and `'__REDUX_DEVTOOLS_EXTENSION__' in window` is false

#### Scenario: Real Redux extension kept [unit]
- **GIVEN** a real extension object was assigned to `__REDUX_DEVTOOLS_EXTENSION__` after the pre-hook installed
- **WHEN** the pre-hook stands down
- **THEN** `window.__REDUX_DEVTOOLS_EXTENSION__` is that object and a connection made before standing down still forwards `send` to it

#### Scenario: Aurelia page keeps everything [unit]
- **WHEN** `au-started` fires before `load` and 3000 ms pass after `load`
- **THEN** the `eventLookup` setter and the shim are still installed

#### Scenario: Event aggregator seen [unit]
- **WHEN** an object with `subscribeOnce` on its prototype assigns `this.eventLookup = {}` before `load` and no app has started 3000 ms after `load`
- **THEN** the setter and the shim are still installed

#### Scenario: Late app still detected [unit]
- **WHEN** the pre-hook has stood down and `au-started` fires
- **THEN** the pre-hook posts `detected` with version 2 and `hook.apps.length === 1`

#### Scenario: Plain page in Chrome [e2e]
- **WHEN** `non-aurelia.html` of the fixture is loaded with the extension and 4 s pass after load
- **THEN** `Object.prototype` has no `eventLookup` descriptor and `window.__REDUX_DEVTOOLS_EXTENSION__` is undefined
