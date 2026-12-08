# Aurelia DevTools 2.0.0-rc.1

Release candidate for 2.0.0, the first release since 1.2.0. Aurelia DevTools now has its own **Aurelia** panel in Chrome DevTools, and every tab works on Aurelia 1 and Aurelia 2. The full list is in [CHANGELOG.md](../../CHANGELOG.md); the [user guide](../user-guide.md) describes every feature.

- **Aurelia panel** with nine tabs: Components, Timeline, Profiler, Memory, Router, Services, Store, Messaging and Plugins.
- **Components**: the component tree built from Aurelia's controllers, Find component, the picker, and the selection kept across page reloads.
- **Inspector**: live values, inline editing of nested values, Reactivity, Updates, Scope chain, DI and Definition sections.
- **Open in Sources** and **Open in editor** (JetBrains IDEs, VS Code, Zed) for components, hooks, routes and services, through source maps.
- **Timeline**: DOM events, messages, lifecycle activation, navigations, store actions, errors and warnings in one recording.
- **Profiler**: activities as a waterfall, a ranked list, requests, slow interactions, saved profiles and Compare.
- **Memory**: counts of components, bindings, DOM nodes and listeners per snapshot, and Check for leaks.
- **Router**: the route tree, config and hooks, navigation history, Navigate and Check match.
- **Services**: DI containers and registrations with their lifetime and state.
- **Store**: action log, state diff, time travel, Dispatch, editing and Find in state for `@aurelia/state` and `aurelia-store`.
- **Messaging**: a live message log, Publish, and Subscribers per channel, message type and signal.
- **Plugins**: i18n, Dialogs and Validation panels, and your own panels through the Plugin API.
- **Elements pane**: a quick inspector for the element selected in Elements, with an Open in Aurelia panel link.
- **Track updates**: outline and count components when their bindings update.
- **Performance panel**: Aurelia tracks in Chrome Performance recordings (Chrome 128+).
- **Console references**: `$au0` to `$au4`, Log to console and `inspectAurelia($0)`.
- **Open DevTools links in your editor**: links in the Console, Network and Performance panels open in your editor.
- The extension follows the DevTools light or dark theme and needs Chrome 111 or newer.
