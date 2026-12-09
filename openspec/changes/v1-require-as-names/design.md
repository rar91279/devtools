# Design

## Context

HEAD `23dcbff1` (names binding, lines not). `HtmlBehaviorResource.prototype.register(registry, name)` registers `registry.registerElement(name || this.elementName, this)` (fixture `aurelia-templating.js:3015-3028`); `behavior.elementName` keeps the class's own name. The hook names a v1 controller by `componentName` (`v1.ts:88`), used in `buildV1Tree` (`tree.ts:265`, `name:` :272); `isV1Containerless` (`tree.ts:236`) reads `c.container.element.nodeType` (8 = comment). `v1Dependencies` (`definition.ts:20`) walks the view's resource registry and uses the map key only when `elementName`/`attributeName` are missing; round 28 `v1-attribute-aliases` lists an aliased attribute once by its canonical name. `ComponentNode` is `types.ts:600`. Search: `components-tab.ts` `parseTreeQuery` :133, `rowFilterOf` :148, `tree-search.ts`.

## Decisions

**D1 Host tag (v1).** New `v1HostTag(controller)` in `v1.ts` next to `componentName`: `controller.container.element.localName` when `nodeType === 1`, else `undefined`. `buildV1Tree` sets `tag` only when it differs from `componentName(controller)`. Cached rows (round 29) use the same builder, so they follow. One string compare per controller.

**D2 Host tag (v2, conditional).** First task: on the v2 fixture, check whether rc.2 renders an `<import from as>` or an `aliases` element with the alias as `controller.host.localName`. If yes, `buildTree` sets `tag` the same way (host `localName` not equal to `definition.name`, not containerless). If no, record the finding here and build v1 only.

**D3 Label.** One getter on the row model and one in `inspector-view.ts` give `{ main, registered }`: `main` = `tag ?? name`, `registered` = `name` when `tag` is set. Templates bind the two parts; the registered part has class `muted-name` (existing muted token colour) and is wrapped as " (user-card)". `aria-label` reads "person-card (user-card)". No template expression beyond the bindings (CLAUDE.md).

**D4 Search.** `rowFilterOf`/`tree-search.ts` match the query against `name` and `tag`; `-word` hides a row when either matches; Find highlights the part that matched.

**D5 Dependencies.** `v1Dependencies` names an entry by its map key when the key is neither the behaviour's canonical name nor one of its own `aliases` (keeps the round 28 rule), and appends " (canonical)" when the key differs.

**D6 Fixture.** The v1 fixture gains one `<require from="./x" as="y">` of an existing element in one view; the first task picks an element no e2e counts by name (grep `e2e/tests` for its name) and checks `docs` screenshots that show it.

**D7 Attributes.** A custom attribute under `as` keeps its registered name (the attribute on the element is not tied to one controller name without walking the instruction); one line in the guide's "Aurelia 1 differences".

`types.ts`: `ComponentNode.tag?: string`. Architecture §4: the tree snapshot contract gains an optional field; old panels ignore it.

## Measurement

Tree read time on `?many=1000` (v2) and the v1 tree read, median of 7, before (task 1.1) and after (task 5.2).

## Risks

Every place that shows a component name reads the label; kept to nodes whose tag differs, so all current fixtures but the new `<require as>` render as before.

## Findings (build)

- **D2 confirmed.** On rc.2 an element `user-card` with the alias `person-card`, rendered as `<person-card>`, has `controller.host.localName` "person-card" and `definition.name` "user-card" (`tests/hook-written-tag.spec.ts`); `aliasedResourcesRegistry` (`<import as>`) registers the same definition under the alias, so both paths have the gap. `buildTree` and the inspector info set `tag` for Aurelia 2 too (`v2HostTag`): not on a root, whose host is any element the app was started on.
- **Owned host (v1).** `container.element` of a routed, composed or root controller is an element that belongs to another controller (`router-view`, `compose`) or none. `v1HostTag` reads the tag only when `element.au.controller` is the controller itself, which `HtmlBehaviorResource.create` sets for an element it creates.
- **as-element.** A host tag without a hyphen (`<div as-element="user-card">`) keeps the registered name on both versions.
- **D3/D4 as built.** The registered name is a first badge (`registered-name`, text "(user-card)", word "registered as user-card") after the tag label, so search, Find and `-word` already match it through the badge path, the badge styling mutes it and the row's `aria-label` reads "person-card, registered as user-card". Find marks the tag text when the tag matched, as for other badge matches. No CSS change. The header shows `tag ?? name` with "(user-card)" in the muted `component-kind` style.
- **D6 fixture.** Aurelia 1: `about-page` requires `user-card` as `person-card` and renders one (the home page is unchanged, so no test that counts `user-card` rows moves). Aurelia 2: `app.html` imports `role-chip` as `team-chip` and renders one in the `?branches` section. No screenshot shows either page.
