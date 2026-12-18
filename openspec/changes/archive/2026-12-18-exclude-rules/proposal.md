## Why

A busy app fills the Timeline and the Messaging log with rows nobody looks at (a `mousemove`-driven `input` handler, a polling channel, a ticking clock component). Today they can only be hidden in the view: the text filter and the layer chips. The rows still fill the ring buffer (500 by default), so the rows that matter are dropped first. Backlog "Post-RC1", parity research 2026-12-17 gap 6 (Effect UI "stop-recording rules"): persistent exclude rules enforced in the hook before the buffer, with a button that adds a rule. Picked over the other parity rows because it is S-M, has no user decision open and makes every long recording more useful.

Feature id: parity gap 6, `exclude-rules` (extends `app-timeline-tab` and the Messaging tab). Dependencies: none; uses the `PREF_HOOK_CALLS` replay in the devtools page.

## What Changes

- Three rule kinds, saved in one preference and applied by the hook before a row or message enters its buffer:
  - a Timeline event: layer plus exact title (for example Events `input`, Event bus `tick`);
  - a Timeline component: rows whose component name matches, on any layer;
  - a Messaging name: messages whose channel or type name matches.
- Timeline Event detail gets "Exclude this event" and, when the row names a component, "Exclude <name>"; the Messaging message detail gets "Exclude this message". Each adds a rule and announces it.
- A chip row under each toolbar lists the active rules ("Not recorded: input ×"); × removes the rule. Shown only while rules exist.
- The devtools page sends the rules to the hook after every install and on change, so they hold with no surface open and after a reload.
- Rows already recorded stay; a loaded Timeline file is not filtered.

Aurelia 1: the Timeline rows of both versions go through the same `push`, and the message log taps both event aggregators; both fixtures are covered by the e2e.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `timeline-recording`: excluded rows never enter the buffer and never become a cause.
- `timeline-tab-ui`: exclude buttons in Event detail and the rule chips.
- `messaging-tab`: exclude button in the message detail, rule chips, excluded messages never enter the log.

## Impact

- Hook: `src/hook/timeline.ts` (`push`), `src/hook/message-log.ts` (`record`), new `src/hook/exclude-rules.ts` (the matcher), `src/hook/install.ts` (`setExcludeRules`).
- `src/devtools/devtools.ts` (`PREF_HOOK_CALLS` row), `src/sidebar/preferences.ts` (`PREF_EXCLUDE_RULES`, reader), `src/shared/types.ts` (`ExcludeRule`).
- `src/panel/tabs/timeline-tab.ts|html|css`, `src/panel/tabs/messaging-tab.ts|html|css`.
- Docs: guide Timeline and Messaging sections, Antora pages, specs.
- No new dependency, permission or manifest entry; no pre-hook byte.
