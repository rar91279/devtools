## Context

Read on HEAD `bb7b71d3` (round 81 QA). Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714. Panel-side only.

At HEAD:
- `inspector-view.ts:682` `kindLabel` returns "custom element" whenever `nodeType !== 'custom-attribute'`; `sidebar-debug-host.ts` (about line 1146) sends a by-key selection as `customElementInfo`. The e2e `force-branches-devtools` "Aurelia 2 promise forced Rejected…" (line 70) fails on it.
- `creation-flame.html:5-12` kind buttons: `class="text-btn"`, `aria-pressed`, no `data-icon`.
- `messaging-tab.ts:1019` `logLabel`: `Log ${label} to console`. Dispatch ("Dispatch signal X") and Publish ("Publish a message on X") already contain their visible words.

## Verify first

1. Write a unit test that selects an `if` (and a `promise`) through the by-key path (node type custom-element) and expects "template controller"; it must fail at HEAD.
2. Run `bun test tests/nav-action-usage.spec.ts` and see the creation-flame failure at HEAD.
3. Grep `e2e/` for "to console" names before changing `logLabel`.

## Decisions

**D1 Kind label order.** `component.force || BUILT_IN_TEMPLATE_CONTROLLERS.has(name)` gives "template controller" first; then `nodeType` picks custom attribute or custom element. A custom attribute selected from the tree still reads "custom element" when the host gives no kind; fixing the host's by-key kind is not needed for the defect and stays out (smallest fix, as the review said).

**D2 Segmented look.** One class `segment-btn` on the five kind buttons, listed in the test's EXCEPTIONS with a one-line reason. No icons: none of the known icons means component, view, binding or subscription, and inventing five icons is noise.

**D3 Label in name.** `Log to console: ${label}`, else "Log to console".

## Not done

- The host sending the real node kind for by-key selections (custom attributes picked in the tree): not needed for the defect.
