## Context

Read on HEAD `47100ab0`.

- `src/hook/agent-tools.ts` group and tool `description` strings; `AREAS` is used in the `aurelia_read` description and its error.
- `agent-tools.adoc` (55 lines): Tools, Where they work ("They stay until the page reloads."); no setup or troubleshooting.
- `docs/user-guide.md` "Agent tools (experimental)" section.
- Parity research: Svelte bundles skills with a perf audit recipe (start, act, stop, compare); Vue's agent has one launch command; React's chrome-devtools-mcp documents its tools by task.

## Verify first

1. Reloads: after a reload with DevTools open, does the devtools page install the hook again (and with it the agent tools)? Read `src/devtools` and the hook injection; if yes, the docs say "while DevTools is open on the tab, also after a reload"; if not, keep the current sentence and drop 3.72.
2. chrome-devtools-mcp: the attach options of the version the docs name (1.17.0): `--browserUrl` (a Chrome started with `--remote-debugging-port`) or `--autoConnect`; use only options that version documents. The extension must be loaded in that Chrome profile.
3. The final tool list after items 1-3 (eight or nine tools); measure `build/hook.js` before and after the strings.

## Decisions

**D1 Description pattern.** "<What>. Use <when>. <Next or first>." in at most 200 characters per tool, plain words, no examples longer than one id. Examples:
- group: "Read and debug the Aurelia app on this page. Start with aurelia_issues. Ids come from aurelia_component_tree or aurelia_component_for_element. Hide values keys show [hidden]."
- `aurelia_read`: "One area of the app. id: component id for activations, dependencies, definition, errors; path for route; store name; container id for services."
- `aurelia_profiler`: "Measure where time goes: start, do the action, stop. Stop answers activities with their slowest span. Ends only its own recording."

**D2 Small playbook.** In `agent-tools.adoc` only, about one screen: three recipes as numbered steps. The guide links to it and keeps one paragraph.

**D3 Setup and troubleshooting.** A numbered "Set up" (4 steps) and a "Tools do not show" list (3 causes) in `agent-tools.adoc`; the guide gets the same, shorter.

## Not done

- A SKILL.md, prompt file or skill package (user: keep the playbook small, nothing published).
- Tools before DevTools opens (A1 no, G10 not built).
