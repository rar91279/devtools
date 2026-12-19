## Why

Round 68 QA left a layout miss in Services, a wording question for the PO, two missing docs shots and no Aurelia 1 regression test for the fixed "picked app dropped" defect. The lead's fix `3aed3495` also changed two behaviours (the switcher icon below 900 px; an Elements selection widens the scope only while the panel is hidden) that the archived specs still describe the old way.

Feature id: `round-68-leftovers` (round 69 group C). Dependencies: `app-switcher`, `services-used-by` (archived). 0 hook bytes.

## What Changes

- Services: the "Used by" error notice sits under its section header like every other section body (today 16 px off; QA's section-indent check).
- Services (PO decision on QA's question): a container whose registrations are all framework ones reads "framework only" in the tree while the Framework chip is off and no filter text is set, instead of "0 services", which looked like an empty or broken container.
- Specs follow `3aed3495`: the narrow switcher threshold is 900 px; a selection from DevTools while the panel is shown no longer widens the scope.
- e2e: an Aurelia 1 `?twoApps` test picks `second-app`, waits 2 s and expects Messaging to keep only App 2 (round 68 defect 2).
- Docs screenshot spec: shots of the app switcher (open menu) and of the warning badge in Components. QA regenerates the screenshots.

Not changed: warnings are still captured only while the Timeline records (round 68 ASK USER, unanswered, default kept).

## Capabilities

### Modified Capabilities
- `services-tab`: framework-only count wording; Used by notice placement.
- `devtools-panel`: narrow switcher threshold.
- `multi-app-pages`: selection from DevTools while the panel shows.

## Impact

- `src/panel/tabs/services-tab.ts|html` (and shared section styles only if the notice needs it).
- `e2e/tests/app-switcher-devtools.spec.ts`, `e2e/docs/screenshots.spec.ts`; Antora image references for the two new shots.
- Docs: `docs/user-guide.md` Services counts, the switcher width; Antora `services.adoc` and the panel page.
