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

### Answers
- A field that a binding writes always has a row, also one with only a `ref` or a `from-view` binding: `buildDataFlow` starts a chain for every name a binding holds, listeners excepted. So the list, which stands only without rows, never holds such a field and needs no filter for it; `hook-data-flow.spec.ts` pins it. A field that only a listener assigns is listed: that is the fault of job 1.
- Job 1 for agents is unchanged. `observeTitle` gives the same text as before, built from the parts the panel's lines use.
- Computed keeps its key `computed` in the stored sections and stays collapsed until opened. Reactivity loads without Internals as before.

## Decisions
- One line per name, at most five, then "and 3 more": `method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.` Below, once: `Reads inside a method called from the template are not tracked.` The "(0)" goes in that case. Aurelia 1: `Bind it directly or make it @observable (or use BindingEngine.propertyObserver).`
- The texts stand in `observe-text.ts` beside `observeTitle` and share its fix, so there is one wording.
- With nothing to list, today's sentence stays.
- Computed keeps its rows, `(…)` and watch count; hidden when empty, also with the property filter.
- `Turn off` stands in the Updates heading only while the section is open and tracking is on; tooltip `Turn off Track updates (Alt+U)`. "Turn on" keeps only turning on; "Turn off" only turns off.
- Check mark by CSS on `menuitemcheckbox` with `aria-checked="true"`, with a fixed column so the words do not move; visible in forced colours.

- A built-in template controller such as `else` gets no list: its fields are Aurelia's own, and the advice does not fit them.
- The check mark rule moved from `column-menu.css` to the shared menu styles. In a property's menu every item keeps the column of the mark, so all words start on one line.
- "Turn off" goes away when pressed, so the section header takes the focus.

## Results
Bytes of the real build: hook.js 257,924, hook-plugins.js 17,807 and prehook.js 3,714 are unchanged; hook-agents.js 29,980 (was 29,969), because the shared text now has parts. E2e specs are written and not run: QA runs them.

## Noise review
New texts only where the section said nothing useful; "Turn off" only where "Turn on" was pressed.
