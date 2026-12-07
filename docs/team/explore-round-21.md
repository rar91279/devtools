# Exploration for round 21

Date 2026-12-07. Owner: Project Owner with the Architect. User request (2026-12-07): "deffer Copy as Markdown, for the inspector, a Profiler activity and a Timeline row for a long time; Explore Data flow through repeat and with scopes; Explore Overview page, Resources view, deeper editing, a Scope chain section; Explore Aurelia 1 router details: child-router matching, and Router entries on the Performance track; for 21". Include or backlog under the earlier user rule "let project owner decide about including or backlog".

Read-only exploration: nobody ran a build, a test or e2e (a round 20 build runs in the same tree). Every defect below comes from reading the code and must be confirmed by QA or by the item's first failing test. Framework line numbers are for the fixture installs: Aurelia 2 `e2e/fixtures/aurelia-app/node_modules/@aurelia/*` (2.0.0-rc.2), Aurelia 1 `e2e/fixtures/aurelia1-app/node_modules/*`. Extension line numbers are pre-round-20; round 20 moves `install.ts` code into `expression.ts`, `debug-values.ts`, `component-info.ts` and others, so the function names are binding, the line numbers are not.

Result: roadmap "Next: round 21" (items 1-6), "Draft: round 22", architecture §27 (R21-1 to R21-7), `backlog.md` "Deferred long-term".

| Topic | Decision | Round 21 item |
|---|---|---|
| Copy as Markdown | Deferred long-term (user) | none |
| Scope chain section | In, also fixes two shipped Repeat context defects | 1 `scope-chain` (S-M) |
| Data flow through repeat and `with` | Slice A in (Comes from); slice B (Goes to into views) to round 22 | 2 `data-flow-scopes` (S-M) |
| Deeper editing | Slice A in; Map/Set and setters later; four gaps never | 3 `editing-gaps` (S-M) |
| Aurelia 1 router details | In, one change; includes a snapshot bug fix | 4 `aurelia1-router-details` (S-M) |
| Resources view | Round 22 (two slices) | none |
| Overview page | Not built; backlog #19 closed; two copy fixes into the slot if room | slot 6 |

## 1. Copy as Markdown

Backlog `round-16 candidates` 1 (from round 15 draft item 6 `network-and-markdown`): "Copy as Markdown" for the inspector, a Profiler activity and a Timeline selection, S. The user deferred it "for a long time". It leaves every candidate list and moves to `backlog.md` "Deferred long-term". It is not offered again in a round plan unless the user asks for it. No exploration was done.

## 2. Scope chain section (backlog deferred-round-3 #8)

What exists: a top-level "Repeat context" section (`inspector-view.html:174-183`, rows from `overrideContextOf`/`extractOverrideContext`, install.ts:2139-2175). It shows the own keys of one override context only. Elements selection falls back to `resolveOverrideContextFromNode` (install.ts:2038-2137). Nothing shows the scope chain or which scope supplies a name.

Defects found while reading:
- Aurelia 2: Repeat context is empty for every custom element inside a repeat. A CE's own scope is `Scope.create(vm, null, true)` (runtime-html index.dev.mjs:4787), and its override context is empty. `$index` lives on `controller.scope.parent` (activate, index.dev.mjs:4995-5008). The node fallback does not help, because `tryControllerContext` returns the empty but truthy context first. The fixture hint at `aurelia-app/src/app.html:25` promises "Repeat context ($index)" for user-card, and no e2e checks it.
- Aurelia 1: Repeat context shows `$index`, `$first` and the others but not the item (`user`). The item is on the bindingContext, which the section leaves out (templating-resources `createFullOverrideContext`, aurelia-templating-resources.js:434-446).
- Binding scope is read as `binding.scope || binding._scope || binding.$scope` (install.ts:835, 2893). Production Aurelia 2 builds mangle `_scope` to `s` (PropertyBinding index.mjs:2012 and the other bindings), which breaks architecture §1.4. `getFromScope` (install.ts:2822-2851) checks bindingContext before overrideContext and ignores `isBoundary`, while Aurelia checks the override context first (runtime index.dev.mjs:174-205).

Feasibility: moderate. Public fields only: `Scope.parent`, `bindingContext`, `overrideContext`, `isBoundary` (runtime scope.ts:13-19, unmangled in index.mjs:46-91), controller `scope`/`parent`/`definition`/`viewModel` (controller.ts:63-67), `Repeat.forOf`/`views` (repeat.ts:76-78), `With.value`/`view` (with.ts:20, 25), and `binding._scope ?? binding.s`. Aurelia 1: `createOverrideContext`/`getContextFor` (aurelia-binding.js:38-67), `binding.source` (aurelia-binding.js:4985-4993), the component's own view context marked by `__parentOverrideContext` (aurelia-templating.js:2843-2847).

Design: new `src/hook/scope-chain.ts` with `scopeOf(binding)`, `whereIs(scope, name, ancestor)` (a copy of v2 `Scope.getContext` and v1 `getContextFor`) and `framesOf(start)`, plus hook method `getScopeChain`. UI: an Internals subsection "Scope chain" after Reactivity, hidden when the chain has only the component's own frame. Repeat context reads the nearest repeat or `with` frame, which fixes both defects. Exact copy in roadmap item 1.

Risks: round 20 moves the code involved (into `component-info.ts` and `expression.ts`); build only after round 20 lands. Aurelia 1 cannot tell `with` from other context objects, so it says "Context object". Large repeat items must go through the existing value caps; never serialize `__items__`.

Decision: **in**, round 21 item 1, first of the two scope items. It fixes two shipped defects, and data flow (item 2) uses its module, which makes item 2 smaller. The `getFromScope` lookup order is fixed in the same change through `whereIs`, so the Template section's binding values agree with the chain. Scope chain rows are read-only and not loggable: Repeat context already logs the nearest frame (one place per action).

## 3. Data flow through repeat and `with` (backlog round-13 candidate 4, R12-5)

What exists: `src/hook/reactivity.ts` `getDataFlow`. `upstream` (171-198) adds the parent binding and continues only while the AST is an `AccessScope` of a bindable of the owner (line 193). For `<user-card repeat.for="user of users" name.bind="user.name">`, user-card's `name` shows one hop, "app · user.name", and the chain stops. `<x foo.bind="user">` shows "app · user", which wrongly names the repeat local as app's property. On Aurelia 1, `parentBinding` takes `binding.source.bindingContext` (line 161), the item's own `{}`, so the hop reads "? · user.name"; visible today on the v1 fixture (`aurelia1-app/src/app.html:25`). Downstream (207-226) reads only the component's own bindings and ends at "repeat · items"; the user guide states the limit.

Feasibility: moderate. Same public fields as topic 2, plus `Repeat.items`, `key`, `contextual` (repeat.ts:82-84). Do not use `_forOfBinding`, `_normalizedItems`, `_scopeMap` or `_localNames` (mangled). The item position is the view's index in `views` (`v.scope === S.scope`), not `$index`, which stops updating with `contextual: false` (repeat.ts:84, 491, 528, 657). Identify `with` by `context === tc.viewModel.value`, because `With.valueChanged` rebinds to a new scope and leaves `view.scope` stale (with.ts:27-41). Aurelia 1: the template controller is found through the comment anchor's `au.repeat`/`au.with` (aurelia-templating.js:3132, 3138, 3193), items via `viewSlot.children` (templating-resources repeat.ts:315), owner `repeat.scope.bindingContext` (repeat.ts:138-139).

Design: treat a repeat or `with` as one more hop. When the parent binding's root name resolves (through `whereIs`) to a repeat item or a `with` context, add a hop for the template controller's `items`/`value` binding (`repeat.for="user of users"`, note "item 2 of 4") and continue with that binding's source. Slice B (Goes to into repeat, `with` and `if` views, grouped and capped at 200 views) is the larger UI change.

Risks: the 50 ms budget per component (`e2e/tests/reactivity.spec.ts:65`) for slice B; "item 2 of 4" can go stale after a reorder until the next refresh; au-slot projection and promise locals end the chain rather than guess; a local shadowing an owner property (`users of groups`) is handled only if every check uses `whereIs`.

Decision: **slice A in** (round 21 item 2, after item 1): Comes from through repeat and `with`, Aurelia 2 and 1. It fixes the misleading "app · user" hop and the Aurelia 1 "?" owner. **Slice B to round 22** (Draft item 1): it needs the scope module in place, the view cap and grouping, and its own budget check. Architect decision: `DataFlowHop` gains only `note?: string` (and `depth?: number` in round 22); `mode` stays non-null. A contextual hop (`$index`) carries the repeat binding's mode (toView), so no badge logic and no spec about nullable modes changes.

## 4. Overview page (backlog deferred-round-3 #19)

What exists: everything an Overview would show already has one place. The major version is in the header (`panel-app.html:8`) and the Settings footer, which also has the extension version (`settings-page.html:123-127`). Counts are in Memory (`memory-tab.ts:15-22`). Plugins appear as the Plugins tab when a panel exists (`panel-app.ts:226-230`). Router and Store presence are in their tabs' empty states. Limits are explained where they apply or the control is hidden (design-constraints §10).

Feasibility: not worth it. Neither framework reports its package version at runtime: no version constant in `@aurelia/*/dist/esm/index.dev.mjs` or `aurelia-framework.js`; guessing from resource URLs fails under Vite pre-bundling and production bundles. An "Overview" would show "Aurelia 2" again, not "2.0.0-rc.2". A central "Not supported" list goes against design-constraints §10 and goes stale every parity round.

Decision: **not built; backlog #19 closed** ("covered by the Settings footer, the header, Memory and each tab's empty state"). Two copy faults found here go into the round 20 leftovers slot if it has room: the Messaging "Not supported in this version" notice (`messaging-tab.html:3-6`, already backlog round-3 feedback #8 and #14), and the stale popup text "look for the Aurelia tab under the Elements tab side pane" (`src/popups/enabled-v2.html`). The empty-inspector summary with links to tabs (`tool-comparison-round-14.md:83`) stays an idea for when users ask.

## 5. Resources view (backlog deferred-round-3 #20)

What exists: the Services tab marks `au:resource:*` keys as origin 'resource' with a "Resources" filter chip, off by default (`services.ts:46, 136-137`, `services-tab.ts:31-36`). Rows show the raw key, with no kind grouping and no use counts. Aurelia 1 elements and attributes are not DI registrations, so Services can never show them.

Feasibility: moderate, M in two slices. Every read is public or already used: `Container.find` (kernel di.container.ts:557-570, builds a Factory, never an instance), `Controller.container` (controller.ts:147), local `dependencies` registered on the element's container (controller.ts:246-247), resolver state through `resolverMap()`. Aurelia 1: `aurelia.resources` and each view's `ViewResources` maps (aurelia-templating.js:3272-3287, 2675), value converter and binding behavior instances created at registration (aurelia-binding.js:5144-5150, 5186). Never call `get` on a resource key: it would create the value converter singleton.

Risks: use counts cover rendered controllers only ("unused" must never read as "safe to delete"); a tenth tab; overlap with the Services chip (remove it, with a pref migration at `services-tab.ts:86`).

Decision: **round 22** (Draft items 2 and 3, both slices together, so the tab ships with "Used in"). Value is low-medium and round 21 is full with the four requested topics that fix shipped defects. Round 22 removes the Services "Resources" chip (ASK USER, default yes).

## 6. Deeper editing (backlog deferred-round-3 #9)

What exists: top-level edits through observers (`watch.ts:58-73`), nested edits by path with Add and Delete (round 14 `deep-editing`, `property-path.ts`), edits inside groups of 100, Store leaf edits (round 15), top-level Services State edits.

Gaps found: null and undefined rows are never editable (the hook sets `canEdit` only for string, number and boolean, install.ts:2990-2997), so `selectedUser = null` cannot be set; an invalid number is reverted without a message; custom attribute bindables are read-only (`inspector-view.html:169` has no `editable` binding) although the attribute has an `instanceId`. A latent bug: `evalHook` encodes every argument with `JSON.stringify` (`sidebar-debug-host.ts:1758`), so `Infinity`, `-Infinity` and `1e999` arrive as `null`, `NaN` cannot be set, and a bigint would throw inside `commitEdit` and leave the row pending.

Feasibility: moderate. Aurelia 2 bindable writes go through `$observers[name].setValue` with coercion (runtime-html index.dev.mjs:5616-5660, 3519-3520); Aurelia 1 bindables are prototype accessors that call the observer (aurelia-templating.js:394-413, 429), so the shared paths work on both.

Decision: **slice A in** (round 21 item 3, `editing-gaps`): the encoding fix, editable null/undefined rows with typed input, the invalid-number and invalid-boolean messages, editable custom attribute bindables. **Later** (candidates): Map and Set entry editing (M, needs a stale-index guard; pairs with backlog #13), setters in the Computed section (S-M), nested Services State editing. **Never**: replacing a whole object or array as JSON (orphans observers and other holders), renaming keys, string-to-number switching on string rows (a second edit mode), Store Add and Delete, editing scope or override-context values.

## 7. Aurelia 1 router details

What exists: Check match asks the app router only: `testV1` (`router.ts:439-446`) strips `/*childRoute` and drops the rest of the path, so `reports/q1` answers "Matches reports". Aurelia 2 `testV2` drops `$$residue` the same way. On the Performance track, Aurelia 1 has zero-width Router marks per `pushState`/`replaceState`/`popstate` (`timeline.ts:569-576`), and its `router:navigation:*` publishes appear on the Messages track (`timeline.ts:355-358`), against performance-track "Messages track" ("non-router channel"). `recordV1Navigation` (`timeline.ts:316-341`) already builds `au:router:navigation-*` events through `v1NavigationEvent`; only the track is not fed.

Pre-existing bug found: on any v1 URL with a child segment, the Router tab shows no active route and drops the child router's rows. aurelia-router recognizes such a path through `_childRecognizer`, whose entry is a JSON clone `withChild` (`route: '<path>/*childRoute'`, `hasChildRouter: true`, aurelia-router.js:716-728), and stores it as `currentInstruction.config` (`config: first.config || first.handler`, :868). `routeNodes` compares `instruction.config === cfg` (`router-v1.ts:64`), which never holds then. The unit test fakes the original config and the v1 fixture has no child router, so neither catches it.

Feasibility: easy. Child routers are reachable only through `currentInstruction.viewPortInstructions[*].childRouter` (aurelia-router.js:66, 76); there is no list of child routers. `recognize` is read-only; `_createNavigationInstruction` must never be called (runs user `navigationStrategy`). `processing` and `success`/`canceled`/`error` carry the same outer instruction (aurelia-router.js:2043, 2104-2131), so spans pair one per navigation.

Decision: **in**, round 21 item 4, one change (`aurelia1-router-details`): v1 Router spans (and no router channels or history marks on the track), the snapshot fix, child-router Check match with `rest` on both versions, and a child router in the v1 fixture. Aurelia 2 descent into child route contexts is not designed (not verified); v2 only gains `rest`. Removing the v1 history marks changes what a v1 app without aurelia-router sees (no Router entries, as on v2): ASK USER, default yes.

## Round 21 candidates weighed

- Soak check: **in** as item 5 (S, test only). It was deferred "until round 20 has moved the code" and is now due. It runs outside the default suite (`SOAK=1`, ten minutes).
- v1 Timeline branch into `v1-timeline.ts`: round 22 (Draft item 4). Item 4 changes `recordV1Navigation` and `patchHistory` first; the move then carries the final shape.
- Guard helper, review nits 1, 2, 3, 6, 7, 9: stay candidates; no item touches their lines.
