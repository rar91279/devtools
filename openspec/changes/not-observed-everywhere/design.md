## Context

`unobservedFields` in `inspector-view.ts` has the list already; `unobserved` uses it only when `reactivityEmpty`. `fromViewFields` comes from `dataFlow`, which is loaded when the section or the graph is opened, so with a closed section the underline cannot know yet that only the view writes the field.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Measure the read of the data flow of `app` on both fixtures and of a component with 200 bindings.
2. Which fields are in `unobservedFields` that the section leaves out today: services, functions, nodes, class instances.
3. That the sentence, once pressed, does not stand twice when a row of the section gives the reason.

## Decisions

- The underline goes once the section or graph has loaded. The read for a closed section takes more than 5 ms on a component with 200 bindings (numbers in Results of `tasks.md`), so `loadUnobservedMark()` stays as it is.
- The line lists all names, separated by commas, and wraps. Each is a button; pressing it shows the sentence below, as a click on the dotted name does. When a row gives the reason, that row opens instead.
- A component without rows keeps its list of sentences.
- The mark in a Reactivity row follows the same rule as in Properties.

## Risks

- Fields read inside a template method must stay marked: only there can they be found.
- While the section is closed, a field that only the view writes still has the underline and the Not observed title, as before.
