## Context

Code read on HEAD `e5a9e1bb`; Aurelia source read in `e2e/fixtures/aurelia-app/node_modules/@aurelia/runtime-html` 2.0.0-rc.2 (no aurelia-core checkout on this machine). Contracts (docs/team/architecture.md section 4): `getAppRecords` is the single page-side source of app roots; the panel pulls `getApps` through eval. `types.ts` addition: `AppSummary.hydrated?: true`.

- `aurelia.ts:108-117` `hydrate()`: `new AppRoot({ host, component, ssrScope }, container, this._rootProvider, false)` then `appRoot.activate()`. No `Reflect.set(host, '$aurelia', …)`, no `au-started` (both are in `start()`, 128-139). `aurelia.root` throws `root_not_found` after a hydrate alone (`_root` and `next` unset, 29-37), so the record must not hand out the real `Aurelia`.
- `app-root.ts:96` prepares the root provider in the constructor; `:131-139` creates the root controller with `Controller.$el(…, ssrScope)`; `controller.ts:261-263` keeps it as the public `ssrScope`; `:501-505` adopts the existing DOM instead of cloning.
- `src/hook/apps.ts:11-35`: pre-hook apps first (from `au-started`); with no live pre-hook app, a DOM scan for `el.$aurelia`; Aurelia 1 hosts from `el.aurelia.root`.
- Consumers read `record.aurelia?.root?.controller` (install 140, 559, 754; leaks 134; memory 146; messaging 189; creations 82) and `record.aurelia?.container` (plugins `builtins.ts:10`, `i18n.ts:9`), so `{ root: { controller, host }, container }` is enough for Aurelia 2 code; the Aurelia 1 paths (`aurelia.root.view`, `aurelia.root` as a v1 controller) never see a version 2 record.
- Detection: the DevTools page's `DETECTION_EXPRESSION` and the detector's `probeAfterLoad` both scan for `el.$au`, so a hydrated page is detected without `au-started`; the pre-hook never posts `detected` for it.
- Production mangling: `parent`, `host`, `container` and `ssrScope` are public Controller fields, not mangled.

## Verify first

1. Fixture markup: render the fixture's hydrate component once with `Aurelia.app(…).start()` on a scratch page (not committed), copy the host's `innerHTML` with its markers, and confirm `hydrate()` adopts it with no console error and live bindings (click changes the text). If rc.2 needs an AOT definition (`needsCompile: false`) for hydrate, compile the template at runtime in `hydrate.ts` before the call rather than adding a package.
2. The manifest shape for a root with one child element and no template controller: `{ name: 'ssr-app', children: [{ name: 'ssr-child', children: [] }] }` per `templating/ssr.ts:66-86`; check `adoptNodes` and `findTargets` accept it.
3. The DevTools page's detection and the toolbar icon on `hydrate.html` with DevTools closed and open (the pre-hook posts nothing there).
4. That no consumer calls `record.aurelia.start`, `stop`, `isRunning` or `root.activate` on a version 2 record (`grep -rn "record\.aurelia\.\|r\.aurelia\." src/hook`).
5. Measure `build/hook.js` after the build against items 1 and 2 (expected about 249,593 of 249,800).

## Decisions

**D1 Fallback.** In the existing `!live.length` loop of `getAppRecords`: `else if ((c = el.$au?.['au:resource:custom-element']) && !c.parent && c.host === el)` push `{ aurelia: { root: { controller: c, host: el }, container: c.container }, container: c.container, host: el, version: 2 }`. It runs only when no app started through `start()` (the same condition as today's `$aurelia` scan), so a page that starts one app and hydrates another shows only the started one (shortcut comment: upgrade when a user has such a page). An `enhance()` root has the same shape and is found too; that is not specced or tested.

**D2 Flag.** `install.ts` `getApps` adds `hydrated: !!c?.ssrScope || undefined` where `c` is already the root controller.

**D3 Overview.** `appCards` maps `hydrated: !!app.hydrated`; the header gets `<span if.bind="card.hydrated" class="overview-muted">Hydrated</span>` after the host tag. No new fact row, no new CSS.

**D4 Fixture.** `e2e/fixtures/aurelia-app/hydrate.html` holds the pre-rendered markup inside `<ssr-app>` and loads `/src/hydrate.ts`, which defines `ssr-app` (`count` with an increment button and one `ssr-child`) and calls `Aurelia.hydrate({ host, component, ssrScope: <hand-written manifest> })`. `vite.config.ts` gets `build.rollupOptions.input: { main: 'index.html', hydrate: 'hydrate.html' }`. No router, store or plugin on that page.

## Byte budget

Prototype on HEAD: +210 bytes (`apps.ts` fallback and the `hydrated` flag). Totals: 249,030 - 128 (item 1) + 481 (item 2) + 210 = about 249,593 of 249,800. If over, item 2's description is shortened first; the bar is never raised.
