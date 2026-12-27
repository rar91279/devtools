## Why

Feature R99/10 (group 4, audit 6, M). Depends on no other change of this round.

The same thing has two or three names: an app is "second-app" in the switcher and "App 2" in Messaging, a property is written in three ways, a saved file is loaded with "Load" here and "Open a saved profile" there.

## What Changes

- Messaging names an app as the app switcher does.
- "Load…" for every button that opens a file, also in the notices without an app.
- "Close" ends a loaded Timeline as in the Profiler; its title says what comes back.
- A property of a component is `<component>.<property>` in Reactivity, Updates and Validation.
- "Used by components" in Resources, "Payload" in the Store.

**Aurelia 1:** same words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `messaging-tab`: One top level per app
- `multi-app-pages`: Two apps in Messaging; Scoped tabs; Which selections widen the scope
- `devtools-panel`: Open a saved profile without an app; Empty sections close with none
- `timeline-tab-ui`: Load a saved Timeline
- `validation-tab`: Validation controllers list
- `reactivity-section`: Hops select components
- `resources-tab`: Used in; Used in title points at recording; Used in by name; Calls while recording
- `component-inspector`: Component names are plain links
- `store-tab`: Action payload under Changes; Dispatched from

## Impact

- `messaging-tab.ts`, `state-notice.html`, `timeline-tab.html`, `profiler-tab.html`, `flow-chains.ts`, `validation-tab.html`, `resources-tab.html`, `store-tab.html`
- Bytes: 0 in the hook files.
