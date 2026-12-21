## Context

Read on HEAD `d3d6bc93`. `services-tab.ts:711` maps each `RegistrationConsumer` (`{ componentId, name, how, field? }`, `src/shared/types.ts:702`) to a row with `text` "field <name>" or "in inject"; `services-tab.html:119-124` repeats them keyed by `componentId`. Resources Used in (`resources-tab.html:71-78`) is the pattern: link, muted "· <count text>", "and N more".

## Verify first

1. Unit at HEAD: twelve consumers named `counter` with `field ea` render twelve rows (the test fails after the change).
2. Check what the hook answers on the v2 fixture for `IEventAggregator` in the root container (how many `counter` rows) to pick the e2e expectation.

## Decisions

**D1** Group key: `name` + `text` ("field ea", "in inject"). A component that injects the same service through two fields gives two groups (they answer different questions).

**D2** Row: `<link name>` then muted "· field ea" and, for a group of 2 or more, "· 12 instances". The link title "Select <name> in Components" selects the group's first instance; with more than one, the title adds "(the first of 12)".

**D3** Order: as the hook answers (first appearance), no sorting.

**D4** Cap 200 groups panel-side, then a muted "and N more" row (N = groups left out). The count slot stays `usedBy.length` (instances).

## Noise check (UX expert)

Fewer rows, no new always-visible element: the count words appear only on groups of 2 or more.

## Not done

- No per-instance list inside a group (select the component in Components to step through the tree).
