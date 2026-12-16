## Why

Round 51 items 2 and 3 from the user's manual check (roadmap "Next: round 51", order 2). Depends on nothing; touches the same Track updates setting, so both items are one change.

- Item 2 (bug-1.png): the Updates notice "Track updates is off. ⏻ Turn on". (a) The button does not sit on the text line: `.text-btn` is `inline-flex` with `height: 20px` (`src/sidebar/styles/base.css:276-287`) inside the `p.empty.small` text (`src/sidebar/components/inspector-view.html:232`), so it aligns by its baseline and rides above the text. (b) "Turn on" does nothing and says nothing: in the Sources pane `sources-app.html:24-32` binds neither `update-highlight` nor `turn-on-updates` on `inspector-view`, so the section always says "off" and the click calls the null bindable `turnOnUpdates` (`inspector-view.ts:386`); the panel and the Elements pane bind both (`components-tab.html:104`, `sidebar-app.html:69`), and there the click works but its only feedback is the screen-reader announcement. The e2e (`update-highlighting-devtools.spec.ts:89`) covers the panel only.
- Item 3 (bug-2.png): one checkbox "Track updates" does two things: counting (tree counts, Updates list) and the on-page outline. The user wants them apart. They are cheap to keep apart: the hook already separates counting (`onUpdate`, `counts`, `recent`) from drawing (`draw` loop over `drawBox`, `src/hook/updates.ts:232-251`); one flag skips the loop. Outline off is also cheaper (no `controllerRect` layout read per frame).

## What Changes

- The notice's button sits on the text line (vertically centred with the text); "Turn on" works in all three surfaces and its result is visible: the section body changes to the update rows or the empty text at once.
- The Sources pane binds the Updates state and "Turn on" like the other surfaces.
- Settings: "Track updates" (counts in the tree and the Updates list; Alt+U) and, under it, "Outline updates on the page" (off by default, user decision 2026-12-16; disabled while Track updates is off). Stored as `au-devtools.updateOutline`. Existing users lose the outline until they turn it on (user decision).
- Hook: `enableUpdateHighlight(on, outline = true)`; with outline off no box, no flash host, no rect read; counts and recent updates unchanged. Aurelia 1 and 2 (same module).

## Capabilities

### Modified Capabilities
- `devtools-settings`: Track updates hint; new Outline updates setting.
- `component-update-highlighting`: outline flag in the hook.
- `component-inspector`: notice layout and visible Turn on.
- `sources-sidebar`: Updates section bound in the Sources pane.

## Impact

`src/sidebar/components/inspector-view.html`, `src/sidebar/styles/inspector.css` (or the file holding `.recent-updates`), `src/sources/sources-app.html`, `src/sidebar/components/settings-page.ts|html`, `src/sidebar/preferences.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/hook/updates.ts`, `src/hook/install.ts`, `src/shared/types.ts` (the debug host signature), user guide and Antora `settings.adoc` / `components.adoc`. v1: works as on v2. No new dependency, permission or pre-hook byte.
