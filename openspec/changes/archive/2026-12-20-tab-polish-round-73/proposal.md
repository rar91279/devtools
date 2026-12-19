## Why

User decision of 2026-12-19 (backlog "Round 73"): build the unpicked round 69 UX review rows. Five of them are small wording and layout fixes in four tabs:
- M2. Memory "WHERE OBJECTS ARE CREATED" is the only uppercase heading in the panel (`memory-tab.css` `.memory-section-title`).
- M3. The Memory Columns button sits inside the "Measure" header cell; in the other tables it sits at the right end of the header row.
- RT3. Router History Details are cut off ("8 ms · redirected fro…") and the full text is nowhere in the row.
- MS1. Messaging Subscribers "Owner" shows a bundle position (`index-<hash>.js:27295`) when no owner is known. Round 68 landed the owner (`<name>` when known); the header still says Owner over a column of sites.
- V1. Validation Fields "Ran" is a cryptic header; its meaning is only in the title.

Feature id: `tab-polish-round-73` (round 73 item 2). Dependencies: `messaging-owner-and-causes` (owner on subscriber rows, archived), `plugin-tabs` (Validation tab, archived), `table-columns` (Columns menu, archived). 0 hook bytes.

Aurelia 1: every row applies on both versions. Memory "Where objects are created", Router History, Messaging Subscribers and Validation Fields all exist on Aurelia 1 with the same templates; no Aurelia 1 gap.

## What Changes

- Memory: the creations block becomes a shared `.section` with a `section-header` button (disclosure, sentence case "Where objects are created"), open by default; Record creations opens it.
- Memory: the Columns button moves to the right end of the counts table's header row.
- Router History: each Details cell carries its full text as its title.
- Messaging Subscribers: the third column's header and its Columns menu item read "Owner" when at least one shown subscriber has an owner, and "Subscribed at" when none has.
- Validation Fields: the header "Ran" becomes "Validated" (title kept: "Whether the field has validated once").

## Capabilities

### Modified Capabilities
- `memory-tab`: creations section header, Columns button place.
- `panel-router-tab`: History Details title.
- `messaging-tab`: subscriber owner column header.
- `validation-tab`: Fields header.

## Impact

- `src/panel/tabs/memory-tab.ts|html|css`, `router-tab.html`, `messaging-tab.ts|html`, `validation-tab.html`.
- Unit: `tests/memory-tab.spec.ts` (heading now `.section-title`, disclosure, Columns button place), `tests/router-tab.spec.ts`, `tests/messaging-tab.spec.ts` ("gives the subscriber list a header and hides Owner": its rows have a site and no owner, so the header becomes "Subscribed at"), `tests/validation-tab.spec.ts`.
- e2e (written, QA runs): `memory-creations-devtools` (section header), `table-columns-devtools` (the Messaging subscribers hide step names the menu item; on the fixture rows with an owner it stays "Owner"; check which the fixture shows).
- Docs: `docs/user-guide.md` (Memory, Router History, Messaging Subscribers, Validation Fields) and Antora `memory`, `router`, `messaging`, `validation`. Screenshots are QA's run.
