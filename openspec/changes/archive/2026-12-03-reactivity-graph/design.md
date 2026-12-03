# Design

## Context

See proposal.md (Why). Facts this design relies on, all from `docs/team/aurelia-capabilities.md` §13.2 and verified on the mangled build:

- `binding.obs` is a hidden public prop; `obs.o` is a `Map<observer, version>`. `InterpolationBinding` has no `obs`; its readers are `partBindings[i].obs`.
- `SetterObserver` exposes `o`/`k` (namecache). `ComputedObserver` has `o`, `$get` and `obs` but no key; the key is recovered by reverse lookup in `o.$observers`.
- `@watch` watchers are added through `controller.addBinding`, so they sit in `controller.bindings` with `obs`.
- Classes are renamed in every app bundle, so `constructor.name` is only a hint.
- The fixture's `vite build` is **not** mangled (§13.0); only `vite build --mode production` is.

Current code: Template binding ids are assigned in `extractTemplateBindings` (`src/hook/install.ts`) as `binding-<n>`, where `n` counts the entries of `controller.bindings` that have an AST. The order of a component's own `controller.bindings` is fixed after hydration, so the id is stable across snapshots of the same component instance (answers the UX's Architect question). Template binding rows are clickable `div`s with no `tabindex`. The shells already own a polite live region (`announcer.message`).

## Goals / Non-Goals

**Goals:**
- One pull call per component, built only from mangling-safe names, unit-testable with plain fakes.
- Reuse `<tree-view>`, `<state-notice>`, `.empty.small`, the Template renderer and labels, the inspector's `apply()`/`retry()`/`sectionErrors` and the announcer. No new components, tokens or dependencies.

**Non-Goals:**
- The SVG graph (step 2).
- Readers outside the selected component: other components observing the same service, and bindings inside the component's template-controller views (`repeat`/`if`). The Template section does not list those either, so jumps always have a target.
- Reading observer subscriber records (`subs._subs`, mangled). "Used by" is the inverse of the component's own readers instead.
- "Open in Services" on foreign nodes, a "repeat scope" badge (not reachable without template-controller views), Aurelia 1.

## Decisions

### D1. Build "used by" by inverting the component's own readers
Walk the readers once: each binding (or part binding), each watcher, and each getter's ComputedObserver found in `vm.$observers`. For every observer in a reader's `obs.o`, resolve `(object, key)` and append the reader to that key's `usedBy`; for a getter reader also append the key to the getter's `reads`. Alternative: follow `observer.subs` to find subscribers (spike-verified via "first own Array of `subs`"). Rejected for step 1: it depends on a mangled field found by shape, needs a binding→controller map (shared work with `update-highlighting`) and would list readers the UI cannot jump to.

### D2. Key resolution
`key = reverseLookup(object.$observers, observer) ?? observer.k`. Getter = observer has `$get` and `obs`. Observers with neither (collection/length observers) are skipped. This is one helper, no `constructor.name`.

### D3. Shared binding id
Extract the id rule from `extractTemplateBindings` into one function `templateBindingIds(controller): Map<binding, string>` used by both the Template snapshot and `getReactivity`, so ids cannot drift. Part bindings map to their parent interpolation binding's id. Watchers without an AST get no id (Template does not list them) and are not openable.

### D4. Labels and kinds
Binding label = existing `unparseExpression(binding.ast)`. Binding kind = the Template classifier's `type` (shared, same as D3), so the UI shows `bindingTypeLabel(kind)` and the word matches the Template row. This deviates from the UX mockup's `text` word for content bindings; changing the classifier is out of scope. Foreign node label: walk the reader's AST for an `AccessMember` whose `name === key` and unparse it (`counter.count`); fallback `<classHint>.<key>` or `<key>`. `classHint` = `object.constructor?.name`, `null` for `Object`.

### D5. Contracts (`docs/team/architecture.md` §4 / §4.1)
New in `src/shared/types.ts`:

```ts
export type ReactivityEntryKind = TemplateBinding['type'] | 'watch' | 'get' | 'this' | 'foreign';
export interface ReactivityEntry { kind: ReactivityEntryKind; label: string; bindingId?: string; key?: string }
export interface ReactivityNode {
  key: string; label: string; isGetter: boolean;
  foreign?: { path: string; classHint: string | null };
  reads: ReactivityEntry[]; usedBy: ReactivityEntry[];
}
export interface ReactivitySnapshot { nodes: ReactivityNode[] }
```

`AureliaHooks.getReactivity?(componentId: string): ReactivitySnapshot | { error: string }` (§4.1 table, new row). The eval follows §4.1 rules: id embedded with `JSON.stringify`, wrapped in `try`, typed error object. No new push event; refresh rides the shell's existing change paths (D7).

### D6. Hook module
`src/hook/reactivity.ts` exports a pure `buildReactivity(controller, deps)` (deps: `unparse`, `bindingIds`, `classify`), wired in `install.ts` the way `timeline.ts` gets `unparse`. Unit tests call `buildReactivity` with fakes.

### D7. UI
- Loading. The inspector has no lazy-section lifecycle: `loadEnhancedInfo()` calls every `LOADERS` entry in one eager `Promise.all` on each component change, whatever `expandedSections` says. Reactivity therefore stays out of that `Promise.all`: `'reactivity'` joins the `LoadedSection` type and `LOADERS` (loader `host.getReactivity(id)`) so `apply()`, `retry()` and `sectionErrors.reactivity` are reused, but not `LOADED_SECTIONS`. A private `loadReactivity()` runs only when `expandedSections.reactivity` is true, `aureliaVersion !== 1` and `!readonly`. It is called from `toggleSection('reactivity')` when the section opens, from `componentChanged()`/`binding()` when it is already expanded, and from the debounce timer. It drops a result whose component key no longer matches, as `retry()` does, and keeps its own `isReactivityLoading` flag for the busy bar. Aurelia 1 short-circuits to the unavailable text without a call.
- Stale = the existing `readonly` bindable (the shells set it for a detached component); the inspector has no other stale state. While `readonly`: no load, no debounced reload, no open action; the last rows stay.
- Change notification. Property changes reach only `DevtoolsShell` today: `applyPropertyPush` (the `property-changed` push) and `onPropertyChanges` (the 500 ms poll fallback used when `watchComponent` returns false, architecture §5). The inspector gets one public method `notifyPropertyChanged(componentKey: string)`. Both shell paths call it after their existing selected-component guard (in `applyPropertyPush` also when no Properties row matches, since getters change too), through an `inspector` field the shell holds via `view-model.ref` (`shell.inspector` in `components-tab.html`, `inspector` in `sidebar-app.html`). The method ignores other keys, a collapsed section and `readonly`; otherwise it restarts the debounce.
- Getters: `showReactivity`, `reactivityNodes` (maps the snapshot to `TreeNode`s with stable ids per UX §6: `<key>`, `<key>:reads`, `<key>:usedBy`, `<l2>:<bindingId|key|index>`), `reactivityCount`, `reactivityUnavailableMessage`, `reactivityInitiallyCollapsed`.
- Open handler: binding → set `expandedSections.template`, ensure template loaded (reload once if the id is missing), set `expandedBindingIds[id]`, then after `tasksSettled`-style flush focus `[data-binding-id="<id>"]`. Template binding rows get `tabindex="-1"` and `data-binding-id`. Announcements go through the singleton `IAnnouncer` (`src/sidebar/announcer.ts`), resolved in the inspector.
- Debounce: one `setTimeout` handle in the inspector, 150 ms, restarted by each `notifyPropertyChanged`, calling `loadReactivity()`; cleared on component change, on collapse and on detach.
- `tree-view.onKeydown`: `case 'Enter'` with `event.altKey` → `open(row.id)`, else `activate`. `TreeItem` gains optional `keyshortcuts?: string` and `title?: string`, rendered on the row; openable entries set them.
- CSS: a `@container` rule under 320px swaps the full count badge for the compact one; no new tokens.

### D8. Fixture
Add `<static-badge>` (plain text, no bindings) to the fixture app for the empty state (resolves UX open question for e2e coverage; cheaper than a unit-only proof of a user-facing state). Production coverage uses the one shared production fixture setup owned by `update-highlighting` (design D9): fixture script `build:prod` (`vite build --mode production --outDir dist-prod`), served by a second Playwright `webServer` on `http://localhost:4174`. The default `build` script and the port-4173 server stay unchanged (dev imports, §13.0). Reuse update-highlighting's `build:prod` (add it here if this change lands first). The reactivity production scenarios (tasks 3.4, 7.1) run against port 4174, and one e2e guard asserts that the bundle under `e2e/fixtures/aurelia-app/dist-prod/assets` contains no `_subs` string.

### D9. Test paths
- Unit (bun test): all hook logic (fakes), `tree-view` Alt+Enter, inspector states, open/jump, debounce, missing-binding retry, collapse threshold, id stability.
- Playwright via `panel-bridge` (panel.html / sidebar.html): tree contents for `user-card`, `service-scope`, `static-badge`; single click vs double click; keyboard-only jump; Components tree Alt+Enter → reveal call; 220px sidebar layout.
- Playwright real DevTools over CDP (pattern of `e2e/tests/store-devtools.spec.ts`): section loads through `inspectedWindow.eval` with the real injected hook; Alt+Enter in the real Aurelia panel does not trigger a Chrome/DevTools action.
- Hook contract via `injectHook(page)` + `page.evaluate`: `getReactivity` on the production build, binding id equality with the template snapshot.
- Manual: the Elements sidebar pane at real narrow widths, screen-reader speech of badges, refresh after a getter branch changes.

## Risks / Trade-offs

- [Readers in other components are not listed] → Documented in the user guide entry; step 2 can add subscriber walking once `update-highlighting` provides the binding→controller map.
- [Getter reads reflect the last evaluation] → Header title "Dependencies as of the last evaluation"; refresh on property change.
- [Switching the fixture to production mode may break e2e tests that rely on dev-only names] → Such a failure is a real bug in the hook (production users hit it); fix it or, if out of scope, report it to the owning change rather than reverting the build mode.
- [Binding ids are positional] → Shared id function (D3) plus the "reload once" path for bindings created after the snapshot.
- [Getters never bound in the template have no observer] → They do not appear; acceptable, the section is about reactive dependencies, and Computed still lists them.

## Migration Plan

Additive. No stored settings change; `au-devtools.sections` gains a `reactivity` key that defaults to collapsed. Rollback = revert the commits.

## Open Questions

- Whether "Open in Services" on foreign service nodes is worth adding in step 2 (UX §8.1).
- Whether to add an `@watch` to the fixture so `watch` is covered by e2e and not only unit tests (UX §8.2, current answer: unit only).

## Implementation notes (deviations)

- D6: `buildReactivity(controller, { unparse })` takes only `unparse`; the binding id helper (`templateBindingIds`) and classifier (`classifyBinding`) live in `src/hook/reactivity.ts` and `install.ts` imports them for the Template snapshot.
- D2: the hook also reads the unmangled dev names (`_obj`/`_key`) as a fallback after `o`/`k`, so the default (unmangled) fixture build gives the same result.
- D7: the "more than 8 nodes start collapsed" rule is carried per item (`TreeItem.collapsed`, applied the first time an id appears) instead of a `reactivityInitiallyCollapsed` getter, so it cannot race with the `nodes` binding. Shell refs use `component.ref` (the Aurelia 2 spelling of `view-model.ref`).
- D7: `getter` reader entries come before binding entries in `usedBy` (getters are walked first from `vm.$observers`).
