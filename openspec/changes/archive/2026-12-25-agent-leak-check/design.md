## Context
- The steps are hook calls: `startLeakCheck`, `nextLeakCheck`, `finishLeakCheck`, `cancelLeakCheck`.
- `next` and `finish` need `getEventListeners` and `queryObjects`, which only an eval from DevTools has. So the page cannot do them alone.
- Objects that DevTools or a debugger client still holds count as leaked.

## Verify first
- Proved in `agent-real-client`: `take_snapshot` and `click` keep nothing alive. An element given to `aurelia_component_for_element` by uid stays until the page reloads, and the `host` in an answer of `aurelia_component_state` stays until another answer has an element. Either would make its component look leaked. So the answers of `start` and `next` say: "Until finish, do not call aurelia_component_state or aurelia_component_for_element on the view you check." A test with the real client shows the false leak and that following the text avoids it.
- The full garbage collection works from the devtools page when no panel is open: only the e2e test on both fixtures can show this; it was written and not run by the developer.

## Decisions
- Two more signals without a payload, `agents-leak-next` and `agents-leak-finish`. The devtools page runs the same fixed expressions as the Memory tab, from one shared place; the answer stays in the page.
- Each answer says the next step: "Go to the view and back, then call next." The texts are the step texts of the Memory tab, reworded for both so that they name no button.
- The hook tells the waiting tool when the devtools page has run its step. After 30 s without it the tool returns the error for an extension that does not answer.
- `finish` gives `leaked` (name, count, `reasons` in words with the class and hook), `growth` and `kept`, or that nothing leaked. Without a visible reason it gives the text of the Memory tab about a heap snapshot; the pinned client has tools for that. The agent's copy says "its class name" and the entry holds `className`, so no name of the page stands inside our advice.
- A check the user started is left alone; `cancel` ends only the agent's own. The other way round, Start and Cancel of the panel leave an agent's check alone.
- `start` is refused while the user records creations, as the Memory tab does. Not covered: the user starts that recording while an agent checks.
- The leak in `aurelia_issues` has its reason in the same words and `next` runs the check again.

## Noise review
Nothing new is visible. While an agent checks, Start of the Memory tab answers with the hook's error. The step texts are shorter: the button under them says what to press.
