# Tasks

TDD: the failing test first in each group. Starts after `surface-navigation-fixes` group 4 (header actions per surface). Re-grep every line reference and the design's table before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Never start a real editor in a test. Pre-hook at most 3840 bytes; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. The shared button

- [ ] 1.1 Failing static test `tests/nav-action-usage.spec.ts` (design D3); it fails today on Messaging, Timeline and the others in the design table.
- [ ] 1.2 Failing unit tests for `nav-action` (`createFixture`): icon and label per kind, aria-label with and without subject, `compact` hides the label, `disabled` sets `aria-disabled` and keeps focus, `action` runs on click and not when disabled.
- [ ] 1.3 D1 `nav-action.ts|html`, registered in `src/sidebar/main.ts`, `src/panel/main.ts`, `src/sources/main.ts`; D2 style moved from `inspector-header.css` into the shared styles; 1.2 passes.

## 2. Inspector (all three surfaces)

- [ ] 2.1 Header, error entries, Template row: `nav-action` labelled; hooks, hook classes, computed, watch callbacks, template bindings, slot reveal: `nav-action` compact. Existing inspector unit tests pass (selectors by aria-label).
- [ ] 2.2 `stack-trace.html` editor button: `nav-action` compact; frame name link unchanged.

## 3. Panel tabs

- [ ] 3.1 Messaging, Timeline: `nav-action` labelled; their tests and e2e helpers (for example `MESSAGING_EDITOR` in `open-in-editor-devtools`) find the buttons by aria-label.
- [ ] 3.2 Router, Services, Resources: the same.
- [ ] 3.3 Profiler (script, code target, long-frame scripts) and Leak check: the same.
- [ ] 3.4 Remove the per-tab CSS that only styled these buttons; 1.1 passes; `bun run lint`.

## 4. Check and docs

- [ ] 4.1 E2E "Panel tabs in real DevTools" (one spec, both fixtures, Aurelia 1 first), plus the existing e2e of Messaging, Timeline, Services, Router, Profiler, Store origins and open-in-editor touched by the selector change, 1 run each.
- [ ] 4.2 Regenerate the docs screenshots that show these buttons (`e2e/docs/screenshots.spec.ts`); commit real changes, revert noise; update the guide and Antora text that names "Open in Sources" / "Open in editor" buttons where the visible label is now "Sources" / "Editor".
- [ ] 4.3 Re-grep `openspec/specs` (today: component-inspector, component-source-navigation, leak-check, messaging-tab, panel-router-tab, profiler-tab-ui, resources-tab, services-tab, timeline-tab-ui, ui-states) for requirements that name these buttons by a visible text or class the change replaces; add MODIFIED deltas for them to this change (copy every scenario), keeping the action names "Open in Sources" / "Open in editor" / "Reveal in Elements" as accessible names. Fill design Results; sync the delta specs into `openspec/specs`; `openspec validate action-button-consistency --strict`.
- [ ] 4.4 Add bug 9 to the round 44 manual checklist for the user (Messaging, Timeline, Store, Router, Services, Profiler, Resources, Leak check, both panes: same Elements/Sources/Editor buttons as Components).
