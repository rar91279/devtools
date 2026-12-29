## Context

The hook marks typed arrays with `fixedSize`, and the panel then offers no "Add item" and no "Delete" of an item. Fields of a frozen object carry `watchReason: "frozen"`; items of an array have no such reason.

Contracts: `architecture.md` section 4. New in `types.ts`: `fixedSize?: boolean | "frozen"`.

## Verify first

1. Reproduce the three offers in the test of the property list and of the hook.
2. `Object.isFrozen` of an empty array that cannot grow is true; that is right.
3. An older panel reads `fixedSize` as true or not: a frozen array then loses "Add item" and "Delete", and "Edit value" fails with the message as today.
4. `READ_FIELDS` of the property list compares `fixedSize`, so a row updates when an object is frozen later.
5. A proxy of Aurelia 2 around a frozen array.
6. An object that only cannot grow (`preventExtensions`) still has fields that can be deleted: it keeps its offers as today.

## Decisions

- The hook says `"frozen"` for a frozen and `true` for a sealed or typed list, on the row and on the groups of a long one. The panel decides: no edit for an item below `"frozen"`.
- Map and Set never carry it.

## Risks

- The last item that needs bytes: the prototypes together are 281 bytes over the bar when item 1 gives no more than its prototype. When it does not fit, build the "Add" part first and write the rest into the backlog with its cost.
