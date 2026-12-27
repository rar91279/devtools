## Context
Heads today: `timeline-detail-head` (Timeline, Problems), `i18n-detail-head`, `validation-detail-head`, `profiler-detail-heading`, the bars of Services, Resources, Messaging, Router and Store, and the inspector header.

## Verify first
- Which heads wrap today and why: "Event detail header" asks for the full title.
- Whether the inspector header can use the element or only its measures: it has the picker of the frame, the star and the breadcrumb.

## Decisions
- The name and an optional state are bindables, the actions a slot. No bindable is named like an Aurelia attribute.
- A long title wraps in Timeline and Problems and the bar grows with it; elsewhere it is cut, with the full text in the title.
- Timeline and Problems: `Caused by` in Details; Messaging: in "Published from"; the Store as today in "Dispatched from".
- The copies of the styles go in the same commit.

## Risks
- Focus goes to the detail with Enter; the element that takes it must stay the same.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
