## Why
Five equal `user-card` rows cannot be told apart. Feature: round 97 item 12, the second part of point 11 of the review; last in line for hook bytes. Depends on: `hook-headroom-round-97`, `watch-names-the-writer`, `profiler-true-handler`, `tree-router-attributes`.

## What Changes
- A component directly in a `repeat` shows its key, else its first short text, muted behind the name. The tree search, Ctrl+K and `aurelia_component_tree` find it.

## Capabilities
### Modified Capabilities
- `component-tree`, `component-tree-ui`, `agent-tools`.

## Impact
`src/hook/item-text.ts` (new), `src/hook-plugins/agent.ts`, `components-tab.ts`, `tree-view.ts`, the palette. +1,541 bytes in hook.js for both versions, with Hide values (the scratch build for Aurelia 2 alone had +642). Aurelia 1: the text only, because its `repeat` has no key.
