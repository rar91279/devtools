## Why
Five equal `user-card` rows cannot be told apart. Feature: round 97 item 12, the second part of point 11 of the review; last in line for hook bytes. Depends on: `hook-headroom-round-97`, `watch-names-the-writer`, `profiler-true-handler`, `tree-router-attributes`.

## What Changes
- A component directly in a `repeat` shows its key, else its first short text, muted behind the name. The tree search and Ctrl+K find it.

## Capabilities
### Modified Capabilities
- `component-tree`, `component-tree-ui`, `agent-tools`.

## Impact
`src/hook/tree.ts`, types, `components-tab.ts`, `tree-view.ts`, the palette. Measured in a scratch build for Aurelia 2: +642 bytes in hook.js, with Hide values. Aurelia 1: the text only, because its `repeat` has no key.
