# Design

## Context

- `TimelineRow` carries `stack?: string` and `site?: SourceSite`; the detail shows `<pre class="timeline-stack">` and one Open in Sources / Open in editor pair for `site`.
- `siteFromStack` (`src/hook/message-log.ts`) parses V8 stack lines and skips the hook's own URL.
- The panel shell already routes "Open in Services" for a whole container (`panel-app.showContainer` -> `servicesTab.showContainer(lookup, name)`).
- The pane opens the panel with `au-devtools:open-panel` (`OpenPanelMessage { tabId, componentId? }`).

## Decisions

**D1 One stack parser.** `src/shared/stack.ts` `parseStack(stack: string): StackFrame[]` with `StackFrame = { fn: string | null; site: SourceSite | null; raw: string }`, V8 format (`at fn (url:line:col)`, `at url:line:col`, `async` frames). The hook's `siteFromStack` becomes "first frame whose URL is not the hook's own" on top of it (same behaviour, existing tests stay green). The hook bundles it (no size concern: the hook is not the 4 KB pre-hook).

**D2 `<stack-trace>`.** Bindables `stack: string`, `open: (site) => void`, `openInEditor: (site) => void`. Renders `<ol class="stack-trace" aria-label="Stack trace">`; each frame `<li>`: the function name (or "(anonymous)") as text, then for frames with a site a `button.link-btn` with text `<file>:<line>` (file = last path segment, query dropped), `aria-label` "Open <file> line <line> in Sources", title "Open in Sources (Shift+click: open in your editor)". Click -> `open(site)`; Shift+click or Shift+Enter -> `openInEditor(site)`. Frames whose URL starts with `chrome-extension://` or ends in `/build/hook.js` are omitted; frames without a URL are text only. Keeps the existing copy-to-clipboard of the whole stack (unchanged button). The Timeline uses it in place of the `<pre>`; results are announced (item 1 / editor copy).

**D3 Show in Services.** Panel only (the pane has no Services tab, as today's Show container). Each Injected row (enhanced DI, Aurelia 2) gets a `text-btn` "Show in Services", `aria-label` "Show <key> in Services". It calls the bound `showRegistration(componentId, componentName, key)`; `panel-app` switches to Services and calls `servicesTab.showRegistration(lookup, key)`, which runs `showContainer` and then selects the registration row whose key label equals `key` and focuses it. If no row matches (registered higher up), it selects the nearest ancestor container that has it, else stays on the container and announces "<key> is not registered in this container or its parents."

**D4 Profiler.** The detail line adds two buttons after "Select in Components": "Open in Sources" (`openInSources(componentId)`) and "Open in editor" (editor target `component`). Disabled with the existing title "This component is no longer on the page." when the component is gone; editor unavailable reason as everywhere.

**D5 Early events.** `earlyEventsNote` text stays (item 6 rewrites it); after it a link "Show in Timeline" calls `debugHost.openPanel(undefined, 'timeline')`. `OpenPanelMessage` gains `tab?: string`; `devtools.ts` forwards it; `panel-app.onOpenPanel` switches to that tab. When the panel cannot be shown, the existing fallback label "Switch to the Aurelia tab" applies.

## Data flow

- Stack: hook records `stack` (unchanged) -> Timeline row -> `parseStack` in the UI -> click -> `debugHost.openSourceSite(site)` (item 1) or `editor.open({ kind: 'site', site })`.
- Services: inspector (enhanced DI snapshot, unchanged) -> shell `showRegistration` -> Services tab (existing snapshot pull) -> selection.
- Early events: pane -> `chrome.runtime.sendMessage(au-devtools:open-panel, tab)` -> devtools page -> panel shown -> panel-app tab switch.

## Contracts (architecture §4)

- `types.ts`: `StackFrame` (in `src/shared/stack.ts`, exported), `OpenPanelMessage.tab?: string`.
- No new hook method.

## Aurelia 1 vs 2

Stack frames: both (v1 errors and bus rows have stacks). Early events link: both. Show in Services and Profiler links: Aurelia 2 only, where those features exist.

## Performance

`parseStack` runs once per selected row (≤ 50 frames, cut beyond with "… <n> more frames" text). No page cost.

## Risks

- Non-V8 stack formats (none in Chrome) -> frames render as text.
- Registration key labels differ between the inspector and Services (`friendlyName` vs class name) -> both come from the same DI helpers; unit test with a mangled-name fixture shape; fallback announcement.

## Out of scope

Owners, Route, Slots, DOM event target, navigation rows, Services class to Sources, Store to Timeline (round-8 candidates).
