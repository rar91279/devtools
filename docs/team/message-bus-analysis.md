# Message bus listeners: what we can show

Owner: Project Owner. Status: decided, input for the Analyst (openspec change) and the roadmap section "Next: message bus listeners".
User request: "a panel showing the listeners of Aurelia's message bus (EventNotifier, BindingSignaler ...)". Aurelia has no `EventNotifier`. The real buses are `IEventAggregator` (kernel) and `ISignaler` (runtime-html, `BindingSignaler` in Aurelia 1).
Sources: Aurelia runtime in `tmp/aurelia/packages` (paths below are relative to it), `docs/team/aurelia-capabilities.md`, `docs/team/angular-devtools-analysis.md`, `docs/user-guide.md`, and the production build of `e2e/fixtures/aurelia-app`.

## 1. Decision

**Adopt** one feature, `message-bus-tab` (P2, M): a "Messaging" tab in the Aurelia panel that lists, per app, the event aggregator channels and message types with their subscribers, and the signals with the bindings that listen to them. It answers "who is listening right now", which nothing we ship answers today. The Timeline answers "what was published when". The reactivity graph answers "what depends on this property".

## 2. Mechanisms

Mangling rule (capabilities §0.1): Aurelia's prod dist mangles `_`-prefixed members, and app bundlers rename classes. Every field we rely on below is public and has no `_` prefix. In the fixture's production bundle (`e2e/fixtures/aurelia-app/dist/assets/*.js`), `eventLookup`, `messageHandlers`, `signals`, `dispatchSignal`, `addSignalListener`, `partBindings` and `targetEvent` all appear by name. We reach the instances through DI by interface name (`getByName(container, 'IEventAggregator' | 'ISignaler')`, `src/hook/di.ts`), never by class name.

| # | Mechanism | How the hook reads listeners | Robust in prod | Decision |
|---|---|---|---|---|
| M1 | `IEventAggregator`, string channels | `ea.eventLookup: Record<channel, Function[]>` (`kernel/src/eventaggregator.ts:30`) | yes, public field | **adopt** |
| M2 | `IEventAggregator`, message-type subscriptions | `ea.messageHandlers: Handler[]`, each with `type` (the class) and `cb` (`eventaggregator.ts:9-13, 32`) | yes; `type.name` is the app's class name, so it may be minified | **adopt** |
| M3 | `subscribeOnce` | a normal entry whose function is Aurelia's wrapper closure (`eventaggregator.ts:156-159`); the user callback is closed over and cannot be reached | n/a | **adopt as a count only**: no "once" label, no source link to user code |
| M4 | Router channels `au:router:*` | the same `eventLookup`: `router/src/router-events.ts:59`, `router.ts:223`, `current-route.ts:29`, `route-context.ts:252`, `resources/load.ts:51` (and `router-direct` channels) | yes | **covered by M1**, grouped as "Framework" (prefixes `au:` and `i18n:`), hidden by a toggle |
| M5 | `ISignaler` and `& signal` | `signaler.signals: Record<name, Set<ISubscriber>>` (`runtime-html/src/signaler.ts:9`). Listeners come from the `signal` binding behavior (`resources/binding-behaviors/signals.ts:21-34`), value converters with `signals` (`binding/binding-utils.ts:143-154`) and debounce/throttle `signals` (`binding-utils.ts:369-379`, a plain `{ handleChange: flush }`) | yes | **adopt** |
| M6 | `@watch` and observer subscribers | `ComputedWatcher`/`ExpressionWatcher` in `controller.bindings`, `observer.subs` | yes | **reject here**: per-property dependencies belong to `reactivity-graph` (A5) |
| M7 | DOM listeners from `.trigger`/`.capture` | `ListenerBinding` in `controller.bindings`: `ast`, `target`, `targetEvent` public; `capture`/`prevent` sit in `_options`, mangled and not in the namecache (`binding/listener-binding.ts:45, 66-76`) | partly | **reject**: the inspector Template section already lists them per component, the Timeline Events layer shows them firing, and the capture flag is unreadable in prod. In Aurelia 2 `.delegate` comes from `@aurelia/compat-v1` (`compat-v1/src/compat-event.ts`) |
| M8 | `@aurelia/state` subscribers | `Store._subs: Set` (`state/src/store.ts:8`), mangled and not in the namecache; only a structural scan (an own Set whose entries have `handleStateChange`) would find it | fragile | **adopt-later** as a subscriber count in the Store tab, not in this view |
| M9 | Lifecycle hooks and app tasks | `@lifecycleHooks` and `AppTask` are DI registrations, not a bus | n/a | **reject**: Services shows the registrations, Timeline shows the lifecycle |
| M10 | Aurelia 1 `EventAggregator` and `BindingSignaler` | the v1 classes have the same `eventLookup`/`messageHandlers`/`signals` shape (from knowledge, not verified in `tmp`) | unverified | **adopt-later**, after the v2 version ships; the tab shows "Aurelia 2 only" on v1 |

### What a row can say

- **Channel subscriber** (M1): a bare function. Label it with `fn.name` (`bound handleCounterChanged`, `onChange`) or `anonymous`. "Open in Sources" runs `inspect(fn)` in the page, which jumps to the function even when it is an arrow. A closure cannot be attributed to a component, so the view does not try to.
- **Type subscriber** (M2): label with `handler.type.name` and the callback's name; Open in Sources on `handler.cb`.
- **Signal listener** (M5): a binding. Label it with its kind and unparsed `ast` (`unparseExpression`, `src/hook/install.ts`). `InterpolationPartBinding` points to its parent through the public `owner`. The owning component comes from a binding-to-controller WeakMap filled by walking `controller.bindings` (and `partBindings`) in the tree; clicking it selects the component. A `{ handleChange }` without `ast` shows as "debounce/throttle flush".
- **Empty channels**: `dispose()` splices the handler but leaves `eventLookup[channel] = []`. Show these as dimmed "0 subscribers" rows: a channel that keeps growing after navigating away and back is a leaked subscription, the most useful thing this view can reveal.

## 3. Boundaries with existing and planned work

| Surface | Answers | This view |
|---|---|---|
| Timeline, Event bus layer (`src/hook/timeline.ts` `patchBus`, user guide "Event bus") | which messages were published, when, with how many subscribers | which subscribers exist now. The BUS row detail gets a "Show listeners" link into this tab (S) |
| Services tab | which DI registrations and instances exist | the internals of two specific singletons, `IEventAggregator` and `ISignaler` |
| `reactivity-graph` (A5) | per property: bindings, watchers and getters that read it (`obs.o`, `observer.subs`) | per channel or signal name: who is subscribed. No observer subscribers here |
| `update-highlighting` (A3) | which components update | nothing. It shares the binding-to-controller WeakMap with M5 |
| Inspector Template section | the bindings of one component, including listener bindings | signal listeners across all components, grouped by signal |

Shared hook helpers: `getByName` and `protoOf` (`src/hook/di.ts`), the app records `v2Records()` already used by the timeline, `unparseExpression`, the `aui-N` id registry, and the binding-to-controller map that A3 introduces (whichever of A3 and this ships first adds it). "Log to console" on a subscriber reuses `console-references` (A1) when it has landed.

## 4. Feature `message-bus-tab` (P2, M)

Scope. A "Messaging" tab in the Aurelia panel (panel only, not the Elements sidebar), Aurelia 2 only, with an app selector when the page has several apps. Section "Event aggregator": one row per channel and one per message type, sorted by name, each with its subscriber count, expandable to the subscribers (name or `anonymous`, Open in Sources). Framework channels (`au:`, `i18n:`) are grouped and hidden behind a "Show framework channels" toggle, on by default. Empty channels show dimmed. Section "Signals": one row per signal name with its listener count, expandable to the listening bindings (kind, expression, owning component as a link that selects it in Components), and a "Dispatch" button that calls `signaler.dispatchSignal(name)`. The data is a snapshot: it loads when the tab opens, on Refresh, and after the inspected page navigates. A filter box filters channel and signal names. Out of scope: publishing a message with a JSON payload (adopt-later), live push updates, Aurelia 1, store subscribers, observer subscribers. No new dependency; Aurelia 2 components and `tokens.css` colours only.

Fixture additions: a page component that subscribes to `counter:changed` in `attached` and disposes in `detaching`; one message-class subscription (`ea.subscribe(CounterChanged, ...)`); one `subscribeOnce`; a binding with `& signal:'refresh'` and a value converter with `signals: ['locale']`.

Acceptance hints:
- Hook unit test (bun, mangled-shaped fakes): an EA-like object with `eventLookup` and `messageHandlers` and a signaler with `signals` produce the expected snapshot. A `Handler` with a minified `type.name` still lists. A `{ handleChange }` listener is labelled as a flush.
- Hook e2e (`page.evaluate` on the production fixture): the snapshot lists `counter:changed` with 1 subscriber while the page component is attached, and 0 after navigating away. It lists `au:router:navigation-end` as framework. It lists `refresh` with the binding expression and its owning component.
- Panel e2e (panel.html with the debug host, as the existing panel specs do): the tab renders both sections, the framework toggle hides `au:router:*`, the filter narrows rows, Dispatch on `refresh` updates the signalled text in the page.
- Needs real DevTools (the store-tab style e2e): "Open in Sources" opens the Sources panel at the subscriber (`inspect()` only works in an `inspectedWindow.eval` context), and the Timeline BUS row's "Show listeners" switches to this tab with the channel filtered.
- On an Aurelia 1 page the tab shows the "Aurelia 2 only" notice and makes no eval that throws.

Risks.
- Closures carry no owner, so channel subscribers are named, not attributed. Accepted: the name and the source link are enough to find the code.
- `subscribeOnce` entries point into Aurelia's wrapper, not the user callback.
- Child containers can register their own `IEventAggregator`. The first version reads the root container of each app only; a child-container EA is a documented gap.
- `eventLookup` and `messageHandlers` are public fields documented `@internal`, and `signals` is public; any of them could change. The hook guards each read and shows "not available" instead of throwing, as the other tabs do.
- Large apps can have hundreds of signal listeners. The snapshot sends counts first and the listener rows only when a row is expanded.

Effort: M. EA listing S, signals with owner mapping S-M, the tab UI S, fixture and e2e S.
