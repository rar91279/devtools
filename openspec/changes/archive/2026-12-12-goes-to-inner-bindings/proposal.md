## Why

Data flow's Goes to misses a value that reaches a view only through an inner binding. In `<div if.bind="open"><span>${user.name}</span></div>`, asking where `user` goes shows nothing, because `hopsIn` skips a template controller whose own binding does not read the value before it looks into the controller's views. The guide documents this as a limit (round 23 QA notes row).

Roadmap feature id: `goes-to-inner-bindings` (roadmap "Next: round 34", item 2). Dependencies: after item 0; it touches `src/hook/reactivity.ts` only.

## What Changes

- A template controller whose own binding does not read the value is visited anyway. Its node is kept only if at least one hop was found inside its views; it then reads like today (controller name and its own expression) with the inner hops one 12px step deeper.
- Unread controllers are visited after the read bindings of the same list, so they cannot use up the 200-view cap before a controller that reads the value.
- The guide's limit sentence goes.

Aurelia 1: the same in the `boundProperties` loop of `hopsIn`; the owner check stays for children, not for controllers being entered. Checked on the v1 fixture three times.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-inspection`: MODIFIED "Downstream through template-controller views" (its unread-controller scenario changes) and "Downstream views on Aurelia 1" (the same on Aurelia 1); ADDED "Unread template controllers are entered".

## Impact

`src/hook/reactivity.ts` (`hopsIn`, `controllerNode` unchanged), `tests/hook-reactivity*.spec.ts`, the fixtures' `user-card` views (an unread `if` around an owner read, both fixtures, if the first task finds none), `e2e/tests/data-flow*-devtools.spec.ts`, `docs/user-guide.md` (Data flow), `docs/antora/modules/ROOT/pages/components.adoc`. Read-only, only while Data flow is read; no recording path, permission, dependency or pre-hook byte.
