## Context
- All actions exist as hook calls: `forceBranch`, `restoreBranch`, `publishMessage`, `storeDispatch`, `validationRun`; the locale goes through the i18n service.
- Stored settings reach the hook by `PREF_HOOK_CALLS` in `devtools.ts`, at install and on every change.
- The Settings specification forbids new settings ("No setting SHALL be added or removed"); this one is the user's decision.
- `aurelia_set_property` works without a switch today, and the scope lists it nowhere among the actions.

## Verify first
- The setting reaches a page that is already open, and with no surface shown.
- What `leaveFrame` and closing DevTools do to it: off, and forced branches restored as today.

## Decisions
- The switch is one stored preference, off by default, applied like the others. Off: every action but `restore` returns "Changing the app is off. The user can turn on “Let AI agents change the app” in the Aurelia DevTools settings." and nothing runs.
- The tool is always listed, so the agent learns why it cannot.
- `aurelia_set_property` keeps working without the switch (default of ASK USER 1).
- `force` takes an id and a choice in words ("Show", "Hide", a case); a wrong choice names the possible ones. `restore` takes an id.
- `publish`: app index, channel, JSON. `dispatch`: store, JSON, on Aurelia 1 the action name. The records say they came from an agent: "Dispatched from an AI agent", in the place where "the Store tab" stands today.
- `validate` and `locale` need the plugin, else the error of item 7. `locale` accepts only a locale the app has loaded or supports.
- No action guesses: an unknown name is an error, and every answer says what can be read next.
- Hint under the setting: "Force a branch, publish, dispatch, validate, switch the locale. Prevents accidents; an agent that controls Chrome can run any script anyway."

## Noise review
One setting in Settings, nothing in the panel. "From an AI agent" appears only on such a record.
