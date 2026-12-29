## Why

Feature R101/13 (group 4, S). Depends on R101/1 (bytes).

The Value of a validation error is empty when the property is `@observable`: its accessor is on the prototype and looks like a getter of the app.

## What Changes

- The value is shown for `@observable` of Aurelia 1 and for `@observable` of Aurelia 2, on a field and on the class.
- No getter of the app runs, and no observer is made.

**Aurelia 1:** the same words, read from the hidden field `_name`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-tab`: Value of an observable property

## Impact

- `src/hook/updates.ts` (`resultOf`), perhaps `src/hook/v1.ts`; the fixtures
- Bytes, measured in a scratch build: `hook.js` +186
