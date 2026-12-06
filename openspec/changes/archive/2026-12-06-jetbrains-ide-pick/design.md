# Design

## Context

`openEditorUrl` (round 12) runs `/api/about` on the template's origin alongside the file request for the product name, and after a failure probes 63342-63352 (`otherIdes`). Both requests use `referrerPolicy: 'no-referrer'`, `credentials: 'omit'`, `cache: 'no-store'`. The JetBrains preset template has the fixed port 63342; another port needs Custom URL.

## Decisions

**D1 Missing file.** File request 403/404 and `/api/about` 2xx (same options, so the IDE accepted an unsigned request) → `{ kind: 'missing', product }`. File 403/404 and `/api/about` not 2xx → `refused` as today. The path is copied in both.

**D2 Port.** `EditorPrefs.port?: number`, accepted only for 63342-63352, default 63342; stored in `au-devtools.editor`. `templateFor(prefs)` replaces `63342` in the JetBrains template with it. Custom URL ignores it.

**D3 Scan in Settings.** When the Editor group shows the JetBrains preset, Settings runs one scan of 63342-63352 with the existing probe (3 s total, in parallel) and fills the "IDE" select in port order. While scanning the select has one option "Searching for JetBrains IDEs…" and is disabled. A stored port that does not answer stays selected as "Port 63343 (not answering)". Nothing found and nothing stored: one option "Port 63342 (no IDE found)". "Search again" runs the scan once more. A scan runs again only on "Search again" or the next time Settings opens.

**D4 Link handler.** Opens only on `opened` (unchanged); `missing` falls back to Sources like `refused`.

## Copy

- Missing file: "WebStorm could not find C:/dev/app/src/user-card.ts. Check that the project root in Settings is the folder WebStorm has open. The path is copied." (`productName`, else "Your JetBrains IDE could not find …").
- Refused: "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied." A refusal now means `/api/about` was refused too, so there is no product name; the round 12 "WebStorm did not open…" form can no longer occur.
- No answer: "No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied." plus " WebStorm answers on port 63343." per other IDE (at most 3).
- Settings select label "IDE"; options "WebStorm (port 63342)", "RustRover (port 63343)", "Port 63343 (not answering)", "Port 63342 (no IDE found)", "Searching for JetBrains IDEs…"; button "Search again" (title "Look for running JetBrains IDEs on ports 63342 to 63352").
- Settings hint (unchanged): "Turn on "Allow unsigned requests" in the IDE's Settings (search for it). Each running JetBrains IDE uses its own port from 63342."

## Testing

The scan range is a parameter of the probe so the e2e can point it at two stub servers on free ports; the product range stays 63342-63352.

## Risks

A 404 for another reason while `/api/about` is 200 now reads as a missing file; the message still names the path and the root, the next thing to check.
