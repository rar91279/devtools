## Context
Counted at HEAD: 7 places say "DevTools hook not available", 11 say "Couldn't", 12 have a form of "detached". The hook has "This component is no longer on the page." in the leak check already; with the merged constant of item 0 the change costs few bytes or none.

## Verify first
- `DevTools hook not available` is also a value that code compares. Find the comparisons and use the constant there.
- Whether a text goes to an agent. The agent tools have their own "No component with id …"; that stays.
- The published panel reads errors of the hook as text only.

## Decisions
- The sentence for a component that is gone names no component; the name stands beside it already. The live region says the same.
- The two positions of empty texts become one, the upper left.
- Search rows say what the list holds.
- One commit per sentence, so a red test names its cause.
- What agents do not get is listed in the Results.

## Risks
- Text in e2e specs: search all of `e2e/` for the old words, also in helpers and in the screenshot run.

## Results
**Verify first**
- No code compares "DevTools hook not available". Compared are codes only: `gone`, `detached` and "DevTools not available". They stay codes; `errorSentence` in `src/shared/sentences.ts` turns them into words where they are shown.
- The agent tools keep "No component with id …". Errors the hook itself returns reach agents with the new sentence.
- A published panel shows the errors of the hook as text, so the new sentence works there too.

**Bytes** (before → after): hook.js 258,939 → 258,768; hook-plugins.js 19,917 → 19,918; hook-agents.js 29,941; prehook.js 3,714.

**Different from the plan**
- The deltas are written again from the main specs, because earlier items of the round had changed some requirements. Five specs more are touched: `component-inspector`, `component-source-navigation`, `elements-sidebar`, `profiler-tab-ui` and `services-tab`.
- The Timeline says `No events in the selected layers match "x".`, so the sentence ends like the others.
- "Pause when it changes removed from X." replaces "Break removed from X.", as its counterpart.
- Find component, Run a command and Filter state got a clear button, because the new requirement asks for one with every no-match line.
- The leak check keeps "Component not found": it looks for a class name, not for a component that has gone.
- "This element is no longer on the page." (Timeline, i18n, Validation) stays: it is about an element.
- The Overview keeps its empty texts in the centred column. The reactivity graph keeps its 100 % button between Zoom out and Zoom in.
- Most tests were written beside the code, not seen red first.

**Not for agents**: the clear buttons, the announcements of Copy and the position of empty texts are of the panel only.
