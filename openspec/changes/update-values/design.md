## Context

Code read on HEAD `cb0467be`. Contracts: architecture section 4 (pull `getRecentUpdates(id)` through `inspectedWindow.eval`; push `update-counts` through `postMessage`).

- `src/hook/updates.ts:81` `wrapUpdateTarget` calls `record(this)` before the original `updateTarget`; the first argument is the value being written, on Aurelia 2 and Aurelia 1.
- `onUpdate(binding)` pushes `{ t, ref: WeakRef(binding), cause? }` into a ring of `RECENT_MAX` (20) per component; `recent(id)` resolves live entries and `describe(binding)` gives `{ target, expression }`; `update-counts` carries `last[id]`.
- `src/shared/value-preview.ts` `previewValue(value)`: bounded console-style one-line preview (first entries only). The hook already bundles shared code.
- Inspector row: `inspector-view.html:237`; badge title: requirement "Count badge names the last update" (`component-tree-ui`).

New `types.ts` fields: `RecentUpdate { …; value?: string; previous?: string }` (previews, each at most 60 characters with "…").

## Decisions

**D1 Measure first (write cost).** Before building, measure with `HOOK_MEASURE` on both fixtures (3 runs each, at HEAD and after): Track updates on, 500 counter clicks, and the v2 fixture's largest repeat refresh. Two candidates, build the cheaper one if both stay within the run-to-run spread, else stop and report:
- (a) keep raw: a held value is the primitive itself or a `WeakRef` to an object or function (strings are referenced, not copied); previews are made in `recent()` and in the `update-counts` emit.
- (b) preview at write: `previewValue(value)` cut to 60 characters, stored as a string.
Expected: (a) is cheaper per write; its cost is memory held by at most 20 entries per component plus one previous value per binding (strings could be large: cap what is kept with `typeof v === 'string' && v.length > 200 ? v.slice(0, 200) : v`). (b) shows the object as it was at write time; (a) shows it as it is at read time. Record which was built and why in Results.

**D2 Previous value.** One `WeakMap<object, Held>` from binding to the value it last wrote, filled in `onUpdate` only for bindings that are counted (after `componentToCount`). The ring entry keeps `{ value, previous }`; `previous` is absent for the first write after tracking started. Turning tracking off, Clear counts and removing the component reset the map with the rings (the existing `recent.clear()` places).

**D3 Read.** `recent(id)` returns `value` and `previous` as previews (`previewValue`, 60 characters); a `WeakRef` that is gone previews as "(gone)". The newest entry in `update-counts` `last[id]` carries the same two fields (one preview per reported id per frame, not per write). An older panel ignores the extra fields; a newer panel on an older hook shows no values.

**D4 UI words.** Inspector Recent updates row: after the expression, `<span class="recent-update-value mono">${previous} → ${value}</span>`, or `${value}` alone when `previous` is absent; nothing when `value` is absent (older hook). Two spaces of gap through a `--space-*` token, never raw px. Getter on the row model, no template expression beyond a field read. Badge title: "Updated <n> times. Last: <target> ← <expression> (<previous> → <value>)", or "(<value>)" without `previous`, or as today without values. The screen reader label of the row is unchanged (the title is extra detail).

**D5 No masking in the panel.** The inspector already shows property values unmasked; previews follow that rule. Copy and Export are not touched by this change.

## Results

(filled by the Developer)

## Risks

- A binding that writes large objects at a high rate: (a) holds only a `WeakRef`; (b) previews at most `MAX_ITEMS` entries. D1 decides with numbers.
