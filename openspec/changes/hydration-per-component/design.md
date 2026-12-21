## Context

Read on HEAD `bd8eff84` and `node_modules/@aurelia/runtime-html` 2.0.0-rc.2 (`dist/esm/index.dev.mjs`).

- `Controller.$el(…, ssrScope)` sets `controller.ssrScope` when the hydration passes one; `_hydrateCustomElement` then calls `adoptNodes(host)`. No code clears `ssrScope` on custom element controllers; `if`, `else` and `repeat` set theirs to `undefined` after hydrating (adopted or not).
- `src/hook/install.ts` `getApps` already reads `!!root.ssrScope` for the Overview "Hydrated" fact.
- Fixture: `e2e/fixtures/aurelia-app/src/hydrate.ts` (`ssr-app` with one `ssr-child`, manifest for both); `e2e/tests/hydrated-app-devtools.spec.ts`.
- Errors: AUR0822-0824 are thrown through `createMappedError`; the error recording keeps the AUR code and links it.

## Verify first

1. On the hydrate fixture, `ssr-app` and `ssr-child` controllers keep `ssrScope` after start (unit with the same manifest through `@aurelia/testing`, or read the fixture in the e2e).
2. An element created after hydration (for example by a later `if` turning true) has no `ssrScope`; if the fixture has none, the unit test builds one.
3. A thrown AUR0822 lands in the Errors recording with its docs link (unit through the existing error-recording tests).

## Decisions

**D1 Where.** The Definition section row "Server HTML", after Shadow DOM: read on demand, so no cost on tree reads or for apps without hydration.

**D2 Values.** The hook's definition answer adds `ssr?: 'adopted' | 'client'`, set only when the component's app root has `ssrScope`: `'adopted'` when the controller has one, else `'client'`. Rows: "Adopted" with the title "This element took over the HTML the server sent", "Rendered in the browser" with the title "Created on the client after hydration".

**D3 Mismatch.** No new notice; the docs point to the Errors list for AUR0822-0824.

## Not done

- Per-node status for template controllers (`ssrScope` is cleared either way after hydration).
- A tree badge or overlay for hydrated nodes (noise).
- A Transfer State view (Aurelia has none).
