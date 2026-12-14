# Tasks

TDD: the failing test first in each group. Re-grep every line reference and the design's inventory before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181/5173. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. Guard and look

- [ ] 1.1 Failing static test (design D4) in `tests/nav-action-usage.spec.ts`: lists every button without a known `data-icon` or exception class, and every `.text-btn` border or background outside `src/sidebar/styles/base.css`; it fails today with the 119 action buttons of the inventory.
- [ ] 1.2 Failing unit tests: Messaging "Clear" vs "Sources" (scenario "Same look as the nav actions", computed style through the loaded `sidebar-app.css` or the rule text), Timeline record toggle icon, contrast of `--text-muted` on `--bg` in both themes for the action button.
- [ ] 1.3 D1 and D2 in `src/sidebar/styles/base.css`: the `.text-btn` rule, the pressed and disabled states, the `[data-icon]` masks for the 41 names plus `up` and `down`.

## 2. Templates (Aurelia 1 and 2 share them)

- [ ] 2.1 Sidebar components and shells: `inspector-view`, `plugin-content`, `property-list`, `refresh-button`, `settings-page`, `state-notice`, `sidebar-app.html`, `panel-app.html` get their `data-icon`; Evaluate `run-btn` becomes `text-btn` with `run`.
- [ ] 2.2 Components, Leak check, Memory, Resources, Services tabs; the text `tool-btn`s (Clear counts, Expand all, Collapse all) become `text-btn`.
- [ ] 2.3 Messaging, Store, Router, Timeline, Profiler and the waterfall: icons, bound toggle icons (record/stop, pause/resume), glyphs out of the labels; the E5 search ↑/↓ use the `up`/`down` masks.
- [ ] 2.4 Remove the per-tab `.text-btn` border, background and size rules (`profiler-tab.css`, `timeline-tab.css`, `router-tab.css`, `sections.css`, `reactivity.css`, base.css `.nav-choices`); keep layout-only rules (margins, order). 1.1 and 1.2 pass; `bun run lint`.
- [ ] 2.5 Move unit and e2e locators that include "⊘ ", "↻ " or "⌖ " to the plain label (design D5).

## 3. Check and docs

- [ ] 3.1 E2E "Toolbars in real DevTools" (one spec, Aurelia 1 fixture first, then v2), plus the existing e2e of the touched toolbars, 1 run each.
- [ ] 3.2 Regenerate the docs screenshots (`e2e/docs/playwright.config.ts`), check each by eye in both themes, commit real changes and revert noise; update `docs/team/design-constraints.md` (the one action button look and its exceptions), the guide and Antora text that shows "⊘ Clear" or "↻ Reload…".
- [ ] 3.3 Fill design Results; sync the delta spec into `openspec/specs/ui-theme/spec.md`; `openspec validate button-style-everywhere --strict`.
- [ ] 3.4 Add to the round 45 manual checklist for the user: in branded Chrome, both themes, every tab's toolbar and the Elements and Sources panes show borderless buttons with an icon and a label; hover and pressed states are visible; Clear, Record, Pause, Export and Import still work.
