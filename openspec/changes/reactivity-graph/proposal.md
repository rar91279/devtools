## Why

Developers cannot see which template bindings, `@watch` watchers and getters depend on a view-model property, or what a getter reads, so "why did this re-render / why didn't it" needs breakpoints. Angular DevTools answers this with its signal graph. The spike (`docs/team/aurelia-capabilities.md` §13.2) showed that Aurelia 2 exposes the data through mangling-safe names (`binding.obs.o`, observer `o`/`k`, `vm.$observers`), so a list view is cheap and safe to build now.

Roadmap feature id: **`reactivity-graph`** ("Next: inspired by Angular DevTools" #6, analysis A5). This change is **step 1, the list**. The hand-rolled SVG graph is step 2 and gets its own change, reusing the same hook data.

Dependencies: the shared `<inspector-view>` (`component-inspector`) and its per-section `apply()`/`retry()`/`sectionErrors` (there is no lazy-section lifecycle today: `loadEnhancedInfo()` loads every section eagerly, so this change adds its own expand-gated load), `<tree-view>` (`component-tree-ui`), the Template section and its binding ids, the id-based component registry (`aui-N`), and the existing `property-changed` push. No dependency on `update-highlighting` beyond its shared production fixture setup (`build:prod` -> `dist-prod`, Playwright `webServer` on port 4174, its design D9): reuse it, or add it here exactly as specified there if this change lands first.

## What Changes

- New hook method `getReactivity(componentId)` returns, per observed own property, own getter and foreign object key, the readers in this component ("used by") and, for getters, what they read ("reads"). It reads only public or namecache names and identifies observers by shape, never by `constructor.name`.
- New inspector section **Reactivity**, after Computed and before the DI section, on both surfaces (panel Components tab and Elements sidebar): one `<tree-view>` with property/getter → "Reads"/"Used by" → entry. Foreign objects are labelled by their binding path (`counter.count`) with the class name as a muted "may be minified" hint. States: loading, error with Retry, empty ("No reactive dependencies", section stays visible with 0), Aurelia 1 ("Not available for Aurelia 1."), stale.
- Single click selects; double click or **Alt+Enter** "opens": a binding entry expands and focuses its row in the Template section, a getter or own-property entry focuses its own top-level row.
- `<tree-view>` gains **Alt+Enter = open** for every tree (same as double click). In the Components tree that means Reveal in Elements, matching the existing double click.
- The section reloads on property changes of the selected component (debounced 150 ms) while expanded. `DevtoolsShell` forwards both its change paths, the `property-changed` push and the 500 ms poll fallback, to one new inspector method `notifyPropertyChanged(componentKey)`.
- Template binding rows become programmatically focusable (needed for the jump).
- Fixture: add a bindings-free `<static-badge>` for the empty state, and run the reactivity production scenarios against the shared `build:prod` fixture server (port 4174) so they cover the mangled bundle. The default fixture `build` is unchanged.

Scope reductions against the analysis/UX docs (recorded in design.md):
- "Used by" lists readers **inside the selected component** (its own bindings, watchers, getters). Readers in other components that observe the same object, and bindings inside its template-controller views (`repeat`, `if`), are not listed, matching what the Template section shows. Consequently no "repeat scope" badge in step 1.
- Entry kind words are the Template section's own labels (`prop`, `attr`, `${}`, ...) plus `watch`, `get`, `this`, so the word matches the row the user jumps to; the UX mockup's `text` word is not introduced.

Aurelia 1: **Not supported in this version.** The section shows "Not available for Aurelia 1."; nothing else changes for v1 apps.

## Capabilities

### New Capabilities
- `reactivity-inspection`: the page-side `getReactivity` contract: which observers each reader of a component touches, key resolution, foreign-object labelling, getter reads, mangling safety and error shape.
- `reactivity-section`: the inspector's Reactivity section: tree layout, labels and badges, states, open/jump behaviour, refresh, narrow layout and accessibility.

### Modified Capabilities
- `component-inspector`: the "Inspector sections" list gains Reactivity.
- `component-tree-ui`: tree keyboard gains Alt+Enter = open (same action as double click).

## Impact

- `src/hook/reactivity.ts` (new sibling module), wired from `src/hook/install.ts`; `src/shared/types.ts` (`Reactivity*` types, optional `getReactivity` on `AureliaHooks`); the Template binding id helper shared with `extractTemplateBindings`.
- `src/sidebar/sidebar-debug-host.ts` (`getReactivity` eval), `src/sidebar/components/inspector-view.{ts,html}`, `src/sidebar/components/tree-view.ts`, `src/sidebar/sidebar-app.css`.
- `e2e/fixtures/aurelia-app` (`static-badge`; `build:prod` only if this change lands before `update-highlighting`), new unit tests and Playwright specs.
- No new dependencies.
