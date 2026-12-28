## Why

Feature R100/13 (group 4, question 5 of the review and a decision of the user, S). Depends on nothing.

An error says which rule failed, and the message says it again. What was typed is missing.

## What Changes

- The column Rule of the Errors table becomes `Value`.
- Hide values applies. No getter of the app runs for it.
- Rule stays in the Rules section and for agents.

**Aurelia 1:** the same, read from the observer of Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-tab`: Controller tables; Value of an error

## Impact

- `src/hook-plugins/validation.ts`, `kit.ts`, `src/hook/updates.ts`, `src/hook/install.ts`, `src/hook-agents/rest.ts`, `src/shared/types.ts`, `src/panel/tabs/validation-tab.ts|html`
- Bytes: measured in scratch builds. A read of its own in `hook-plugins.js`: +256 to +293, over the bar (134 left). With `resultOf` of `updates.ts` handed over by the kit: `hook.js` +93 (259,975), `hook-plugins.js` about +62 for Aurelia 2 (19,928) and +145 with Aurelia 1 (20,011, 11 over, in a prototype with one wrapper too many).
