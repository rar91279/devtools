# Design

## Context

HEAD `d4e7f20` (names binding, lines not). aurelia-templating `HtmlBehaviorResource.prototype.register` registers `name || attributeName` and then each own `aliases` entry with `registry.registerAttribute(alias, this, this.attributeName)`; `HtmlBehaviorResource.prototype.aliases` is a method that throws, so only an own array is real. A `$resource` config is `Object.assign`ed onto the resource, so `aliases` in it works. `resources.ts` `listV1` iterates `resources[field]` by name, de-duplicates by entry and writes `aliases: []`. `definition.ts` `definitionInfo` returns `aliases: null` for v1; `v1Dependencies` returns `Object.keys` of each map, so an alias is a second name.

## Decisions

**D1 One helper.** `v1Aliases(behavior): string[]` in `src/hook/v1.ts`: `Array.isArray(Object.getOwnPropertyDescriptor(behavior, 'aliases')?.value) ? [...].map(String) : []` (own data property only, the prototype method is never called). Used by `listV1` and `definitionInfo`.

**D2 Row name.** `listV1` names an element or attribute row by `entry.elementName ?? entry.attributeName ?? name` (the map key as the fallback), so the first-registered alias never names the row; the row key uses that name.

**D3 Definition.** `definitionInfo` (v1): `aliases: isElement ? null : v1Aliases(behavior)`. Dependencies: de-duplicate by entry (`new Set` of entries, then their names), so an aliased `<require>` counts once.

**D4 Fixture.** `highlight.js` `$resource` gains `aliases: ['hl']`; `app.html` gains `<span hl="color: ...">` near the highlighted box, its hint sentence names the alias.

**D5 v2 local e2e.** The Resources e2e on the v2 fixture: the `local-tag` row's "local to service-scope" Show in Services selects the `service-scope` container in Services (backlog note, round 24 QA).

## Measurement

Not a recording path (pull on Resources tab open and on selection).

## Risks

- A v1 app that registers one behaviour under two unrelated names through `<require as="...">`: the row takes the behaviour's own name; the `as` name is not an alias. Unit-pinned.
