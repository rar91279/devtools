## Why

Feature R101/14 (group 5, M). Depends on nothing.

Two places decide which editor counts and how Vite is asked: the link handler of DevTools and *Editor* in the panel. They can drift apart. And after a reload *Editor* can say "Could not find this code in the page's scripts" on every click until the next reload.

## What Changes

- One module says which editor counts and sends a file to Vite; both callers use it.
- When the code is not found, the kept texts and maps of the page are thrown away and it is looked for once more.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-source-navigation`: One rule for the Vite dev server; Code is looked for again after a reload

## Impact

- `src/shared/editor-link.ts`, `src/devtools/link-handler.ts`, `src/sidebar/editor-opener.ts`, `editor-open.ts`, `source-locator.ts`, `sidebar-debug-host.ts`
- Bytes: none in the hook
