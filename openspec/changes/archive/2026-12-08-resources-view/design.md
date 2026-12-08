# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4: pull through `inspectedWindow.eval`; the tab reads on activation and on Refresh, and marks itself dirty on `tree-changed` while hidden (the round 23 `tree-change-cost` rule), never on a timer. Architecture §1.4: public API only.

- Services: `services.ts` marks keys starting `au:resource:` (:46, :136-137) and v1 resource names (:143) as origin `resource`; it already walks containers through the controller tree and `resolverMap()`. `services-tab.ts` chip `resource` (:31-36), pref parse (:86), empty text (:304).
- Public reads (explore §5): `Container.find(kind, name)` / the container's resource keys (`au:resource:custom-element:<name>` ...) build a definition, never an instance; `Controller.container` (controller.ts:147) and local `dependencies` registered on the element's container (controller.ts:246-247). Aurelia 1: `aurelia.resources` and each view's `ViewResources` maps (`elements`, `attributes`, `valueConverters`, `bindingBehaviors`; aurelia-templating.js:3272-3287, 2675).
- Panel tabs: `panel-app.ts` `PANEL_TABS` (:34-44), More tabs menu rule.

New `types.ts`: `ResourceKind = 'element' | 'attribute' | 'value-converter' | 'binding-behavior'`; `ResourceRow { key: string; kind: ResourceKind; name: string; aliases: string[]; templateController?: boolean; framework: boolean; className: string | null; containerId?: string; containerLabel: string; localTo?: { componentId: string; name: string }; rendered?: number }`; `ResourceList { rows: ResourceRow[]; version: 1 | 2 }`; hook members `listResources?(): ResourceList | HookCallError`, `getResourceSource?(key: string): unknown`.

## Decisions

**D1 Hook, Aurelia 2.** `listResources` walks the containers the controller tree reaches (root plus every controller's own container that differs from its parent's), reads each container's own resource keys (the resolver map keys starting `au:resource:`), maps the kind from the key segment, and reads the definition through the key's resolver state or `find` only (never `container.get`). `framework` from the definition's `Type` being one of Aurelia's own (the existing `framework-names.ts` set plus the `@aurelia/` module check Services uses). `localTo` when the container is a component's own. `rendered` for elements and attributes: one walk of the controller tree counting `definition.key`. Rows are sorted by name within a kind; aliases come from `definition.aliases`.

**D2 Hook, Aurelia 1.** `aurelia.resources` plus the `ViewResources` of each rendered controller's view (`controller.view.resources`), deduplicated by the resource object; kind from the map it sits in; `localTo` when found only in a non-root `ViewResources`; `rendered` by counting `behavior` of rendered controllers.

**D3 Budget.** `listResources` is asserted under 50 ms on the v2 fixture with `stressItems` on (the Reactivity budget rule); the tree walk is the one `collectIds` does, without building nodes.

**D4 Tab.** `resources-tab.ts|html|css`, panel only, registered in `src/panel/main.ts`. Layout like Services: a toolbar (Framework toggle with `aria-pressed`, text filter, Refresh), a grouped list (`role=tree` with one tab stop, groups as expandable rows with counts, as the Services container tree), and a detail pane (Class, Registered in, Aliases, Open in Sources via `getResourceSource` and the existing `inspectSource` path). Rows read "user-card · 4 rendered", "highlight `tc`", "date-format", "local to user-detail" in plain words. Empty state: "No resources match." Loading and error states as Services. Pref `au-devtools.resourcesFramework` for the toggle.

**D5 Services chip.** `ORIGINS` and the chip lose `resource`; rows with origin `resource` are not listed in Services at all (Resources shows them); the pref parser accepts the old three-key object and ignores `resource`; the empty text becomes "All categories are filtered out. Turn on App or Framework." ASK USER default: yes.

**D6 Tab order.** Resources goes after Services in `PANEL_TABS`, both versions; it overflows into the More tabs menu like the others.

## Measurement

`listResources` time on the v2 fixture with `stressItems` on, median of 7, asserted under 50 ms (e2e, as `reactivity.spec.ts`).

## Risks

- A container's resource keys include each element's own key on its own container (services.ts:186 comment): rows deduplicate by definition, and `localTo` is set only for keys registered by `dependencies`, not the element's self-registration.
- A tenth tab: the More tabs menu absorbs it; the docs screenshot of the tab bar changes.

## As built

- D1 reads each container's resolver map (`resolverMap`, the shape-based lookup Services uses) for keys starting `au:resource:`, not `Container.find`: the class comes from the key's resolver state (singleton or transient hold the class; an alias holds the target key or class) and the definition from the class's metadata (`au:resource:<kind>`) or its static `$au`. Alias keys (definition name differs from the key's name) are skipped; the definition's `aliases` lists them. No `get`, no `getFactory`.
- Framework: the class name is in `FRAMEWORK_NAMES`, or it is two characters or fewer. The fixture's production and preview builds both minify Aurelia's classes (`case`, `load`, `au-viewport`, `state` carry no `$au`) but keep the app's decorated resource classes; a `shortcut:` comment records the limit.
- Row `key` is `<kind>:<name>@<containerId>` (`@global` or the owner's id on Aurelia 1); `getResourceSource(key)` answers from a map of classes filled by the last `listResources`, and lists again once for an unknown key.
- Aurelia 1: a routed or root component's own view resources hold the component itself; that entry is not "local to" it. Framework on Aurelia 1 is a fixed set of aurelia-templating-resources, aurelia-templating-router and aurelia-templating resource names, only for global resources.
- D4: the list is the shared `tree-view` (groups as expandable rows, one tab stop); empty groups are hidden; the filter is a plain name filter without the regex toggle; the detail is a `<dl>` (Class, Registered in with Show in Services, Aliases). Show in Services goes through a new `PanelApp.showContainerLookup` for a root container and the existing `showContainer(componentId)` for a component. The tab also reads once after a tree change while it is shown (250 ms coalesced), so rendered counts follow the page; never on a timer.
- D5: `ServiceOrigin` keeps `resource` in the hook (counts, `availableServices` skip); the tab drops those rows when it loads registrations.

