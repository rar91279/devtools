## ADDED Requirements

### Requirement: Lifecycle hook source lookup
The hook SHALL expose `getLifecycleHookSource(componentKey, hook)` that returns the view-model's own function property `hook` or, failing that, the first own function `hook` on its prototype chain below `Object.prototype`, for Aurelia 1 and 2. It SHALL return `{ error: 'Hook not implemented' }` when there is none and SHALL accept only lifecycle hook names.

#### Scenario: Inherited hook [unit]
- **WHEN** `attached` is defined only on the base class of the component
- **THEN** the lookup returns the base class's `attached`

#### Scenario: Unknown name rejected [unit]
- **WHEN** the lookup is called with `constructor` or `toString`
- **THEN** it returns an error and no function

### Requirement: Open lifecycle hooks in Sources and editor
Open in Sources for a hook SHALL evaluate `inspect(hook.getLifecycleHookSource(id, name))`; Open in editor SHALL resolve the hook's function text through the page's scripts and source maps like a component class, without the name fallback.

#### Scenario: v2 hook in Sources [e2e]
- **WHEN** the user picks Open in Sources on the `binding` row of `broken-widget` in the real DevTools panel
- **THEN** Sources shows `broken-widget.ts`, never the bundle

#### Scenario: v1 hook in editor [e2e]
- **WHEN** the user picks Open in editor on the `attached` row of `message-log` on the v1 fixture with a Custom URL template
- **THEN** the requested URL contains `src/components/message-log.js` and the line of `attached()`
