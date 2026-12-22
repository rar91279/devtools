## Context

HEAD `9cb18d86`.
- `format.ts:209` `observeTitle` switches on the version only for `dirty`.
- `inspector-view.ts:234` (`kindTagged`) copies `computed.observe`.
- `inspector-view.html:377`: the getter span has a title only.
- `property-list.ts:219` builds the row's `observe`.
- `property-watch.ts:157` (hook) marks every non-`$`/`_` field without a subscribed observer.
- The DI section lists injected fields (`InjectedService.field`).

## Verify first

1. Select `user-card` (Aurelia 1) and `counter` (Aurelia 2) in unit fixtures and list which rows get `none` at HEAD. Confirm that `ea`, `container`, `noteEl`, `bigList` and the getter `displayName` are among them.
2. Confirm that a Computed row's `observe` is never `unread`, so leaving out `none` on getters leaves only `dirty`.
3. Read where the inspector already holds the DI fields for the selected component, so the filter needs no new hook call.

## Decisions

**N1 Getters.** In `kindTagged` and in the Reactivity getter row, map `observe: 'none'` to no mark. `dirty` stays.

**N2 Plain code fields.** `property-list` leaves out `none` when:
- `type` is `function`;
- the preview is a DOM node;
- the value is an object whose class name is not `Object` or `Array`;
- or the name is in the selected component's injected fields.

`unread` and `dirty` stay. ASK USER 1 (the default is built): this replaces round 85's "every unobserved row".

**N3 Aurelia 1 words.** `observeTitle(..., version)` for `none` on version 1: "Not observed: changing <name> does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not tracked."

**N4 Accessible description.** The getter-only Computed row puts `aria-description.bind` on its first focusable control: the Read button, or the Sources nav action when there is no Read button.

**N5 Guide.** The heading becomes "Names with a dotted underline". Not observed and Not read: the view does not follow. Dirty-checked: the view follows by polling, which costs time. Add an Aurelia 1 sentence. Keep the anchor `#why-the-view-does-not-update` working: keep the old heading as a sentence, or update every link.

The UX expert reviews before the commit.

## Not done

- U13 (the reason on keyboard focus): the suggested place is a context menu, which the user ruled out.

## As built

- N2: `property-list` takes `injected-fields` (the Properties list binds the inspector's `injectedFields`, the `field` of each injected service). A class instance is an `object` row whose preview starts with a class name and ` {`; plain objects (`{…}`), arrays, Maps, Sets and dates stay marked.
- N4: `nav-action` gained a `description` bindable for `aria-description`; the inspector's `computedSourcesDescription` gives it the title only when the row has no Read button.
- The UX review before the commit was not possible inside the developer step; the UX expert checks it with QA.
