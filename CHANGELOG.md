# Changelog

All notable changes to Aurelia DevTools are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the [user guide](docs/user-guide.md) describes every feature named below.

## [2.0.0-rc.1] - 2026-12-08

Release candidate for 2.0.0. Everything since 1.2.0 is in this release.

### Added

**Aurelia panel**

- A top-level **Aurelia** panel in DevTools with nine tabs: Components, Timeline, Profiler, Memory, Router, Services, Store, Messaging and Plugins. A tab shows only when the page can use it; tabs that do not fit move into a More tabs menu.
- Alt+[ and Alt+] switch tabs (Alt+Ü and Alt++ on a German keyboard), ? lists every shortcut, and Ctrl+L clears the recording of the shown tab.
- A Frame select for Aurelia apps in iframes, same-origin and cross-origin.
- Notices that say whether an app was found, whether the page loaded before the extension, whether the app opted out, or that the extension was reloaded, and what to do next. Detection runs again after every navigation.

**Components**

- The component tree is built from Aurelia's controllers: custom attributes, template controllers, components with no host element and shadow DOM components included, with badges in words ("no host element", "shadow DOM", "2 items"). Large trees stay fast.
- Find component steps through matches with Enter; Settings > Components tree hides rows by kind; Expand all, Collapse all and Components only.
- Hovering or focusing a row outlines the component on the page; the picker selects a component by clicking it on the page; Reveal in Elements on double click.
- The selection comes back after a page reload ("Finding user-card on the reloaded page…"), or its nearest parent is selected.
- Components that are still activating are marked in the tree and the inspector, and **Still activating** shows only them.
- Errors mark the component that threw them in the tree and the inspector.

**Inspector** (in the Components tab and the Elements pane)

- Live values: the inspector updates while the app runs, with no Refresh.
- Inline editing of nested values, adding and deleting items, null and undefined rows included; dates, patterns, URLs and errors read as text, and big arrays, maps and sets open in groups of 100.
- Filter properties by name; each row has Copy and a More actions menu with Log to console, Log changes to console and Pause when it changes.
- New sections: Definition, Reactivity (Comes from, Reacts here, Goes to, with a graph view), Updates (the last 20 updates with what changed), Scope chain under Internals, and the DI section with lifetime and where each dependency comes from.
- Open in Sources and Open in editor for the component class and its lifecycle hooks, using source maps to open the original file.
- Select parent, Show in Services, Show in Router and links between route, slots and containers.
- Evaluate runs an expression against the component and can log the result to the console.

**Timeline**

- One app-wide recording of DOM events, messages, lifecycle activation, navigations, store actions, errors and warnings, in layers you turn on and off (keys 1 to 5), newest on top.
- Filter events (with a Regex toggle), Reload and record from the page start, and stack frames that open in Sources or the editor.
- Navigation rows name the path and the routed component ("Navigated to /users/1"); rows link to the Router, Store, Messaging and Profiler tabs.

**Profiler**

- Record how long components take to activate, deactivate and update, as Activities with a Waterfall and a Ranked list by component or type; Ctrl+wheel zooms the waterfall.
- Requests (fetch, XHR and the Aurelia HTTP client) and Waiting time are shown apart from Own time.
- Slow interactions with their phases and the longest script.
- Reload and profile records the app's start; Save and Load profile files, open a saved profile on any page, and Compare two profiles step by step.

**Memory**

- Take snapshot counts components, bindings, DOM nodes and listeners, and shows the Change between snapshots by component name, with page memory where Chrome measures it.
- Check for leaks lists removed components that are still in memory after garbage collection, with the reason Aurelia keeps them where the extension can see it.

**Router**

- The current route, the route tree with search, each route's config and hooks, the navigation history and redirects.
- Navigate to a path, and Check match to test a path without navigating.

**Services**

- DI containers and their registrations, with each registration's lifetime, state (created or not created yet) and alias or array targets; Open in Sources or the editor for the class.

**Store**

- The action log, the state paths each action changed, the state diff and time travel for `@aurelia/state` on Aurelia 2 and `aurelia-store` on Aurelia 1.
- Dispatch actions, edit the current state, Find in state, Export and Import a state, Pause and Resume recording; each store keeps at most 8 MB of states and drops the oldest first.
- Record where actions and messages come from shows the line that dispatched or published them.

**Messaging**

- A live message log for the event aggregator and binding signals, Publish a message with a JSON payload, and Subscribers per channel, message type and signal.

**Plugins**

- Panels for i18n, Dialogs and Validation, and panels and inspector sections added by your own app through the Plugin API.

**Elements pane**

- A quick inspector in the Elements panel for the selected element, with the picker, search, Follow selection and an Open in Aurelia panel link.

**Settings and other places**

- A settings page in both surfaces: Components tree rows, Track updates (outline and count components when their bindings update), Show Aurelia in the Performance panel (Chrome 128+), Record where actions and messages come from, and Open in editor for WebStorm and the other JetBrains IDEs, VS Code, Zed or a custom URL, with your project folder.
- Open DevTools links in your editor: links in Console messages, stack traces, Network initiators and Performance call frames open in your editor.
- Console references: the last five selected components as `$au0` to `$au4`, Log to console (Alt+L) and `inspectAurelia($0)`.
- Aurelia 1: every tab works on Aurelia 1 apps, including the Profiler, Memory and Check for leaks, the Router with its hooks, the Store with `aurelia-store`, Messaging, Plugins and Track updates. The few differences are listed in the user guide.

### Changed

- The extension is named **AureliaDevTools** and needs Chrome 111 or newer.
- The Elements pane is now a quick inspector; the component tree, Timeline and the other tools moved to the Aurelia panel.
- The extension follows the DevTools light or dark theme, also when it changes while DevTools is open.
- Every action has one name across tabs, controls carry visible words instead of icons alone, and every tooltip says what a control does.
- On pages without Aurelia the extension stands down three seconds after load.
- The privacy policy says what the extension reads and where it connects.

### Fixed

- The component tree reloads after the page navigates, also on Aurelia 1 route changes.
- A custom element is no longer listed as its own custom attribute, and every template binding names its target.
- Read-only values keep their full text in the tooltip.
- Aurelia 1 binding modes and computed properties are read correctly.

### Removed

- The `activeTab` permission: the extension declares only its host permissions.
- The Timeline section in the Elements pane; the Timeline tab replaces it.

## [1.2.0]

Last release before the rewrite to the Aurelia panel: an Aurelia sidebar pane in the Elements panel with the component tree, the property inspector and Evaluate for Aurelia 1 and 2.
