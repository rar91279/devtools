## Context

HEAD `68446a5e`. `inspector-view.ts` `flowRows()` turns each `DataFlowChain` (`src/shared/types.ts:371`) into a flat row; `inspector-view.html:390-466` renders `dl`/`dt`/`dd`. `canLoadReactivity` needs `internalsOpen`. The contract (`getDataFlow`, architecture.md section 4) and the types stay as they are.

Snapshots read from the built v2 fixture on 2026-12-23: app 21 rows (3.2 ms), counter 4, user-card 5. counter's `value`: from `app · counter value.two-way="counter"`; reacts `valueChanged()`, `@watch logValue()`, `get doubled`; to `span · text` and `counter-badge · count` (reacts `countChanged()`). `doubled` reads `value` and goes to `span · title`.

## What the data can and cannot say

- A template-controller hop does not say whether the `if` itself reads the value. Never write that it does; it reads "in if · open".
- What a callback writes is unknown. A callback step has no children, and nothing claims that the chain ends there.
- Downstream hops carry no binding id, so a page part cannot be linked to its Template row.
- The chain ends at a child component's property. The child's own rows are in its own snapshot; the step links there.
- `reads` holds only own properties. A getter's reads of another object are found through the foreign chain whose `reacts` names the getter.

## Verify first

1. Unit fakes: a chain of three getters, two getters that merge into a third, a cycle, ten getters deep, 30 page parts under one getter, a getter that reads `counter.count`.
2. `repeat.for` with a key keeps the DOM nodes over the 150 ms refresh, so focus and hover survive.
3. Which e2e specs reach Reactivity through `openInternals` (list in tasks 2.5).
4. `flow-steps` inside itself resolves when registered globally, and through `defineElement` in `tests/helpers.ts`.

## Decisions

**D1 A pure module `src/sidebar/flow-steps.ts`** (name of the module is free) builds the step tree from the snapshot, only for open rows:

- `effectsOf(property)`: callbacks and watchers as leaves; each getter with children: its own `reacts`, then its `to` hops nested by `depth`.
- `sourcesOf(getter)`: each read with children: the read's `from` hops, or its own reads when it is a getter.
- A step that was already opened in the same group ends with "shown above". Nested depth stops at 8, and a branch lists at most 20 steps; both end with "and n more", counting the steps left out at that place.

**D2 One recursive element `flow-steps`** renders `<ul>`/`<li>`, so the nesting is in the structure and not only in the margin. All three groups use it. One indent step per level is `--space-4`. No own CSS file (shared component); styles go to `styles/reactivity.css`. At 280 px a step wraps its parts; indentation stops growing after 4 levels in a narrow container, the structure stays nested.

**D3 What a step shows**, in this order: the name as link or text; the binding mode when it differs; the binding as written (Comes from); the item note; "reacts: countChanged()" on a child property; the state.

| Step | Text | Link |
|---|---|---|
| getter | `get subtotal` | its row, or Sources without a row |
| property read | `reads items` | its row |
| callback, watcher | `itemsChanged()`, `@watch save()` | Open in Sources |
| child component property | `pay-button · amount` | selects the component and its row |
| page part | `span · text` | none |
| template controller | `if · open` | none |

**D4 Reasons in words.** A step or read that is not observed or dirty-checked gets the dotted name as today and, inside the open row, the first sentence of `observeTitle` as muted text on its own line; the title keeps the whole advice. The open row's own reason shows once, at the top of Comes from. Closed rows stay as they are. Reuse `observeTitle`; do not write a second set of texts.

**D5 Summary.** `Comes from app · cart; Reacts here: 2; Goes to: 1, 2 more through getters`. The addition is left out at zero. It counts distinct leaf hops and callbacks that only getters reach.

**D6 Move the section.** Directly under Updates, before the plugin sections, `data-section="reactivity"` and the stored key `reactivity` unchanged, default closed. `canLoadReactivity` no longer looks at Internals. Someone who had it open inside a closed Internals sees it open: that is their stored choice. Internals' header title loses "reactivity". While the property filter is in use the section is hidden, as before.

**D7 Aurelia 1.** `@computedFrom` getters nest the same way; a getter without it ends with its dirty-checked reason. The note "@watch and getter dependencies need Aurelia 2." stays.

**D8 Cost.** Trees are built for open rows only. Measure app (21 rows, all open) and a fake of 40 getters: under 5 ms per refresh.

## Example (the target look)

```
items   bindable  toView
  Comes from   app · cart            items.bind="cart"
  Reacts here  itemsChanged()
               get subtotal
                 get total
                   span · text
                   pay-button · amount
  Goes to      order-list · items

total   getter
  Comes from   reads subtotal
                 reads items
                   app · cart        items.bind="cart"
               reads rate
                 Not observed: changing rate does not update the view.
```

## Noise review (UX expert, to confirm on the built version)

Closed rows change only by the summary's addition. New visible text exists only inside a row the user opened. No new button, badge or count. Internals gets shorter; one collapsed header moves up.

## Risks

- Long rows on app-like components: rows start closed above 8 rows, and D1 caps the rest.
- e2e selectors: keep `.flow-row`, `.flow-head`, `.flow-from`, `.flow-reacts`, `.flow-to`, `.flow-hop`, `.flow-link`, `.flow-listener`.
