## Context

`view.slots[name].contentView` of aurelia-templating holds the rendered default content, for a slot in the shadow DOM and for an emulated one; it is null while the slot is filled. `v1Views` is the one place that names the views of a controller.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Build the views with aurelia-templating itself, not only with a fake.
2. Every caller of `v1Views`: `walkV1` and `walkV1Owned`, `memory.ts`, `leaks.ts`, `overlay.ts`, `v1-bindings.ts`, `v1.ts`. For each: is the owner still right, is nothing counted twice?
3. The default content is bound to the owner view, so its bindings belong to the component with the slot.
4. Slots inside default content: `contentView` has `slots` too.
5. `viewSlot.children` and `view.children` can hold views with slots as well.

## Decisions

- One change in `v1Views`; no caller gets a rule of its own.
- `getCustomElementInfo` and its callers are tested, because an answer about the wrong element broke the Elements pane in round 100.

## Risks

- A leak check that now sees more components also reports more; that is right, they are on the page.
