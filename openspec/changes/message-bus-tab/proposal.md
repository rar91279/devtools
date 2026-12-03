## Why

Developers ask "who is listening right now?" on Aurelia's two message buses, `IEventAggregator` and `ISignaler`, and nothing we ship answers it. The Timeline shows what was published and when, and the reactivity graph shows what depends on a property. A subscription that is never disposed (the most common event aggregator bug) is invisible today. The spike (`docs/team/aurelia-capabilities.md` §14) showed that every field we need is public and survives the mangled production build.

Roadmap feature: `message-bus-tab` (P2, M), section "Next: message bus listeners" of `docs/team/roadmap.md`; decision and scope in `docs/team/message-bus-analysis.md`; UX in `docs/team/ux/message-bus-tab.md`.

Dependencies (all shipped and archived): `devtools-panel` (tab shell), `split-pane`, `tree-view` incl. Alt+Enter open (`reactivity-graph`), `services-tab` (multi-app grouping, chip/filter markup), `panel-router-tab` (`onNavigationEvents`, `inspect()` eval shape), `console-references` (`logToConsole`), `update-highlighting` (binding-to-controller map `src/hook/binding-owners.ts`), `timeline-tab-ui` (BUS rows).

## What Changes

- New hook methods that read, per app, the root container's `IEventAggregator` (`eventLookup`, `messageHandlers`) and `ISignaler` (`signals`) through `getByName` and return a counts-only snapshot; listener rows are a second call for one selected name. Router channels (`au:router:*`) are marked `opaque` by the hook and list no subscribers (spike §14.4).
- Hook commands: open a subscriber in Sources (`inspect(fn)` through the debug host), log a subscriber or listener to the console (new `ConsoleLogTarget` kind), dispatch a signal.
- New panel tab **Messaging** (last tab): split pane with a names tree (Channels, Message types, Framework channels, Signals; one top level per app when there are several) and a detail pane with header, actions and a flat listener list. Muted "0 subscribers, disposed" rows, a neutral `+N` growth badge, empty/loading/error/no-match/Aurelia 1 states, tab-scoped window-level shortcuts (Ctrl/Cmd+F, Alt+O, Alt+C, Alt+L, Alt+Enter), container-query narrow layout.
- Snapshot refresh on tab show, Refresh, page navigation, and router `navigation-end` while the tab is visible. No polling, no live push.
- Timeline BUS row detail gets a "Show listeners" link that opens Messaging filtered to the channel.
- Fixture: a page component subscribing to `counter:changed` in `attached` and disposing in `detaching`, one message-class subscription, one `subscribeOnce`, a `& signal:'refresh'` binding inside a routed component, a value converter with `signals: ['locale']`.

Decisions on the UX open questions (recorded, PO may flip): framework channels are **shown** by default (group collapsed); the growth badge is kept; the Channels group carries the `title` "Root container only".

Reduced scope from the spike: router subscribers cannot be named or opened; `subscribeOnce` entries are plain `anonymous` rows (count only); message-type names may be minified. Out of scope: publishing a message with a payload, live push, child-container event aggregators, `@aurelia/state` subscribers, observer/`@watch` subscribers, DOM listener bindings, `tree-view` virtualisation.

Aurelia 1: **Not supported in this version.** The tab shows "Not supported in this version" / "The Messaging tab supports Aurelia 2." and makes no messaging eval.

## Capabilities

### New Capabilities
- `message-bus-inspection`: page-hook reading of event aggregator channels, message types and signals, listener detail, owner mapping, Open in Sources target, log and dispatch commands.
- `messaging-tab`: the Messaging panel tab UI (layout, states, interaction, keyboard, accessibility, freshness).

### Modified Capabilities
- `devtools-panel`: the feature tab list gains Messaging as the sixth and last tab (tab list and wrap scenarios).
- `timeline-tab-ui`: BUS row detail gets the "Show listeners" link.

## Impact

- Hook: new `src/hook/messaging.ts`, wired in `src/hook/install.ts`; `console-refs.ts` gains the listener target.
- Shared: `src/shared/types.ts` (`MessagingSnapshot`, `MessagingListener`, hook method signatures, `ConsoleLogTarget` kind); `docs/team/architecture.md` §4/§4.1 rows.
- UI: new `src/panel/tabs/messaging-tab.{ts,html,css}`, `PANEL_TABS` and `src/panel/main.ts` registration, `src/sidebar/sidebar-debug-host.ts` and `src/sidebar/devtools-shell.ts` methods, Timeline BUS detail link.
- Tests: bun unit tests (hook + UI), Playwright hook and panel-bridge e2e on the production fixture, CDP real-DevTools e2e for Open in Sources and Show listeners.
- No new dependencies.
