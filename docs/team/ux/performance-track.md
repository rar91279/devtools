# UX spec: performance-track

Owner: UI/UX. Change: `performance-track` (A2 in `../angular-devtools-analysis.md`, item 3 of "Next: inspired by Angular DevTools" in `../roadmap.md`). Binding inputs: `../design-constraints.md` (DC), `../aurelia-capabilities.md` §13.3 (spike), `app-timeline-tab.md` (TL), `aurelia-panel-shell.md`. Angular equivalent: `performance-track.ts` (setting "Show Angular in the Chrome Performance panel").

Scope: one setting and its help text. The feature has **no view of its own**: the spans show up in Chrome's own Performance panel, which we cannot style. This spec covers (1) the setting in the existing settings popover, (2) what the track looks like in Chrome, which is our UI even though Chrome draws it, and (3) its states.

Out of scope: an in-panel flame graph (that is `profiler-tab`, A6, adopt-later), a "record" button in our panel, start/stop of Chrome's recorder (extensions cannot drive it), export.

---

## 1. The setting

Lives in the existing `settings-popover`, under "Flash components on update" (update-highlighting), before Theme. Same row style (`.setting`), plus one help line using the shared `.setting-hint` (`--size-code`, `--text-muted`, indented to the label text).

### 1.1 Default (off, first open)

```
+--------------------------------------------------+
| [x] Follow Elements selection                    |
| [x] Highlight on hover                           |
| [ ] Show Aurelia in the Performance panel        |
|     Adds an Aurelia track to Performance         |
|     recordings. Turn on "Show custom tracks" in  |
|     the Performance capture settings.            |
| Theme                                            |
|  (o) Auto  ( ) Light  ( ) Dark                   |
| Timeline buffer size  [ 500 ]                    |   panel only, as today
+--------------------------------------------------+
```

### 1.2 On

```
| [x] Show Aurelia in the Performance panel        |
|     Adds an Aurelia track to Performance         |
|     recordings. Turn on "Show custom tracks" in  |
|     the Performance capture settings.            |
```
Nothing else changes in our UI. The live region (DC §6) announces "Aurelia performance track on" / "off", like the other settings (`applySetting` in `devtools-shell.ts`).

No gear badge or toolbar indicator while it is on: the overhead is about one `performance.measure` call per span, and the effect is only visible inside a Performance recording. Skipped on purpose; revisit if users report forgetting it is on.

### 1.3 Loading

None. The toggle is optimistic: the checkbox flips at once, the shell sends the new flag to the hook, and it reverts only on error (1.5). The hook call is one `inspectedWindow.eval` and needs no progress UI.

### 1.4 Unsupported (Chrome < 128)

```
| [ ] Show Aurelia in the Performance panel        |   checkbox disabled (aria-disabled + title)
|     Needs Chrome 128 or later.                   |
```
Detect from `navigator.userAgentData.brands` / the `Chrome/NNN` UA token in the extension page. Unknown version: treat as supported. Older Chrome would only show plain "Timings" entries, so this is about honesty, not safety.

### 1.5 Error

The hook is missing (page not inspectable, extension reloaded) or the configure call returns `{ error }`:

```
| [ ] Show Aurelia in the Performance panel        |   reverted to the hook's real state
|     ! Could not reach the page: <message>        |   .notice-error, role=alert, replaces the help line
```
The error line clears on the next successful toggle or when the popover closes. The stored preference is **not** written when the hook rejects it, so the checkbox never claims "on" while the page emits nothing.

### 1.6 No Aurelia / Aurelia 1

- No app detected: the setting stays enabled and stored; it applies when an app is found (`devtools.ts` applies it on every hook install, see 3).
- Aurelia 1: enabled, help line gains `Aurelia 1: only navigation is shown.` (same limit as TL §2.7: lifecycle, events and event bus are not patched in v1).

### 1.7 Narrow

The popover already fits 200px panes. The help line wraps; no truncation, no ellipsis, nothing hides. At the sidebar's minimum width:

```
+------------------------------+
| [x] Follow Elements          |
|     selection                |
| [x] Highlight on hover       |
| [ ] Show Aurelia in the      |
|     Performance panel        |
|     Adds an Aurelia track to |
|     Performance recordings.  |
|     Turn on "Show custom     |
|     tracks" in the           |
|     Performance capture      |
|     settings.                |
+------------------------------+
```

### 1.8 Both surfaces

The setting is a shell setting (like follow/highlight/theme), so it shows in the panel and in the Elements sidebar popover. The pref is shared through `localStorage` and the existing `storage` event sync, so toggling it in one surface updates the other.

## 2. What the user sees in Chrome's Performance panel

This is the real UI of the feature. Layout follows the extensibility API: one `trackGroup` with one track per source, so the flame chart nests correctly and users can collapse what they do not need.

```
Performance panel, after recording a click on counter +   ("Show custom tracks" on)
+--------------------------------------------------------------------------------+
| > Network                                                                      |
| > Main                                                                         |
| v Aurelia                                               <- trackGroup          |
|   Events      [click -> increment()  ]                                         |
|   Components                                                                   |
|   Router                                                                       |
|   Store                                                                        |
|   Messages      |counter:changed                         <- 0-width entry     |
+--------------------------------------------------------------------------------+

After navigating to /users:
|   Router      [ /users ............................................... ]      |
|   Components    [ users-page activate ............................ ]          |
|                    [ user-list activate ................ ]                     |
|                      [ user-card activate ] [ user-card activate ]             |
|                  [ home deactivate ]                                           |
```

| Track | Entry label (measure name) | Span | `color` (DevTools palette) | `properties` (Summary pane) | tooltipText |
|---|---|---|---|---|---|
| Events | `click → increment()` (event type + handler expression, max 60 chars) | `ListenerBinding.handleEvent` start to return | `primary` | target, handler, component | `click on button.increment` |
| Components | `counter activate` / `counter deactivate` | controller activate/deactivate, until the returned promise settles, so children nest under parents | `primary-dark` / `primary-light` | component, hook, id (`aui-N`), parent | `<counter> activate 4.2 ms` |
| Router | the target path, e.g. `/users` (failed: `/users ✕`) | navigation-start to -end / -cancel / -error | `secondary`; error `error` | trigger, instructions, result | `navigation /users (popstate)` |
| Store | the action type, e.g. `increment` | dispatch call to return | `tertiary` | store name, action type | `dispatch increment` |
| Messages | channel or message class | zero-width entry at publish | `tertiary-light` | channel, subscriber count | `publish counter:changed` |

Rules:
- **Labels lead with the thing, not the verb** (`counter activate`, not `activate counter`): Chrome truncates long labels from the end, and the component name is what users scan for. This replaces the analysis hint's `counter#activate`; test authors match `counter activate`.
- **Never rely on colour alone**: the hook name or `✕` is always in the label, as in TL §5.
- Only custom elements get Components entries (same `vmKind === 'customElement'` filter as the Timeline), so template-controller views do not flood the track.
- No values in `properties`: names, ids, paths and counts only. Payloads stay in our Timeline, where they are sanitized.
- Every measure is cleared with `performance.clearMeasures(name)` right after it is created (spike §13.3), so the page's user-timing buffer does not grow and the page's own `getEntriesByType('measure')` is not polluted for long.
- `trackGroup: 'Aurelia'`. Track names are plain English words, no prefixes.

## 3. Interaction

- **Toggle on**: shell writes `PREF_PERFORMANCE_TRACK`, sends the flag to the hook. The hook installs the needed patches (the existing `wrapOnce` patches in `src/hook/timeline.ts`) independent of whether Timeline is recording. While off, each patched function does one flag check (unit test, same pattern as the Timeline).
- **Toggle off**: flag false; patches stay installed but idle. No page reload needed in either direction.
- **Navigation / reload of the inspected page**: the hook is re-installed; `devtools.ts` applies the stored flag to the new hook (same path as update highlighting). When DevTools closes, the hook turns the track off; it comes back when DevTools reopens. Known limit: spans from before the hook is evaluated (the first app activation on a "Reload and record") are missed. The e2e test must state this, not hide it.
- **Independence from Timeline**: Timeline recording and the performance track are separate switches. Turning Timeline off never turns the track off, and the reverse.
- **Using it**: user opens Performance, enables "Show custom tracks" once (Chrome remembers), presses Record (Ctrl+E in that panel), interacts, stops. Clicking an Aurelia entry shows `properties` in Chrome's Summary pane. We add no link back from Chrome to our panel (not possible from a track entry).

## 4. Keyboard

**No shortcut.** It is a rarely toggled setting, reached with Tab inside the settings popover (Space toggles the checkbox, Escape closes, as today).

Checked against what a shortcut would collide with, so nobody adds one casually:
- Ours: Alt+P / Alt+H (shell, panel and pane), Alt+E / Alt+O / Alt+S (inspector), Alt+C (Router), Ctrl+[ / Ctrl+] (panel tabs), Ctrl/Cmd+E, Ctrl+L, Ctrl/Cmd+F, 1-4, Alt+Enter, Ctrl/Cmd+C (Timeline), Shift+R, Ctrl/Cmd+K (Store).
- Chrome / DevTools: Ctrl/Cmd+E and Ctrl/Cmd+Shift+E are Performance "record" and "reload and record"; Alt+T and Alt+D are browser menu accelerators on Windows/Linux (Alt+letter generally opens menus there); Ctrl+Shift+P is the DevTools command menu.
- If one is ever needed, it must be a shell shortcut (works with focus anywhere in the visible surface, LESSONS 2) and go through the `onShortcut` capture handler in `devtools-shell.ts`. No free, non-clashing Alt+letter is obvious; prefer none.

## 5. Accessibility

- Native `<input type="checkbox">` inside a `<label>`, like the neighbours. The help line is linked with `aria-describedby` so screen readers read it with the checkbox.
- Unsupported: `disabled` would drop it from tab order, so use `aria-disabled="true"` plus a `click` guard, keeping it focusable and its reason (`Needs Chrome 128 or later.`) readable through `aria-describedby`.
- Error line: `role=alert`, text + `!` glyph, `--danger` colour (never colour alone).
- Announcements through the shell's single polite live region: "Aurelia performance track on/off". Nothing per span.
- Contrast: the help line uses `--text-muted` (AA), never `--text-faint`.
- Inside Chrome's panel, a11y is Chrome's; our part is readable labels (§2 rules).

## 6. Design constraints for implementation

- **Reuse**: `settings-popover` (add a `performanceTrack` bindable and `SettingKey` `'performanceTrack'`), `applySetting` / `restoreSettings` / `syncSetting` in `devtools-shell.ts`, `readPref`/`writePref` + `parseBoolean`, the shell announcer, `.notice-error`. No new component; nothing to register in `main.ts`.
- **No** `property-list`, `tree-view` or `state-notice` here: there is no list, tree or full-pane state. `state-notice` stays owned by the shell for detection states.
- **CSS**: the shared `.setting-hint` rule in `sidebar-app.css` next to `.setting` (added by update-highlighting or by this change, whichever lands first) (`--size-code`, `--text-muted`, left padding equal to checkbox width + gap). No new tokens, no literals, no media queries.
- **Template**: getters for the derived bits (`performanceTrackHelp`, `isPerformanceTrackSupported`, `performanceTrackError`), not template expressions (CLAUDE.md).
- **Hook**: colours are DevTools palette names (strings), not our tokens; the hook never reads `tokens.css`.
- **Default off**; stored like the other settings.

## 7. Acceptance mapping (for e2e / unit authors)

| Criterion | Check |
|---|---|
| Setting is visible and off by default in panel and sidebar | Open the gear in both; checkbox unchecked, help line mentions "Show custom tracks" |
| On: clicking counter `+` produces an Events entry; navigating produces Components and Router entries | A `PerformanceObserver({ type: 'measure' })` installed in the page before the click sees `click → increment()` with `detail.devtools.track === 'Events'` and `trackGroup === 'Aurelia'`; after a route change it sees `counter activate`-style names on `Components`. Use the observer, not `getEntriesByType`: entries are cleared immediately |
| Buffer does not grow | After 50 clicks, `performance.getEntriesByType('measure')` has no Aurelia entries |
| Off: no entries, one flag check | Unit test on the hook with the flag off: `performance.measure` spy not called |
| Survives navigation | Real-DevTools CDP path (`e2e/tests/store-devtools.spec.ts` pattern): toggle on, reload the page, click `+`, observer sees the entry. This depends on `inspectedWindow.eval` re-installing the hook, so `panel-bridge.ts` alone does not prove it |
| Synced between surfaces | Toggle in the panel; the sidebar popover shows it on |
| Error reverts | Configure rejects: checkbox unchecked, `role=alert` line, pref not written |
| Track visible in Chrome | Manual only (custom tracks need a Performance recording and the "Show custom tracks" setting): record a click, see the Aurelia group. List in the manual test checklist |
