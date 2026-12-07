# Design

## Context

On Aurelia 2 the Profiler times binding updates through the shared `updateTarget` wrap in `src/hook/updates.ts` (`profiling` gate, `profiler.begin`/`profiler.update`) and names them per component through `ownerComponent`; `wrapTemplates` (`src/hook/profiler.ts`) wraps `ITemplateCompiler.compile` ("<name> template compiled", kind `compile`) and `IRendering.render` for custom elements ("<name> rendered", kind `render`). On Aurelia 1, `updates.ts` patches for the profiler only when `!isV1()` (`onTreeChanged`, `profile`) and `ownerComponent` returns `null`; `wrapV1` wraps only the controller and view-model hooks and the composition engine. Round 17 `createV1BindingOwners()` (`src/hook/v1-bindings.ts`) indexes every v1 binding and its owning custom element, leaving out bindings that feed a template controller.

Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules/aurelia-templating/dist/native-modules/aurelia-templating.js`): `ViewCompiler.prototype.compile(source, resources, compileInstruction)` (`:1989`) is called once per template by `ViewEngine.loadViewFactory` with the registry entry's resources (`:2668`; `ViewResources.viewUrl`, `:3276`) and again, nested, for template-controller parts and slot fallbacks (`:1975`, `:2193`, `:3063`, `:3085`); `ViewCompiler` keeps `bindingLanguage` and `resources` (`:1982-1985`) and is a root-container singleton (injected by `ViewEngine`, `:2624`). `HtmlBehaviorResource.prototype.create(container, instruction, element, bindings)` (`:3113`) creates the view-model and the `Controller`, then for a custom element that does not lift content creates its view with `viewFactory.create(container, instruction, element)` (`:3145`). A routed or composed component reaches it from `CompositionEngine.prototype.createController` without an element (`:3789`). `BoundViewFactory.prototype.create` (`:1835`) creates template-controller views through the same `ViewFactory.prototype.create` (`:1902`). The root controller's `view.viewFactory` (`:1065`) is a `ViewFactory`; `root.behavior` is an `HtmlBehaviorResource`.

## Decisions

**D1 Updates.** `updates.ts`: `onTreeChanged` patches when `enabled || profiling` and `profile(profiler)` patches when `profiler` is set, on both versions (the two `!isV1()` checks go). `ownerComponent` on v1 answers `v1Owners.holderOf(binding)?.owner`, re-indexing once on a miss, else `null`. The profiler's update spans and the legend need no change.

**D2 Compile.** In `wrapV1`, while recording: the `ViewCompiler` instance is found with `v1Instance(root.container, (v) => typeof v.compile === 'function' && !!v.bindingLanguage)`; `patches.wrap(proto, 'compile', …)` runs `profiler.run('compile', label, undefined, …, name)` for the outermost call only (a depth counter; nested calls run the original inside the outer span). `name` is the file name of `args[1]?.viewUrl` without directory and extension (`components/counter.html` → `counter`); the label is `${name} template compiled`, trimmed when the name is empty.

**D3 Render.** In `wrapV1`, while recording: `HtmlBehaviorResource.prototype.create` (`methodOwner(root.behavior, 'create')`) sets a mark `{ name: this.elementName }` when `this.elementName` is set and `this.liftsContent` is not, runs the original, and clears the mark in `finally`. `ViewFactory.prototype.create` (`methodOwner(root.view.viewFactory, 'create')`) takes and clears the mark; with a mark it opens a `render` span "<name> rendered" (`profiler.enter`), runs the original and closes the span (`leave`, or `fail` and rethrow); without a mark it runs the original only. After `HtmlBehaviorResource.prototype.create` returns a controller, the span gets `componentId = getInstanceId(controller)`. So a template-controller view or a cached view of an element with no mark gives no row, and the view-model constructor is not inside "rendered", as on v2.

**D4 Names.** `triggerOf` is unchanged: an activity that a v1 update opens is named "Updates" (as on v2), and "Activity" stays for v1 activities without an event, update, navigation or activation.

**D5 Restore.** D2 and D3 use `patches.wrap`, so `stop` restores `compile`, `HtmlBehaviorResource.prototype.create` and `ViewFactory.prototype.create` with the other v1 patches. D1 uses the existing `wrapOnce` of `updateTarget` (one flag check while neither tracking nor profiling).

## Copy

No new text. Rows and details are the v2 ones: "<name> template compiled" with "first use only", "<name> rendered", "<name> · <n> binding updates · <time>"; legend buttons "Templates" and "Updates".

## Risks

A template compiled before recording started (most v1 templates compile at app start) gives no compile row; Reload and profile on v1 records components only once the app has started, so app-start compiles stay invisible there (roadmap "Left out"). A plugin that calls `ViewFactory.prototype.create` directly between a mark and its view creation would take the mark; the mark lives only for one synchronous `HtmlBehaviorResource.create` call.
