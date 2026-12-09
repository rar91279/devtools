# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). Find handlers: `components-tab.ts:854`, `timeline-tab.ts:860`, `messaging-tab.ts:203` (`event.code === 'KeyF'`), `profiler-tab.ts:851` (Ranked only), `router-tab.ts:217`, `services-tab.ts:627`, `resources-tab.ts:218`, `inspector-view.ts:949`. `src/shared/shortcuts.ts`: `isTyping(target)` (input, textarea, select, contenteditable) and `isClearShortcut`; `SHORTCUTS` row "Ctrl+F / Cmd+F" lists where it works; `tests/shortcuts.spec.ts` keeps `SHORTCUTS` equal to `shortcuts.adoc`.

## Decisions

**D1 Check.** `isFindShortcut(event)`: Ctrl or Cmd with `F` (by `event.key`, so layouts that move F still work; Messaging's `event.code` test is replaced) and without Alt or Shift; or `event.key === '/'` without Ctrl, Cmd or Alt and with `isTyping(event.target)` false. Shift is allowed for `/` (de-DE types `/` with Shift+7).

**D2 Handlers.** Each of the eight handlers replaces its own key test with `isFindShortcut(event)` and keeps its own extra conditions (Profiler: Ranked view with results). `preventDefault` as today, so `/` does not type into the focused field.

**D3 Words.** The `SHORTCUTS` row becomes "Ctrl+F / Cmd+F or /"; `shortcuts.adoc` and the guide follow; the Settings shortcut list renders it from `SHORTCUTS`.

ASK USER default: `/` works in the panel and the inspector, never while typing.

## Measurement

Not a recording path.

## Results

## Findings
