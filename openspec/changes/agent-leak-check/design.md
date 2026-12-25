## Context
- The steps are hook calls: `startLeakCheck`, `nextLeakCheck`, `finishLeakCheck`, `cancelLeakCheck`.
- `next` and `finish` need `getEventListeners` and `queryObjects`, which only an eval from DevTools has. So the page cannot do them alone.
- Objects that DevTools or a debugger client still holds count as leaked.

## Verify first
- From `agent-real-client`: does a snapshot of the client keep removed elements alive? If so, the text of `finish` says to take no snapshot between `next` and `finish`, or the reason is named, whichever the test proves.
- The full garbage collection works from the devtools page when no panel is open.

## Decisions
- Two more signals without a payload, `agents-leak-next` and `agents-leak-finish`. The devtools page runs the same fixed expressions as the Memory tab, from one shared place; the answer stays in the page.
- Each answer says the next step: "Go to the view and back, then call next." The texts are the step texts of the Memory tab, reworded for both so that they name no button.
- `finish` gives `leaked` (name, count, `reasons` in words with the class and hook), `growth` and `kept`, or that nothing leaked. Without a visible reason it gives the text of the Memory tab about a heap snapshot; the pinned client has tools for that.
- A check the user started is left alone; `cancel` ends only the agent's own.

## Noise review
Nothing visible. While an agent checks, the Memory tab shows the check that runs, if it does so today; otherwise its Start answers with the hook's error.
