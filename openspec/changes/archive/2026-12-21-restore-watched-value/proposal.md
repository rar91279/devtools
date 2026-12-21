## Why

Round 79 item G12 of `docs/team/parity-research-2026-12-21.md`: component-state time travel (Effect UI repaints the page as it was at an earlier entry; Redux time-travels its store). We time-travel store state only (`src/hook/store.ts`, Store tab). The user (2026-12-21): design first (page memory per change, only while recording, capped), build the smallest useful version, for example rewind one component's own properties to a recorded Timeline update, or record why not.

The Timeline already records, while it records with Log changes on a property, a watched-change row with the component id, `title` `<component>.<prop>`, `detail.from`/`to` previews and a typed `payload { oldValue, newValue }` copied by `sanitizeForTransport` (`src/hook/timeline.ts` `recordChange`). That payload sits in the capped buffer (500 rows) and is the page memory per change the user asked about: it already exists, only while recording, capped.

## What Changes

- Design first: design.md D1-D3 pick the smallest useful version and say why the larger ones are not built.
- The Event detail of a watched-change row gets "Restore old value" in its existing more menu (where "Exclude this event" lives): it writes the row's old value back to that component's property through the panel's existing property write (`setPropertyById`), announces "Restored <prop>", and the write shows as a new change row while Log changes is on.
- Only when the old value comes back exactly: a number, boolean, `null` or a string recorded as a string, on a top-level property of a component that is still on the page. Otherwise the item is not shown (nested and getter watches, objects, arrays, dates, cut or circular values).
- Aurelia 1 and 2 (Log changes and the property write exist on both).
- UX noise check (UX expert, 2026-12-21): no new visible button; one menu item, shown only where it works; its title says "Set <prop> back to <from>".

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `timeline-tab-ui`: Restore old value on watched-change rows.

## Impact

`src/panel/tabs/timeline-tab.ts` and `.html` (menu item, eligibility getter, write, announce); unit `tests/timeline-tab.spec.ts`; e2e (written, QA runs) a Timeline Log changes spec on both fixtures; docs `docs/user-guide.md` (Log changes and pause on change, Timeline tab), `docs/antora/modules/ROOT/pages/timeline.adoc`. 0 hook bytes. No dependency, permission or manifest change.
