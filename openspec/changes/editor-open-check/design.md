# Design

## Context

`editorUrl()` builds `http://localhost:63342/api/file/C:/dev/app/src/user-card.ts:12:3` for the JetBrains preset. `openEditorUrl()` fetches http(s) URLs with `mode: 'no-cors'` and returns `true` on any answer; `openEditorAt()` then says "Opened <file>:<line> in JetBrains IDEs". Findings (§18.2): the IDE answers 404 with a `chrome-extension://` `Origin` or `Referer` while "Allow unsigned requests" is off; from an extension page with `host_permissions` the response status is readable.

## Decisions

**D1 Request.** `fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(3000) })`. No `mode` option (default `cors`; host permissions make it readable). Outcome: 2xx `opened`; 403/404 `refused`; any other status `refused` with the status; rejection or timeout `no-answer`.

**D2 IDE name.** For any http template whose path starts with `/api/file` (the JetBrains preset, or a custom URL with another port), before opening, `GET http://localhost:<port>/api/about` (same options) and read `productName`; on failure the name is "your JetBrains IDE". Cached per port for the DevTools session.

**D3 Other IDEs.** After `no-answer` or `refused` with the JetBrains preset, read `/api/about` on 63342-63352 except the used port (in parallel, 3 s total) and name the ones that answer.

**D4 Non-http schemes.** VS Code, Zed and custom non-http templates keep `window.open`; a falsy return is `no-answer` without the port sentence.

**D5 Fallback.** On `refused` and `no-answer` the host copies `<absolute>:<line>:<column>` as today and the message ends with "The path is copied." (or without it when copying failed).

## Copy

- Opened: "Opened src/components/user-card.ts:12 in WebStorm" (`productName`), else "… in your JetBrains IDE"; other presets unchanged ("… in VS Code", "… in Zed", "… in your editor").
- Refused (JetBrains): "WebStorm did not open the file. In WebStorm open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied."
- Refused (other http): "Your editor answered <status> and did not open the file. The path is copied."
- No answer (JetBrains): "No JetBrains IDE answers on port 63342. Start the IDE, or change the port in the URL in Settings. The path is copied." plus, when found, " WebStorm answers on port 63343." (one sentence per IDE, at most 3).
- No answer (other): "Your editor did not answer. The path is copied."
- Settings hint under the JetBrains preset: "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). Each running JetBrains IDE uses its own port from 63342."

## Types

`EditorOpenOutcome` (`architecture.md` §18.4). `openEditorUrl` returns it instead of `boolean`.

## Risks

Some IDE versions show their own "allow?" dialog instead of 404; the 3 s timeout then reports "no answer" while the dialog is open. Accepted: the message still names the setting via the port sentence when the IDE answers `/api/about`.
