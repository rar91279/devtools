## Why

Round 88 (`window-shortcuts-capture`) found that the DevTools extension keyboard forwarder listens on the extension page's `document` in the bubble phase and does not check `defaultPrevented`, so only stopping the propagation keeps a key from DevTools. The Components, Services and Resources tabs focus their find field on Ctrl/Cmd+F from a `keydown.trigger` on their tab root element and call only `preventDefault` (backlog row "Tab-root Find handlers without `stopPropagation`"). The key then bubbles on to `document`, where the forwarder may also open the DevTools Find bar, in a real window more than headless.

## What Changes

- `components-tab.ts`, `services-tab.ts` and `resources-tab.ts` `onKeydown`: call `stopPropagation()` next to the `preventDefault()` for the Find shortcut. Keys they do not act on pass on unchanged.
- The tab root element is inside the page, so stopping there is enough: the forwarder on `document` runs after it. No window listener, no capture phase.
- No shortcut changes its key or its action; nothing visible changes.

## Capabilities

### Modified Capabilities
- `devtools-panel`: Find on the Components, Services and Resources tab roots stays in the panel.

## Impact

Code: the three tab view-models and their unit specs (`tests/components-tab.spec.ts`, `tests/services-tab.spec.ts`, `tests/resources-tab.spec.ts`). E2E: one real-DevTools Ctrl+F focus test per tab in existing specs (written by the developer, run by QA). No hook bytes. Panel only.
