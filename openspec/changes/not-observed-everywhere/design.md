## Context

`unobservedFields` in `inspector-view.ts` has the list already; `unobserved` uses it only when `reactivityEmpty`. `fromViewFields` comes from `dataFlow`, which is loaded when the section or the graph is opened, so with a closed section the underline cannot know yet that only the view writes the field.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Measure the read of the data flow of `app` on both fixtures and of a component with 200 bindings.
2. Which fields are in `unobservedFields` that the section leaves out today: services, functions, nodes, class instances.
3. That the sentence, once pressed, does not stand twice when a row of the section gives the reason.

## Decisions

- `loadUnobservedMark()` reads the flow once per selection when a shown row is marked. It keeps only the names that the view writes, not the flow, so the closed title gets no number.
- When that read takes more than 5 ms on the large component, the underline goes only once the section or graph has loaded; write the choice into Results.
- The line lists all names, separated by commas, and wraps. Each is a button; pressing it shows the sentence below, as a click on the dotted name does.
- A component without rows keeps its list of sentences.
- The mark in a Reactivity row follows the same rule as in Properties.

## Risks

- Fields read inside a template method must stay marked: only there can they be found.
- One more eval per selection. It joins the read that a component without observed state makes today.
