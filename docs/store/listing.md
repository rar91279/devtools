# Chrome Web Store listing: Aurelia DevTools 2.0.0-rc.1

The text and answers for the store's listing and privacy forms. Nothing here is uploaded from the repo; a person pastes it into the developer dashboard at release time. Images are in this folder (`STORE=1` pass of `e2e/docs/screenshots.spec.ts`, see `docs/team/roadmap.md` round 22 item 7).

## Name

Aurelia DevTools

## Short description

Inspect Aurelia 1 and 2 apps in Chrome DevTools: components, bindings, timeline, profiler, memory, router, DI, store and messaging.

## Long description

Aurelia DevTools adds an Aurelia panel and an Elements pane to Chrome DevTools for apps built with Aurelia 1 or Aurelia 2.

- Components: the component tree with search, and an inspector for bindables, properties, custom attributes, lifecycle hooks, computed properties, DI, route, slots, scope chain and template bindings, with live values, inline editing and an Evaluate box.
- Highlight, pick and reveal: outline a component on the page, pick one with the mouse, Reveal in Elements, Open in Sources and Open in editor.
- Console references: the last selected components as $au0 to $au4 in the Console, Log to console, Watch and Break on change.
- Timeline: DOM events, event aggregator messages, lifecycle, navigation, errors and warnings over time.
- Profiler: how long components take to activate, deactivate and update, with a waterfall, slow interactions and a comparison of two recordings.
- Memory: exact counts of components, bindings, DOM nodes and listeners per snapshot, and Check for leaks for removed components still in memory.
- Router: the current route, the route tree, navigation history and a Navigate field.
- Services: DI containers and their registrations, with service state.
- Store: actions and state of @aurelia/state and aurelia-store, with time travel.
- Messaging: event aggregator messages and who subscribes to each channel.
- Plugins: panels added by Aurelia plugins and by your app.
- Elements pane: the Aurelia view of the element selected in the Elements panel.
- An Aurelia track in the Chrome Performance panel, and dark and light themes that follow DevTools.

Everything works on your own computer. The extension collects no data.

## Category

Developer Tools

## Single purpose

Inspect and debug Aurelia 1 and 2 applications inside Chrome DevTools.

## Permission justifications

The manifest declares no API permissions. One row per `host_permissions` entry:

| Permission | Code that needs it | Why |
| --- | --- | --- |
| `file:///*` | `src/detector/detector.ts`, `src/contentscript/contentscript.ts`, `src/prehook/prehook.ts` (content scripts) | Finds Aurelia in apps opened from a local file. Chrome also asks the user to turn on "Allow access to file URLs". |
| `http://*/*` | `src/shared/editor-link.ts` `findJetBrainsIdes` and `fetchText`, `src/sidebar/source-locator.ts` | Open in editor and the JetBrains IDE search in Settings ask the developer's own IDE on `http://localhost`; Open in Sources and Open in editor read the source maps and the DevTools workspace file of the inspected page; the content scripts find Aurelia on any page the developer opens. |
| `https://*/*` | `src/sidebar/source-locator.ts`, `src/shared/workspace-root.ts`, `src/detector/detector.ts` | Reads the source maps and the DevTools workspace file of the inspected page to find a component's source file; the content scripts find Aurelia on any page the developer opens. |

### Audit notes (2026-12-08)

- Every `chrome.*` call in `src` was read: `chrome.runtime` (messages, ports, `getURL`, `getManifest`), `chrome.devtools.*` (panels, `inspectedWindow.eval`, `getResources`, `reload`, network navigation), `chrome.action` (icon, title, popup), `chrome.tabs.sendMessage` and `chrome.tabs.update` on the inspected tab. None of them needs a permission.
- `activeTab` was declared but no code used it (no `chrome.scripting`, `chrome.tabs.query`, `captureVisibleTab` or other call that needs it). It is removed.
- The content scripts match `<all_urls>` on their own. Whether `host_permissions` could shrink to `http://localhost/*` plus what the source-map reads need is left for after RC1, because a narrower list could break Open in Sources on pages served from other hosts.

## Remote code

No. All code ships in the package; the page-side hook is a bundled file evaluated by DevTools.

## Data use

The extension collects no user data. It sells nothing, sends nothing to the developer or to third parties, and uses no analytics. Privacy policy: `PRIVACY_POLICY.md` in the repository.

## Images

| File | Size | Shows |
| --- | --- | --- |
| `1-components.png` | 1280x800 | Components tab with the inspector |
| `2-timeline.png` | 1280x800 | Timeline tab |
| `3-profiler.png` | 1280x800 | Profiler waterfall |
| `4-memory.png` | 1280x800 | Memory tab, Check for leaks result |
| `5-elements-pane.png` | 1280x800 | Aurelia pane in the Elements panel |
| `promo-small.png` | 440x280 | Small promo tile |
