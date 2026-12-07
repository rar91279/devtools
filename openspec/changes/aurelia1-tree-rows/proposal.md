## Why

On Aurelia 1 the template controllers `if`, `else`, `with`, `repeat` and `replaceable` are not tree rows, so a repeated component hangs directly under its parent and "Hide template controllers" has nothing to hide; a component rendered inside a shadow root is not marked, as it is on Aurelia 2. Aurelia 1 parity part 2 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-tree-rows` (roadmap "Next: round 19", item 2, draft items 3 and 4; architecture §25 R19-2).
Dependencies: none.

## What Changes

- The Aurelia 1 tree lists template controllers as rows, with the components of their views under them.
- Aurelia 1 components inside a shadow root carry the "shadow DOM" badge.
- Hovering a v1 template-controller row outlines its rendered views.
- The v1 fixture gets `shadow-card` (shadow DOM) holding `shadow-child`.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree`: MODIFIED "Aurelia v1 tree walks the view controllers"; ADDED "Aurelia 1 template controller rows", "Aurelia 1 shadow root mark".
- `component-overlay`: ADDED "Aurelia 1 template controller outline".
- `component-tree-ui`: ADDED "Aurelia 1 template controller rows and shadow badge".

## Impact

`src/hook/tree.ts` (`walkV1`, `buildV1Tree`), `src/hook/overlay.ts` (`controllerRect`), `tests/hook-tree.spec.ts` (or the v1 tree unit spec), `tests/hook-overlay.spec.ts`, `e2e/fixtures/aurelia1-app/src/components/shadow-card.*`, `shadow-child.*`, `app.html`, `e2e/tests/aurelia1-devtools.spec.ts` (line 79 assertion), `e2e/tests/aurelia1-hook.spec.ts` (line 53 assertion). User guide "Components", "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
