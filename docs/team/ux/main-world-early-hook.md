# UX: main-world-early-hook

Owner: UI/UX. Inputs: `docs/team/design-constraints.md` (binding), `docs/team/architecture.md` §3.1 / §4, `docs/team/roadmap.md` feature 1.
Status: planning. No source changes in this phase.

## 0. What the user sees from this feature

This feature is page-side plumbing. It adds **no new view, no new component and no new tokens**. Its UX job is to make the existing surfaces stop giving wrong information and stop flickering:

| Today | After the pre-hook |
|---|---|
| Detection waits for `[au-started]`, which is missing when the app sets `hideProp` and on minified builds. The icon stays grey and the sidebar says "No Aurelia application detected" on a working app. | Detection comes from the `au-started` **event**, caught at `document_start`. The icon turns colour as soon as the app starts, with DevTools closed. |
| "Reload the page with DevTools open so the extension can attach." | A reload is needed in one case only: the tab was open before the extension was installed, updated or reloaded (content scripts do not run in tabs that already exist). The copy says that. |
| The DI section is empty on production builds (`_resolvers` is mangled) and says "No dependency information available.", which reads as "this component has no dependencies". | DI lookup by `friendlyName` works in production builds. If it still finds nothing, the section says *why*: "not available for this build" or "no dependencies". |
| Events that happen before DevTools opens are lost. | The pre-hook buffers up to 200 early events. If the buffer overflowed, the UI says how many were dropped instead of silently showing a partial history. |

Everything below covers those four surfaces: the toolbar icon and popup, the sidebar detection notices, the DI section, and the early-events note. The new Aurelia panel (`aurelia-panel-shell`) reuses the same notices and must use the same copy.

Out of scope here (named so nobody builds it in this change): an "apps" switcher for several roots (belongs to `controller-component-tree`), a "hook status" debug page, a buffer-size setting (belongs to the panel settings), new icons.

---

## 1. Mockups

All mockups show the Elements sidebar at its usual width (~320px) unless marked. Notices use the existing `.notice` / `.notice-title` markup at the top of `sidebar-app.html`. No layout changes.

### 1.1 Default (detected, v2, DevTools opened after the app booted)

Nothing new. The sidebar looks like today. The differences: it got here without a reload, and the version label is filled in from the pre-hook.

```
+-----------------------------------+
| [pick] [Find component  ] [fol] v2|   <- toolbar-version from pre-hook `version`
+-----------------------------------+
| <user-card>  custom element [<>]{}|
| v Bindables                     2 |
| v Properties                      |
| v Dependencies (DI)               |
|     IEventAggregator   singleton  |   <- now filled on the production fixture
|     IRouter            singleton  |
| > Timeline                        |
|   12 early events (before         |   <- only when the pre-hook buffer had events
|   DevTools opened)                |
+-----------------------------------+
```

### 1.2 Detecting (loading)

Existing notice. Change: show it only after 300ms (design-constraints §7). The pre-hook usually answers at once, so without the delay the notice would flash.

```
+-----------------------------------+
|                                   |
|  Looking for Aurelia...           |   .notice, inside the live region, 300ms delay
|                                   |
+-----------------------------------+
```

### 1.3 Not detected (empty)

Two variants, chosen by whether the pre-hook global exists in the page.

**A. Pre-hook present, no `au-started` and no v1 `aurelia-composed` seen.** The honest "no Aurelia here" case. No reload advice, because a reload changes nothing.

```
+-----------------------------------+
|  No Aurelia application detected  |   .notice-title
|  This page has not started an     |
|  Aurelia app. Apps started later  |
|  are picked up automatically.     |
+-----------------------------------+
```

**B. Pre-hook absent.** The tab was open before the extension was installed or reloaded, or it is a sandboxed/opaque frame where content scripts do not run. The reload advice stays, now with the reason.

```
+-----------------------------------+
|  No Aurelia application detected  |
|  The extension was not active     |
|  when this page loaded. Reload    |
|  the page to attach.              |
|  [ Reload page ]                  |   .text-btn, text label
+-----------------------------------+
```

`[ Reload page ]` calls `chrome.devtools.inspectedWindow.reload()` through `sidebar-debug-host.ts` (the only file allowed to touch `chrome.*`). Variant A has no such button.

### 1.4 Disabled (opt-out)

Copy and markup unchanged. The pre-hook removes itself at `DOMContentLoaded` or on `au-started` when it sees an opt-out flag. The disabled state must therefore come from the opt-out check, not from "hook missing", or the page would show variant B.

```
+-----------------------------------+
|  Aurelia DevTools is disabled on  |
|  this page                        |
|  The application opted out with   |
|  the aurelia-devtools meta tag or |
|  a global flag.                   |
+-----------------------------------+
```

Precedence when several apply: extension reloaded > disabled > detected > not detected B > not detected A > detecting.

### 1.5 Error

The pre-hook has no global error state. It is wrapped in try/catch and fails silently (architecture §7 risk table), so from the UI a broken pre-hook looks like variant 1.3 B. Errors that do surface are per section:

```
| v Dependencies (DI)               |
|   Could not read dependencies.    |   .notice-error inside the section, role=alert
|   [ Retry ]                       |   .text-btn
```

The early-buffer overflow is a note, not an error (it is expected behaviour, so it is not red):

```
| > Timeline                        |
|   200 early events, 37 dropped    |   .empty.small, --text-muted
|   (buffer limit).                 |
```

### 1.6 Partial / unsupported (DI)

Replace the single "No dependency information available." line with whichever state applies:

```
| v Dependencies (DI)               |
|   No dependencies.                |   lookup worked, the component injects nothing
```
```
| v Dependencies (DI)               |
|   Not available for this build.   |   lookup by friendlyName found no container keys
```
```
| v Dependencies (DI)               |
|   Not available for Aurelia 1.    |   v1 page
```

All three use `.empty.small`. Never hide the section silently (design-constraints §7 "Partial / unsupported").

### 1.7 Narrow (200px)

Notices already wrap (`max-width: 44ch`, grid). Rules for this feature at 200px:
- `[ Reload page ]` wraps to its own line, left aligned, never truncated.
- The early-events note wraps. Numbers stay at the start of the line so they are not cut off.
- The version label is the first toolbar item to hide (design-constraints §8). Detection must not rely on it being visible: the icon and the notices carry the state.

```
+--------------------+
| No Aurelia app     |
| detected           |
| The extension was  |
| not active when    |
| this page loaded.  |
| Reload the page to |
| attach.            |
| [ Reload page ]    |
+--------------------+
```

### 1.8 Toolbar icon and popup

Icon behaviour stays the same: grey by default, the colour v1/v2 icon on detection (existing `setIcon` / `setPopup` in `background.ts`). New: this now happens with DevTools closed, and on `hideProp` and minified apps.

Popup copy fix (`src/popups/enabled-v2.html`): drop "(You may have to reload this page)", which is no longer true. Keep it in `enabled-v1.html` only if v1 detection still needs a reload in practice.

```
+------------------------------------------------+
| Aurelia 2 detected on this page.               |
| Open DevTools > Elements > Aurelia side pane.  |
+------------------------------------------------+
```

`missing.html` stays "Aurelia not detected". Do not restyle the popups in this change. They use inline styles today, and moving them onto tokens is a separate cleanup.

---

## 2. Interaction details

- **Apps that start late.** If the sidebar shows variant A and the app then fires `au-started` (lazy boot, micro-frontend), the sidebar switches to Detected with no user action. That is why variant A says "picked up automatically".
- **No reload loops.** The UI never reloads the page by itself. A reload happens only from the variant B button.
- **Opening DevTools does not change the page.** With the pre-hook, nothing visible changes in the page when the pane opens (no class added, no flash). The full hook still installs on open, invisibly.
- **Several apps.** `hook.apps.length > 1` is recorded but not shown by this change. The sidebar keeps inspecting `$0`, which already works per element. The app list UI belongs to `controller-component-tree`.
- **Early-events note** appears only when the buffer count is above 0. It is not clickable in the sidebar (Timeline is a section there). In the panel, the Timeline tab shows the replayed events first, with the same note as the first row.
- **Timing.** Detecting notice: 300ms delay, no minimum display time. State switches are instant, with no animation (design-constraints §3).

## 3. Keyboard

No new shortcuts. Requirements for what this change touches:

| Element | Keys |
|---|---|
| `[ Reload page ]` | Reached with Tab; Enter/Space activates. It is the only focusable element in that notice. |
| DI section `[ Retry ]` | Tab, Enter/Space. After a retry, focus stays on the section header and is not lost to `body`. |
| Notices | Not focusable (no `tabindex`). They are announced through the live region. |

Existing keyboard paths (toolbar, search, tree) must behave the same when detection arrives early. In particular, focus must not jump when the sidebar switches from a notice to the detected view while the user tabs through DevTools: do not call `focus()` on a state change.

## 4. Accessibility

- One polite live region announces detection changes: "Aurelia 2 detected", "No Aurelia application detected", "Aurelia DevTools is disabled on this page". Today `aria-live` sits only on the Checking notice, which is removed when the result arrives, so the result is never announced. Move `aria-live="polite"` to one wrapper that stays in the DOM around all detection notices (design-constraints §6, one polite region). Announce each state once, not on every poll.
- `role="alert"` stays only on real errors (extension reloaded, per-section error), not on "not detected" or "disabled", which are not errors.
- `[ Reload page ]` is a real `<button type="button">` with visible text. No icon-only version.
- Early-events and DI partial states use text, not colour alone. "dropped" is plain `--text-muted`, not `--danger`.
- Contrast: notice body text uses `--text-muted` (passes AA in both themes). Do not use `--text-faint` for any new copy (it fails AA, design-constraints §3).
- Reduced motion: nothing in this change animates.

## 5. Design constraints for the implementer

1. **No new components, CSS tokens or CSS classes** beyond what is listed here. Reuse:
   - `.notice`, `.notice-title`, `.notice-error` for detection notices and section errors.
   - `.empty.small` for DI partial states and the early-events note.
   - `.text-btn` for `[ Reload page ]` and `[ Retry ]` (text label, not an icon). Not `.tool-btn`: that is a fixed 24px icon button and cuts off text labels.
   - `property-list` is not touched. DI rows keep the existing `service-row` / `dep-glyph` markup.
2. **Tokens:** only `--text`, `--text-muted`, `--danger`, `--bg-toolbar`, `--divider`, and `--accent` through the existing `:focus-visible` ring. No literal colours. Check light and dark themes.
3. **Copy lives in the template; state choice lives in getters** on `sidebar-app.ts` (CLAUDE.md: template logic through getters). Suggested getters: `isNotFoundNoHook` (variant B) next to `isNotFound` (variant A), `diUnavailableReason: 'none' | 'build' | 'v1' | null`, `earlyEventsNote: string | null`.
4. **Data the UI needs from the page**, added to the existing detection reply as plain JSON (no live objects):
   - `hasPreHook: boolean` (the global exists and has `__au_devtools_prehook__`),
   - `version: 1 | 2 | null`,
   - `earlyEvents: { count: number; dropped: number }`.
   The UI must not guess variant B from timing.
5. **`chrome.*` only in `sidebar-debug-host.ts`.** The reload button goes through it.
6. **The detection notice block is shared** with the future panel (`state-notice`, design-constraints §9). Write the copy once. If `state-notice` does not exist yet when this lands, keep the markup in `sidebar-app.html`; the panel change extracts it.
7. **The pre-hook has zero UI in the page:** no overlay, no console output on non-Aurelia pages, no DOM attributes. The architecture e2e "no console errors on a non-Aurelia page" covers this.

## 6. UX acceptance checks (in addition to the feature acceptance list)

- e2e: fixture loaded, DevTools never opened: the icon is the colour v2 icon (existing detection e2e).
- e2e: `?hideProp` fixture: the icon is the colour v2 icon, and the detection reply has `version === 2`.
- e2e: opt-out variants: the detection reply says disabled and the hook global is absent; the UI never shows variant B.
- Unit: the getters choose A, B or disabled from `{ hasPreHook, version, disabled }` using the precedence in 1.4.
- Unit: `earlyEventsNote` returns null for count 0, and the right text for `count 12, dropped 0` and `count 200, dropped 37`.
- Manual: both themes, 200px width, a screen reader announces detection once.
