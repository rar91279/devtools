# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `install.ts` armed block (:412-431): with `armed.profile` it calls `profiler.start()`, installs `trapFirstController` (Aurelia 2: `$au`/`$aurelia` setters on `Node.prototype`, `startup.ts:5-30`) and adopts Aurelia 1 roots only on `aurelia-composed` (:429-430).
- `profiler.ts` `wrapV1(root)` (:271-294) needs a root controller for `methodOwner(root, 'bind')` and `root.container`; `wrapV1Templates(root)` (:220-268) uses `root.container` (compiler), `root.behavior` (`HtmlBehaviorResource.create`) and `root.view.viewFactory`. `adopt(root)` (:553-555) dispatches by `root.behavior`.
- aurelia-framework `Aurelia.prototype.setRoot` calls `_configureHost`, which sets `this.host.aurelia = this` and only then `engine.compose(instruction)` (aurelia-framework `setRoot`, `_configureHost`). `aurelia.container` and `aurelia.resources` (a `ViewResources` with `elements`) exist from the constructor.

## Decisions

**D1 Trap.** `trapV1Aurelia(win, found)` in `startup.ts`, beside `trapFirstController`: if `Node.prototype` already has an own `aurelia` descriptor it does nothing (a page's own definition wins); otherwise it defines a configurable accessor whose getter returns `undefined` and whose setter defines the own data property on `this` (writable, enumerable, configurable), removes the trap, and calls `found(value)` when `value?.container` and `value?.resources` exist. It returns an untrap function. Installed only on an armed Reload and profile (ASK USER default), removed by the first set, by `aurelia-composed` and by the existing `onAppEvent` untrap.

**D2 Container part.** `wrapV1` splits: `wrapV1App(container, resources)` wraps `ViewCompiler.compile` (from `v1Instance(container, …)`), `CompositionEngine.ensureViewModel` through `wrapV1RouteViewModels` (from `v1-router-hook-owners`), and `HtmlBehaviorResource.prototype.create` from the first element of `resources.elements`; the `create` wrap, on the first controller it returns, calls `wrapV1Controller(controller)` (the `bind`/`attached`/`detached`/`unbind` wraps and `ViewFactory.create` from `controller.view.viewFactory`). `wrapV1(root)` = `wrapV1App(root.container, root.view?.resources …)` + `wrapV1Controller(root)`, so the composed-root path keeps today's behaviour. `profiler.adoptV1App(aurelia)` calls `wrapV1App` while recording. Patches are idempotent per prototype (`patches.wrap` already skips a wrapped owner).

**D3 Install.** The armed block installs `trapV1Aurelia(window, (aurelia) => profiler.adoptV1App(aurelia))` beside the Aurelia 2 trap; the `aurelia-composed` adoption stays as the fallback (an `enhance()` app or a page whose `host.aurelia` was set before the hook ran).

## ASK USER (recorded default)

- The trap is installed only on an armed Reload and profile, never on a normal load. Default: yes.

## Measurement

No recording path changes for normal use (the trap exists only during an armed reload; the wraps are the same as today once adopted). The e2e records the app-start activity duration once for the QA report.

## Risks

- A `Node.prototype` setter during start-up: the setter only defines the own property and returns; any `aurelia` write on another node before the host's is passed through the same way, and `found` ignores values without `container` and `resources`. Unit tests cover both.
- Compile rows at start may be many on a large app; the existing per-activity caps apply.
