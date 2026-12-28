# Aurelia DevTools user guide

> [!IMPORTANT]
> This project is an unofficial fork of the original [Aurelia DevTools](https://github.com/aurelia/devtools) made by the Aurelia team. The fork is not made by the Aurelia team and is not part of the Aurelia project. Apart from starting as a fork, it has no relationship with the Aurelia team or its products, and they do not endorse or support it.
> The Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them. The Aurelia logo only shows which framework the extension was made for.

Aurelia DevTools is a Chrome DevTools extension for inspecting Aurelia 2 and
Aurelia 1 applications. It adds three things to DevTools:

- the **Aurelia panel**, a top-level DevTools tab with the Overview, Components,
  Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store tabs,
  plus i18n and Validation when the page registers those plugins, Plugins when a
  plugin has a panel, and
  Problems once something is wrong
- the **Aurelia pane** in the Elements panel, a quick inspector for the element
  selected in Elements (`$0`)
- the **Aurelia pane** in the Sources panel, which shows the last selected
  component at each pause

This file gets you started. The full guide, with screenshots and search, is the
[documentation site](https://rar91279.github.io/devtools/).
Aurelia 1 pages work too; see [Aurelia 1 support](https://rar91279.github.io/devtools/aurelia-devtools/2.0/aurelia-1.html) for the
few things that differ.

## 5-minute introduction

Six steps, one action each, on any page that runs Aurelia 2 or Aurelia 1.

### 1. Install

Build the extension and load it unpacked; [Install and open](#install-and-open)
has the commands.

### 2. Open the Aurelia panel

Open DevTools (F12) on your app and click the **Aurelia** tab (it may be behind
`>>`). The Overview tab shows the app, its route and whether anything is wrong.

### 3. Pick a component

Press Alt+P (or the arrow button in the panel header), then click a component in
the page. The panel opens Components with that component selected in the tree
and its bindables and properties in the inspector. **Find component** above the
tree finds one by name.

### 4. Edit a value

Click a value in the inspector (its tooltip says "Click to edit"), type a new
one and press Enter. The page updates at once; Esc cancels.

### 5. See why it updated

Press Alt+U to turn on **Track updates**, open the inspector's **Updates**
section and click something in the page that changes the component. The first
line says what caused the updates below it, such as
`12:08:01.926 click → increment()`. Each line below is one binding write, such
as `value in text: 3 → 4`: the expression, what it was written to, the old and
the new value.

### 6. Record the Timeline

Open the Timeline tab, press **Record** and click in the page. Each event,
message and navigation becomes a row; select a row that an event caused and its
detail ends with "Caused by click → counter.increment()". While the Timeline records, the
cause in the Updates section from step 5 is a link to its row. Press
**Stop** when you are done.

### Next

- [Components](https://rar91279.github.io/devtools/aurelia-devtools/2.0/components.html): the tree, search and everything the inspector
  shows
- [Timeline](https://rar91279.github.io/devtools/aurelia-devtools/2.0/timeline.html): filters, types and saving a recording
- [Profiler](https://rar91279.github.io/devtools/aurelia-devtools/2.0/profiler.html): how long components take to activate and update

Aurelia 1 works the same way; [Aurelia 1 support](https://rar91279.github.io/devtools/aurelia-devtools/2.0/aurelia-1.html) lists the
few differences.

## Install and open

The extension is not on the Chrome Web Store yet. Build it and load it
unpacked. You need Chrome 151 or newer, [Bun](https://bun.sh) 1.4 or newer and
Node.js 22.12 or newer.

```bash
git clone https://github.com/rar91279/devtools.git
cd devtools
bun install
bun run build
```

Then load the build:

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `dist` folder.

Microsoft Edge: load the same `dist` folder in `edge://extensions` with
Developer mode on; checked with Edge 158.

The extension is listed as "AureliaDevTools". Pin it to the toolbar if you
want to see detection at a glance: its icon lights up on pages that run
Aurelia, and its popup says "Aurelia 2 detected on this page." (or the
Aurelia 1 equivalent) and "Open DevTools (F12, or Cmd+Option+I on macOS) and
select the Aurelia panel. The Elements panel also has an Aurelia pane." On a
page without Aurelia it says "Aurelia not detected" with the two checks:
"Opened the page before installing the extension? Reload the page." and
"Production build? Some builds remove what DevTools needs to find the app."

After you rebuild, reload the extension in `chrome://extensions`, then close
and reopen DevTools.

To open the extension, press F12 on a page that runs Aurelia and choose the
**Aurelia** tab, or the **Aurelia** pane next to Styles in Elements or next to
Scope in Sources. What the extension does on other pages, how an app can opt
out and what the notices mean is on
[Install and open](https://rar91279.github.io/devtools/aurelia-devtools/2.0/index.html).

## The full guide

- [5-minute introduction](https://rar91279.github.io/devtools/aurelia-devtools/2.0/quick-start.html): the six steps above, with screenshots
- [Install and open](https://rar91279.github.io/devtools/aurelia-devtools/2.0/index.html): installing, opting out, apps in iframes, detection notices
- [Panel basics](https://rar91279.github.io/devtools/aurelia-devtools/2.0/panel-basics.html): header, tabs, status bar, keys and the command palette
- [Overview](https://rar91279.github.io/devtools/aurelia-devtools/2.0/overview.html): each app with its route, stores and errors
- [Components](https://rar91279.github.io/devtools/aurelia-devtools/2.0/components.html): the tree and everything the inspector shows and edits
- [Services](https://rar91279.github.io/devtools/aurelia-devtools/2.0/services.html): dependency injection containers and registrations
- [Resources](https://rar91279.github.io/devtools/aurelia-devtools/2.0/resources.html): elements, attributes, value converters and binding behaviors
- [Timeline](https://rar91279.github.io/devtools/aurelia-devtools/2.0/timeline.html): events, messages, navigations, errors and warnings
- [Messaging](https://rar91279.github.io/devtools/aurelia-devtools/2.0/messaging.html): messages, subscribers and signals
- [Profiler](https://rar91279.github.io/devtools/aurelia-devtools/2.0/profiler.html): where the time went after a click or a navigation
- [Memory](https://rar91279.github.io/devtools/aurelia-devtools/2.0/memory.html): counts, the leak check and where objects are created
- [Router](https://rar91279.github.io/devtools/aurelia-devtools/2.0/router.html): routes, Navigate and History
- [Store](https://rar91279.github.io/devtools/aurelia-devtools/2.0/store.html): the action log and time travel
- [i18n](https://rar91279.github.io/devtools/aurelia-devtools/2.0/i18n.html): keys per locale and missing keys
- [Validation](https://rar91279.github.io/devtools/aurelia-devtools/2.0/validation.html): controllers, fields, rules and errors
- [Plugins](https://rar91279.github.io/devtools/aurelia-devtools/2.0/plugins.html): plugin panels and the Plugin API
- [Problems](https://rar91279.github.io/devtools/aurelia-devtools/2.0/problems.html): errors, warnings and elements that are not registered
- [Elements pane](https://rar91279.github.io/devtools/aurelia-devtools/2.0/elements-pane.html): the inspector next to the Elements tree
- [Sources pane](https://rar91279.github.io/devtools/aurelia-devtools/2.0/sources-pane.html): the component at a debugger pause
- [Console references](https://rar91279.github.io/devtools/aurelia-devtools/2.0/console.html): `$au0` to `$au4`, Log to console and `inspectAurelia`
- [Highlight, picker and reveal](https://rar91279.github.io/devtools/aurelia-devtools/2.0/picker.html): finding a component on the page and back
- [Settings](https://rar91279.github.io/devtools/aurelia-devtools/2.0/settings.html): every setting, Hide values and Track updates
- [Open in editor](https://rar91279.github.io/devtools/aurelia-devtools/2.0/open-in-editor.html): JetBrains IDEs, VS Code, Cursor, Windsurf, Zed, the Vite dev server and links from DevTools
- [Agent tools (experimental)](https://rar91279.github.io/devtools/aurelia-devtools/2.0/agent-tools.html): Aurelia tools for AI agents
- [Keyboard shortcuts](https://rar91279.github.io/devtools/aurelia-devtools/2.0/shortcuts.html): every key
- [Aurelia 1 support](https://rar91279.github.io/devtools/aurelia-devtools/2.0/aurelia-1.html): the differences on Aurelia 1 pages
- [Troubleshooting and limitations](https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html): notices, common problems and known limits

## Timeline: more details

The [Timeline](https://rar91279.github.io/devtools/aurelia-devtools/2.0/timeline.html) page does not have these facts yet:

- The row for a full page load is titled "Page loaded at /users/1", or "Page
  loaded at /old-users → /users/1" when a redirect route moved it. When the
  Timeline records while the page loads, that row stands for the router's first
  navigation, with its duration and routed component, and there is no
  "Navigating to" or "Navigated to" row for it.
- An Error row of a failed navigation names its path in Raised in, such as
  "navigation to /users/1", also when a lazy route module fails to load.
- When the project folder is connected in Sources > Workspace, the file that
  Open in Sources shows is the one on disk, which you can edit and save.
