## Context
`DataFlowSnapshot` sends the hops one by one. A repeat hop's note did not tell an Array from a Set or a number, and an element hop had only its tag.

## Decisions
- The hook adds `index` to a repeat hop only when the items are an Array and the name is no contextual or destructured one (43 bytes), and `mark` (`#id` or the first class) to an element hop (67 bytes, limit 80). Both are optional fields; the hops and notes stay as they were.
- The joining is in `foldRepeats` in `flow-chains.ts`, before rows and steps are built, so nested steps and the summary get it as well. The graph (`reactivity-graph`) takes its source boxes and labels from the same functions.
- The name read must be the local the `repeat.for` declares. A `let` inside the view also resolves to that repeat's frame and must not become a path.
- A repeat with a key (`user of users; key: id`) over an Array is joined: the path is true. Its note with the key moves to the tooltip.
- For a list that is a path of the owner (`state.users`) the link focuses the row of the root property, `state`.
- The step key leaves out the index and the mark, so a moved item or a changed class keeps the element and its focus.
- Identical bindings in several views are one line, as before; the mark is dropped when they differ, because the first element's id would be wrong for the others.

## Noise review
One line fewer per repeat; the item number is in the tooltip only. Element names get longer; at most 24 characters of the id or class are shown.

## Risks
The first class of an element can be a bound one, so the name may change with the state. It is what the page has at that moment.
