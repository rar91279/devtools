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
- The text is unparsed once per expression and kept in a `WeakMap` by the expression, which all copies of a template share; at most 200 characters are sent. It is template code, not a value, so nothing needs hiding.
- `condition` is an optional field of `ComponentNode`; `else`, `case` and `promise` get none.
- Row: `if` then the condition in muted code type; badges keep their room, the condition gives way first. Title and accessible name hold "if, show && items.length". Find component does not search it.
- `collectIds()`, which runs on every change of the page, reads no condition.

## Noise review
New text in rows that are there anyway, muted. With "Components only" the rows are gone, and with them the text.
