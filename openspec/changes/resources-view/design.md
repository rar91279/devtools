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
