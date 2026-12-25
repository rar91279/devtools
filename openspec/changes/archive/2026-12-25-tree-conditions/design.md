## Context
The binding is not on the template controller but in the list of the controller it was created in: `controller.parent.bindings`, the entry with `target === viewModel` and `targetProperty === 'value'`. That parent is often the view of a `repeat` or another `if`, which the tree does not show, so the parent row is the wrong place to look. `template-snapshot.ts` already reads it this way for one component.

Measured at HEAD with a sketch, `TREE_BENCH=1` in Bun, three runs, one `if` per component:

| Components | Read before (median) | Read with conditions | Answer |
|---|---|---|---|
| 1,000 | 5.3 to 5.7 ms | 5.1 to 6.9 ms | 276 to 295 KB |
| 5,000 | 39.4 to 44.2 ms | 40.4 to 43.0 ms | 1,384 to 1,479 KB |

The difference lies within the noise of the runs. Chrome was not measured.

## Verify first
- One view with 1,000 `if` elements side by side: searching the parent's bindings for each of them grows with the square. If it shows, index the bindings of a parent once per read.
- The same numbers in Chrome with `HOOK_MEASURE` and `TREE_MEASURE`.

## Decisions
- **Stop rule (ruling):** when the read of 1,000 or 5,000 components gets more than 10 % slower in Chrome, or the flat view of 1,000 `if` does, and an index does not cure it, the change is dropped and only this measurement stays.
- The text is unparsed once per expression and tree read, because all copies of a template share the expression; at most 200 characters are sent. It is template code, not a value, so nothing needs hiding.
- `condition` is an optional field of `ComponentNode`; `else`, `case` and `promise` get none.
- Row: `if` then the condition in muted code type; badges keep their room, the condition gives way first. Title and accessible name hold "if, show&&items.length". Find component does not search it.
- `collectIds()`, which runs on every change of the page, reads no condition.

## Noise review
New text in rows that are there anyway, muted. With "Components only" the rows are gone, and with them the text.

## As built
- **Side by side:** searching the parent's bindings for each `if` does grow with the square, so each list is read once per tree read. Medians of three runs of 15 reads in Bun, in ms:

| Tree | Before | Search per `if` | Read once (built) |
|---|---|---|---|
| 1,000 components, one `if` each | 4.7, 4.7, 6.0 | 5.8, 4.1, 4.8 | 7.6, 4.7, 4.9 |
| 5,000 components, one `if` each | 39.8, 39.0, 39.2 | 42.2, 41.1, 40.9 | 41.4, 40.3, 40.9 |
| 1,000 `if` in one view | 2.6, 3.1, 2.5 | 3.8, 4.5, 4.5 | 3.0, 3.0, 2.9 |
| 5,000 `if` in one view | 32.5, 45.5, 36.0 | 69.1, 62.4, 65.0 | 32.5, 32.8, 33.5 |

- **Chrome is not measured yet** (QA, task 2.1). The fixture has no page with many `if` in one view; `?many=5000` covers one `if` per component.
- **`controller.parent`, else the parent row:** the real parent also covers projected content, slot fallback and `au-compose`, whose view hangs on a custom element that `viewsOf` does not look into. Aurelia 2 sets it to null when a view is hidden; for such a cached `if` the lists of the parent row and of its views (`viewsOf`) are read. Medians of three runs after this change, in the order of the table: 7.2, 4.7, 4.9; 41.1, 39.7, 41.0; 3.1, 3.0, 2.8; 31.5, 32.5, 33.1 ms.
- **No `WeakMap`:** one map per tree read holds the bindings and the texts; it saves bytes, and a read unparses each expression once.
- **Text as the inspector writes it:** `unparseExpression` puts no spaces around operators, so the row reads `show&&items.length`. Only its parentheses around the whole expression are left out. Spaces would change every surface that shows an expression.
- **Bytes:** hook.js 253,597, +397 against 253,200; the first version with `WeakMap` and an ellipsis at 200 characters had +488.
