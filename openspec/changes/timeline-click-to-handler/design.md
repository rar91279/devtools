## Context

Rows carry `detail.handler` and `componentId`. `calledMethod` (`profile.ts:144`) and `getMemberSource` do the same for a slow handler in the Profiler.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The Profiler writes down that a handler of a parent component has no owner. Check what `componentId` of a Timeline row is: the component whose template holds the handler, or the one of the element.
2. A loaded file has no component on the page: no buttons.

## Decisions

- One function decides for Profiler and Timeline.
- No buttons unless the component has that method. Elements stays where it is.
- Title: `Open increment() of counter in Sources`, and the same with "in your editor".

## Risks

- A method of the same name in a child component would open the wrong place: only when the owner is sure.
