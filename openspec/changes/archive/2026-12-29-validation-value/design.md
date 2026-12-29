## Context

`outcomeOf` in `validation.ts` maps the results; a result holds `object` and `propertyName`. `resultOf` in `src/hook/updates.ts` already reads a property without running a getter. The kit hands functions of the hook to the plugin file.

Contracts: `architecture.md` section 4. New in `types.ts`: `ValidationErrorRow.value?: string`.

## Verify first

1. Build it and measure first: both files must stay under their bars. If they do not, stop, restore, close the wish for good in the backlog and say so.
2. Aurelia 1: `object.__observers__[name].currentValue` is the value of an observed property; a dirty-checked one has none.
3. That `validationChanged` compares the same text, so typing refreshes the table and nothing else flickers.

## Decisions

- One function from the hook, `valueText(object, name)`: the preview of the value, or an empty text when only a getter could tell. The second read for Aurelia 1 stands in the plugin file.
- `outcomeOf` moves into `validationTools`, so the helper needs no wrapper; that saves the 11 bytes.
- The panel hides by property name and by the keys in the preview, with the functions of `hide-secrets.ts`, as in other tables.
- `value` is optional. With an older hook the cell is empty.
- `forms` for agents passes the rows on and hides only `message`. So `rest.ts` leaves the value out for them; measured +15, `hook-agents.js` 29,987 of 30,000.
- An empty string shows as `""`, `undefined` and `null` as those words, a property that is not there as nothing.

## Risks

- `hook.js` has 13 bytes left until R100/16. R100/15 needs 8 of them; nothing else before it needs any.
- The value is the one at the read, not the one at the check.
