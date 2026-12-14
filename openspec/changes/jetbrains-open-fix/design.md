## Context

`openEditorUrl` (`src/shared/editor-link.ts`) asks `/api/about` and the file URL in parallel; about 2xx + file 403/404 gives `{ kind: 'missing' }`, which `notOpened` (`src/sidebar/editor-open.ts`) turns into "<IDE> could not find <path>. Check that the project root in Settings is the folder <IDE> has open." Non-http links go to `openExternal`, which since round 44 updates the inspected tab with the link (`chrome.tabs.update`, as the DevTools link handler does).

Architecture contracts (`docs/team/architecture.md` section 4): no eval or message contract changes. `src/shared/types.ts`: `EditorOpenOutcome` kind `missing` becomes `no-file-service` (same fields). No new permission.

## Research (offline, no IDE called)

- Installed WebStorm 2026.3.0.1, build 263.7307.348 (`%LOCALAPPDATA%/Programs/WebStorm/product-info.json`). `lib/intellij.platform.builtInServer.impl.jar` lists `org/jetbrains/ide/AboutHttpService`, `InstallPluginService`, `OpenSettingsJbProtocolService`, `ToolboxRestService`, `UploadLogsService`, `StartUpMeasurementService`, but no `OpenFileHttpService`; `unzip -l` over every jar under `lib/` and `plugins/` finds no `OpenFileHttpService`. A JetBrains support answer (community thread "Open file with Build-in Server always shows 404 File not found") says `/api/file` moved into the "IDE Remote Control" plugin, and a user there reports that installing it fixed the 404. The user's plugins folder has no such plugin. So on 2026.3 without the plugin every `/api/file` request is unknown to the built-in server (HTML 404), whatever the path, method or trust setting; the user's measurements match.
- The navigate handler ships in `lib/intellij.platform.lang.impl.jar`: `com/intellij/navigation/JBProtocolNavigateCommand` (command `navigate`), `NavigatorWithinProject` and `NavigatorWithinProjectKt` with the constants `NAVIGATE_COMMAND = "navigate"`, `REFERENCE_TARGET = "reference"`, `PROJECT_NAME_KEY = "project"`, `ORIGIN_URL_KEY = "origin"`, `SELECTION = "selection"`, and the path pattern `(?<path>[^:]+)(:(?<line>\d+))?(:(?<column>\d+))?`. The path cannot contain `:`, so an absolute Windows path cannot be used: the link takes a path relative to the project's content roots. The project is found among the open projects by name (`project=`) or git origin (`origin=`); a closed recent project is opened first. Error keys `jb.protocol.navigate.missing.parameters` and `jb.protocol.navigate.no.project` show inside the IDE.
- The user's registry: `HKCU\Software\Classes\jetbrains\shell\open\command` = the JetBrains daemon `jetbrainsd.exe handleUri "%1"` (from `plugins/platform-daemon-plugin`), which routes the link to a running IDE.

Open points for task 1.1 (offline only: `javap -c` on the installed jars, JetBrains docs): whether `line`/`column` are 0-based (`LogicalPosition`) or 1-based, and which `<tool>` host the daemon expects (`idea`, a product tag such as `web-storm`, or any). Never launch a `jetbrains://` link or call `/api/file` on the user's machine to find out.

## Decisions

### D1 Outcome `no-file-service`

`openEditorUrl` keeps its order (about and file in parallel, 3 s budget). About 2xx and file 403/404 now returns `{ kind: 'no-file-service', product }`; a file 2xx is still `opened`; about refused keeps `refused` (the "Allow unsigned requests" text, Waiting 1); no answer keeps `no-answer`. The extension cannot tell "service missing" from "plugin installed but file not in the project" by the status alone, and both are handled by D2: the IDE itself reports a file it cannot find after the navigate link.

### D2 The `jetbrains://` fallback

`openEditorAt` (it has the `ProjectFile`, line, column and prefs) handles `no-file-service`: when the file has a `relative` path inside the project root, it builds `jetbrains://<tool>/navigate/reference?project=<encoded root folder name>&path=<encoded relative path>:<line>:<column>` with a pure `jetbrainsNavigateUrl()` in `editor-link.ts` and hands it to `openExternal` (the inspected-tab opener; no `window.open`, no new tab). The project name is the last segment of the project root (the folder name, which is the IDE project's default name). Line and column follow 1.1.

Messages (the path is copied in every case, as today):
- link handed over: "<IDE> has no open-file service for the browser, so the file went to <IDE> through a jetbrains:// link. If it does not open, install the "IDE Remote Control" plugin in <IDE> (Settings > Plugins) and try again. The path is copied."
- file outside the project root: "<IDE> has no open-file service for the browser, and <path> is outside the project root, so the jetbrains:// link cannot open it. Install the "IDE Remote Control" plugin in <IDE> (Settings > Plugins) and try again. The path is copied."
- `openExternal` fails: "<IDE> has no open-file service for the browser and the jetbrains:// link could not be opened. Install the "IDE Remote Control" plugin in <IDE> (Settings > Plugins) and try again. The path is copied."

`<IDE>` is the `/api/about` product name, else "Your JetBrains IDE". No text says "could not find".

### D3 Settings hint

`JETBRAINS_HINT` becomes: 'Turn on "Allow unsigned requests" in the IDE\'s Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342.'

### D4 No caching

Each open asks `/api/file` again (the user may install the plugin while DevTools is open); the cost is one local request.

## Risks / Trade-offs

- The IDE project name can differ from the folder name (a renamed project, `.idea/.name`); then the IDE reports "no project" inside the IDE. The message tells the user what was tried; a manual checklist item covers it.
- Chrome asks "Open JetBrains?" the first time; the message does not claim the file opened.
- Two IDEs running (WebStorm 63342, IDEA 63344): the daemon picks the IDE that has the project open; documented in the guide.

## Results

- 1.1 line base, read with `javap -c -p` (Zulu 17) on `lib/intellij.platform.lang.impl.jar` of WebStorm 263.7307.348, offline: `NavigatorWithinProject` parses the path groups with `Integer.parseInt` (0 when missing) into `LocationInFile(II)`; `MonolithProtocolNavigationProcessorKt.locationToOffset` does `new LogicalPosition(getLine(), getColumn())` and `Editor.logicalPositionToOffset`, so line and column are 0-based. The link uses `line - 1` and `column - 1` (never below 0). Also seen: `OSAgnosticPathUtil.expandUserHome` on the path, so `~/…` would work, but drive letters never do.
- 1.1 tool host: `com/intellij/ide/actions/CopyTBXReferenceAction` (same jar) builds `jetbrains://<tag>/navigate/reference` with `IDE_TAGS` keyed by platform prefix: idea/Idea `idea`, AppCode `appcode`, CLion `clion`, Python/PyCharmCore/PyCharmEdu `pycharm`, PhpStorm `php-storm`, Ruby `rubymine`, WebStorm `web-storm`, Rider `rd`, GoLand `goland`, DataGrip `dbe`. `jetbrainsNavigateUrl` maps the `/api/about` product name's first word to that tag; others (IntelliJ IDEA, RustRover, no name) use `idea`. The native daemon (`jetbrainsd`) routing was not read; Toolbox links use these tags.
- D2 change: a file outside the project root never reaches `openEditorUrl` (`openEditorAt` answers "The file … is outside the project folder …" first), so the outside-root text was dropped and the delta scenario now names the existing message.
- `ok` is true when the link was handed over (the message is announced, no "Could not open" prefix), false when `openExternal` failed.
- Unit: `tests/editor-link.spec.ts`, `tests/editor-open.spec.ts`, `tests/editor-open-located.spec.ts`, `tests/settings-page.spec.ts`, `tests/editor-opener.spec.ts`: 139 pass.
- E2E: `open-in-editor-devtools.spec.ts -g JetBrains --repeat-each=3` (Aurelia 1 `counter`, Aurelia 2 `user-card`, refusal, IDE list): 12/12. Settings screenshots regenerated (hint text).
