## Why

Round 79 item G13 of `docs/team/parity-research-2026-12-21.md`: Angular DevTools shows per node whether it was hydrated and reports hydration mismatches. Round 74 (`hydrated-apps`) detects `Aurelia.hydrate()` roots and shows "Hydrated" on the Overview; there is no per-component status.

Aurelia 2 (`@aurelia/runtime-html` 2.0.0-rc.2) sets `controller.ssrScope` on a custom element controller that adopts server HTML (`Controller.$el` with an `ssrScope`, then `adoptNodes(host)` instead of `createNodes`). Template controllers (`if`, `repeat`) clear their `ssrScope` after hydration whether or not they adopted views, so only custom elements can be told apart. Mismatches throw AUR0822, AUR0823 and AUR0824 ("SSR hydration error: manifest declares … but …"), which the always-on Errors recording already records with their AUR docs links.

## What Changes

- The inspector's Definition section (collapsed, read on demand through `getDefinition(id)`) gets a "Server HTML" row in apps started with `Aurelia.hydrate()`: "Adopted" when the element took over the server's DOM, "Rendered in the browser" when it was created on the client after hydration. Apps without hydration show no row (empty means hidden).
- Mismatch: no new notice. The Errors recording already lists AUR0822-0824 with the AUR docs link and the component; a unit test pins it and the docs say where to look.
- Aurelia 1 has no hydration; the row never shows there.
- UX noise check (UX expert, 2026-12-21): no tree badge (every element of a hydrated app would carry it), no Overview change; one row in a collapsed section, only on hydrated apps.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `component-inspector`: the Server HTML row of the Definition section.

## Impact

`src/hook/definition.ts` (`definitionInfo`), `src/shared/types.ts` (one optional field), `src/sidebar/components/inspector-view.ts|html` (row); unit `tests/hook-definition*.spec.ts` (or where `definitionInfo` is tested), `tests/inspector-view.spec.ts`, the error-recording unit for AUR0822; e2e (written, QA runs) `e2e/tests/hydrated-app-devtools.spec.ts`; docs `docs/user-guide.md` (Definition section, hydrated apps), `components.adoc`, `overview.adoc` where Hydrated is described. `build/hook.js` about +60 (read on demand only). No dependency, permission or manifest change.
