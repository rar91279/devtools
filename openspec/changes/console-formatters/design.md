# Design

## Context

HEAD `d2340510` (names binding, lines not). Nothing in `src` defines `devtoolsFormatters`. `console-refs.ts` defines `$au0`-`$au4` as getters returning `getController(id)?.viewModel` (:66). `install.ts` keeps controller → id in `controllerToInstanceId` (:72) and assigns ids in `getInstanceId` (:82-96); `findByViewModel` (:360-366) walks `instanceRegistry.keys()` through `getControllerByInstanceId`. The property deny list is `denyListProps`, passed to `createComponentInfo` and `createDebugValues`. The DevTools-closed handler starts at :450.

## Decisions

**D1 Module.** New `src/hook/console-formatter.ts`: `createConsoleFormatter({ win, idOf, controllerOf, denyListProps })` returns `{ install() }`. `idOf(viewModel)` is the view-model map's `get`; `controllerOf(id)` is the guarded `getControllerByInstanceId` (item 1), so a removed component during a leak check reads as gone.

**D2 View-model map.** A `WeakMap<object, string>` filled in `getInstanceId` from `controller.viewModel` (Aurelia 2) or `controller.viewModel` / `bindingContext` (Aurelia 1) when the id is assigned. It holds ids, never controllers, so an Aurelia 1 controller is not kept alive by its view-model. `findByViewModel(vm)` becomes `controllerOf(map.get(vm))`.

**D3 Header.** `header(obj)`: inside `try`, `const id = idOf(obj)` (one `WeakMap.get`; no property read on an arbitrary object, so a Proxy's traps and a logged object's getters are never touched); `null` when absent or when `controllerOf(id)` is `null`. Otherwise JsonML `['span', {}, '<ClassName> ', ['span', { style: <muted> }, '<tag>']]`, the class name from the definition (Aurelia 2 `definition.Type.name`, Aurelia 1 `behavior.target.name`) and the tag from the definition name. `hasBody` returns `true` for the same objects.

**D4 Body.** Rows in this order: the bindables from the controller's definition (Aurelia 2 `definition.bindables`, Aurelia 1 `behavior.properties`), then `Object.keys(obj)` not already listed, without `$`-prefixed keys, `__observers__` and `denyListProps`. A value is read only for a data property, a bindable, or a key with an Aurelia observer (`obj.$observers?.[key]` on 2, `obj.__observers__?.[key]` on 1); any other accessor shows `(getter)` and is not called. Each row is `['div', {}, key + ': ', ['object', { object: value }]]`, so the Console renders and expands the value itself. At most 100 rows, then "… N more". Last row `$controller`. A read that throws shows `(error: <message>)` for that row.

**D5 Install.** `install()` sets `win.devtoolsFormatters = [...(existing array or []), entry]`, where `entry` carries a non-enumerable marker; a second install finds the marker and adds nothing. A non-array `devtoolsFormatters` is left untouched (the page owns the name). Every function on the entry is wrapped in `try` and returns `null` on error, so the Console never shows "Custom Formatter Failed" for this entry. The DevTools-closed handler leaves the entry in place: it costs nothing until the Console renders.

**D6 No setting.** The extension cannot read Chrome's "Enable custom formatters", and a control that may never work is hidden by rule, so there is no Settings line; the guide explains Chrome's switch.

Recorded default (user "proceed", 2026-12-11): the formatter is always on while the hook is in the page; it formats view-models only, bindables first, and never calls a getter Aurelia did not install.

## Risks / Trade-offs

- [Runs for every object the Console shows once the setting is on] One `WeakMap.get` per object; measured on 100 000 objects.
- [Aurelia 2 bindables may not be own accessors on the instance] They are read through the definition's bindables list (D4), so the order and the read hold either way.
- [Rendered Console output cannot be asserted headless] The e2e asserts the page side (`devtoolsFormatters` entry, `header` and `body` output); a Console screenshot is taken by hand or left out and said so.

## Results

(filled by the build)
