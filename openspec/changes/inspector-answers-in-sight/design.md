## Context
Checked at HEAD:
- `reactivityEmpty` shows "This component has no bound or observed properties."; `observeTitle` holds reason and fix; `isCodeField` already leaves out functions, nodes, class instances and injected services.
- Computed is loaded with every selection, not with Internals, so moving it costs no hook call.
- `withThisHint` looks only at bindables and properties. The guide promises it for any property.
- The menu items have `aria-checked`, and no style shows it.

## Verify first
- That a field only the view writes is known here (`written-binding.ts` decides it for the rows).
- That the answer of job 1 for agents (`e2e/helpers/agent-jobs.ts`) keeps its words; it uses the same module.
- The stored state of the sections: Computed keeps its key, and "Reactivity without Internals" still holds.

## Decisions
- One line per name, at most five, then "and 3 more": `method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.` Below, once: `Reads inside a method called from the template are not tracked.` The "(0)" goes in that case. Aurelia 1: `Bind it directly or make it @observable (or use BindingEngine.propertyObserver).`
- The texts stand in `observe-text.ts` beside `observeTitle` and share its fix, so there is one wording.
- With nothing to list, today's sentence stays.
- Computed keeps its rows, `(…)` and watch count; hidden when empty, also with the property filter.
- `Turn off` stands in the Updates heading only while the section is open and tracking is on; tooltip `Turn off Track updates (Alt+U)`. "Turn on" keeps only turning on; "Turn off" only turns off.
- Check mark by CSS on `menuitemcheckbox` with `aria-checked="true"`, with a fixed column so the words do not move; visible in forced colours.

## Noise review
New texts only where the section said nothing useful; "Turn off" only where "Turn on" was pressed.
