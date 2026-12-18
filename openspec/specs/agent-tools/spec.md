# agent-tools Specification

## Purpose

Read-only Aurelia tools for AI agents through the experimental Chrome DevTools for agents third-party tools API, answered by the installed page hook.

## Requirements

### Requirement: Tool discovery
The installed page hook SHALL listen for the `devtoolstooldiscovery` event on `window` and SHALL answer with `event.respondWith` and a tool group named "Aurelia DevTools" holding the tools `aurelia_component_tree`, `aurelia_component_state` and `aurelia_timeline_rows`, each with a JSON Schema draft-07 object `inputSchema`. The extension SHALL add no content script, manifest entry or permission for it.

#### Scenario: Discovery answer [unit]
- **WHEN** a `devtoolstooldiscovery` event with a `respondWith` function is dispatched on a page with the hook installed
- **THEN** `respondWith` is called once with the "Aurelia DevTools" group and its three tools

### Requirement: Read-only tools
The agent tools SHALL only read: no tool SHALL write a value, call an app method, publish a message or change the Timeline or profiler state. Errors SHALL be returned as `{ error }` objects.

#### Scenario: Unknown id [unit]
- **WHEN** `aurelia_component_state` is executed with an id that is not in the tree
- **THEN** it returns an `error` naming the id and `aurelia_component_tree`

### Requirement: Component tree tool
`aurelia_component_tree` SHALL return the component ids, names, kinds and children for Aurelia 1 and Aurelia 2 apps, at most 2000 nodes with `truncated: true` past that.

#### Scenario: Tree on both versions [e2e]
- **WHEN** an agent executes `aurelia_component_tree` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the result holds the fixture's components with the same ids as the panel tree

### Requirement: Component state tool
`aurelia_component_state` SHALL take a component id and return its bindables and properties as the inspector previews them, with values under keys matching the user's Hide values pattern (Settings; the default hide-secrets keys until DevTools sends the stored pattern) replaced by `[hidden]`. An empty pattern SHALL mask nothing.

#### Scenario: Masked property [unit]
- **WHEN** the component has a `password` property and an agent executes `aurelia_component_state` for it
- **THEN** the `password` value is `[hidden]` and the other values are shown

#### Scenario: User pattern [unit]
- **WHEN** the hook received the pattern `email` through `setHideKeys` and the component has `email` and `password` properties
- **THEN** the `email` value is `[hidden]` and the `password` value is shown

#### Scenario: Pattern from Settings [e2e]
- **WHEN** the user sets Hide values to `^label$` in Settings on the Aurelia 2 and the Aurelia 1 fixture and an agent executes `aurelia_component_state` for `counter`
- **THEN** the `label` value is `[hidden]`, and after the user empties the field it shows again

### Requirement: Timeline rows tool
`aurelia_timeline_rows` SHALL return the last `limit` Timeline rows (default 100, at most 500) with payload keys masked as above, and SHALL say when the Timeline is not recording.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent executes `aurelia_timeline_rows`
- **THEN** the result has `recording: false` and a note to start it in the Aurelia panel

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`
