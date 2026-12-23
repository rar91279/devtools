# Aurelia DevTools user guide

**Unofficial - original by Aurelia Team**

> The illustrated version of this guide is the Antora site in [docs/antora](antora/README.md). Keep both in sync when behaviour changes.

> [!IMPORTANT]
> This project is an unofficial fork of the original [Aurelia DevTools](https://github.com/aurelia/devtools) made by the Aurelia team. The fork is not made by the Aurelia team and is not part of the Aurelia project. Apart from starting as a fork, it has no relationship with the Aurelia team or its products, and they do not endorse or support it.
> The Aurelia name, logo, designs and other Aurelia marks belong to the Aurelia team or whoever else holds the rights to them. The Aurelia logo only shows which framework the extension was made for.

Aurelia DevTools is a Chrome DevTools extension for inspecting Aurelia 2 and
Aurelia 1 applications. It adds three things to DevTools:

- the **Aurelia panel**, a top-level DevTools tab with the Overview, Components,
  Services, Resources, Timeline, Messaging, Profiler, Memory, Router and Store tabs,
  plus i18n, Validation and Plugins when the page registers those plugins
- the **Aurelia pane** in the Elements panel, a quick inspector for the element
  selected in Elements (`$0`)
- the **Aurelia pane** in the Sources panel, which shows the last selected
  component at each pause

Aurelia 1 pages work too. See [Aurelia 1 differences](#aurelia-1-differences)
for the few things that differ.

## Contents

- [5-minute introduction](#5-minute-introduction)
- [Install and open](#install-and-open)
  - [Install](#install)
  - [Open the inspector](#open-the-inspector)
  - [Detection notices](#detection-notices)
  - [Narrow layouts](#narrow-layouts)
  - [Light and dark theme](#light-and-dark-theme)
- [Panel basics](#panel-basics)
- [Overview tab](#overview-tab)
- [Components tab](#components-tab)
- [Services tab](#services-tab)
- [Resources tab](#resources-tab)
- [Timeline tab](#timeline-tab)
- [Messaging tab](#messaging-tab)
- [Profiler tab](#profiler-tab)
- [Memory tab](#memory-tab)
- [Router tab](#router-tab)
- [Store tab](#store-tab)
- [i18n tab](#i18n-tab)
- [Validation tab](#validation-tab)
- [Plugins](#plugins)
- [Elements pane](#elements-pane)
- [Sources pane](#sources-pane)
- [Console references](#console-references)
- [Highlight, picker and reveal](#highlight-picker-and-reveal)
- [Settings](#settings)
  - [Track updates](#track-updates)
  - [Show Aurelia in the Performance panel](#show-aurelia-in-the-performance-panel)
  - [Record where actions and messages come from](#record-where-actions-and-messages-come-from)
- [Open in editor](#open-in-editor)
  - [Open DevTools links in your editor](#open-devtools-links-in-your-editor)
- [Agent tools (experimental)](#agent-tools-experimental)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Aurelia 1 support](#aurelia-1-support)
  - [Aurelia 1 differences](#aurelia-1-differences)
- [Troubleshooting and limitations](#troubleshooting-and-limitations)
  - [Troubleshooting](#troubleshooting)
  - [Known limitations](#known-limitations)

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
section and click something in the page that changes the component. Each line
is one binding write, such as `text ← value` followed by `3 → 4`: what was
written, from which expression, and the old and new value.

### 6. Record the Timeline

Open the Timeline tab, press **Record** and click in the page. Each event,
message and navigation becomes a row; select a row that an event caused and its
detail ends with "Caused by click button.save". While the Timeline records, the
Updates lines from step 5 end with the event that caused them, such as "after
click button.save". Press **Stop** when you are done.

### Next

- [Components](#components-tab): the tree, search and everything the inspector
  shows
- [Timeline](#timeline-tab): filters, layers and saving a recording
- [Profiler](#profiler-tab): how long components take to activate and update

Aurelia 1 works the same way; [Aurelia 1 support](#aurelia-1-support) lists the
few differences.

## Install and open

### Install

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

#### What the extension does on other pages

The extension asks Chrome for access to all sites so it can find Aurelia on
any page you open. On every page it adds a small script that waits for Aurelia
to start. If no Aurelia app starts within 3 seconds after the page has loaded,
the script removes everything it added and only listens for Aurelia's start
events. The inspector code runs only while DevTools is open on an Aurelia
page. The extension collects no data and has no analytics. It only asks your
own IDE on your computer when you press Open in editor or choose a JetBrains
IDE in Settings, and reads source maps
from the server of the page you inspect to find source files. Settings stay
in the extension's local storage. To turn the extension off for one app, see
[Opting out](#opting-out).

The extension's own host permissions are only `http://localhost` and
`http://127.0.0.1` (your IDE and a local dev server). Other sites and local
files are listed as optional and the extension never asks for them: Chrome
already lets it read the files of every page its scripts run on, so Open in
sources, Open in editor and Open template find source maps on any host without
a prompt.

#### Opting out

An app can stop the extension from inspecting it. Set any of these before
Aurelia starts:

- `window.__AURELIA_DEVTOOLS_DISABLED__ = true;` (also
  `__AURELIA_DEVTOOLS_DISABLE__` and `AURELIA_DEVTOOLS_DISABLE`)
- `<meta name="aurelia-devtools" content="disable">`
- `data-aurelia-devtools="disable"` on the `<html>` element

The extension then installs no hooks and shows "Aurelia DevTools is disabled
on this page". The extension's early page hook runs before the markup is
parsed, so on an opted-out page `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`
exists briefly and is removed at `DOMContentLoaded` (or at the first
`au-started`, if that comes first).

### Open the inspector

Open DevTools (F12 or Ctrl+Shift+I, Cmd+Opt+I on macOS) on a page that runs
Aurelia.

- **Aurelia panel**: the **Aurelia** tab in the DevTools tab strip (it may be
  behind the `>>` overflow). Use it for the full component tree and the
  app-wide tabs.
- **Elements pane**: in the **Elements** panel, open the **Aurelia** pane next
  to Styles, Computed and the other side panes. It shows the Aurelia component
  of the selected element.
- **Sources pane**: in the **Sources** panel, the **Aurelia** pane next to
  Scope and Watch shows the last selected component while the page is paused.

All three use the same inspector and the same settings.

First minute:

1. Open DevTools and the **Aurelia** tab.
2. Press Alt+P and click an element to inspect its component.
3. Press Ctrl+K to go to any tab or component.
4. In Elements, the **Aurelia** pane shows the selected element's component.

[Panel basics](#panel-basics) describes the panel header, the status bar, the
toolbars, the tab keys and the command palette.

#### Apps in iframes

When an iframe on the page runs an Aurelia 1 or Aurelia 2 app, the
Components tree shows it as a frame row, "iframe localhost:4173/" for
example, with a badge for its Aurelia version. Hover the row to see the
iframe's full URL. The row sits after the children of the component that
renders the iframe, or at the end of the tree when no component does. Same-origin
and cross-origin iframes both work. An iframe whose app changed its URL after
loading (for example a router redirect) is named by where it is now.

Expand a frame row to see that iframe's component tree. Its tree is read only
while the row is expanded, so iframes you do not look at cost nothing. When
the page itself has no app, the frame rows start expanded. At most 8 frame
rows are listed; more iframes show as "<n> more frames not listed" (selecting it shows no component). **Find
component** and its filters search the rows that are loaded: the top frame
and the expanded frame rows. A frame that DevTools cannot reach is listed as
"(cannot inspect)" and does not expand.

Select a component in a frame row to inspect it there: the inspector, editing,
hover highlight, Reveal in Elements, `$au` console references, live updates
and **Track updates** all work inside that frame. The other tabs (Timeline,
Router, Store and so on) show one app at a time: the app of the selected
component's frame. While that is an iframe, the panel toolbar says "App in
localhost:4173/" (for example), and screen readers hear "Other tabs now show
the app in localhost:4173/." when it changes. When the page itself has no
app, the other tabs show the first iframe app.

If the iframe of the selected component is removed, its row goes, the top
frame's first component is selected and the panel says "The frame of the
selected component is gone." Reloading or navigating the page clears every
frame row.

The [Elements pane](#elements-pane) needs no choice: it always inspects the
element selected in Elements, in whichever frame that element is.

### Detection notices

Until an app is found, both surfaces show one notice instead of the tabs. The
settings gear stays available; the picker appears only once an app is found.
After the tab navigates, detection runs again: a page without Aurelia shows
"No Aurelia app on this page yet" about a second after it has loaded, and
going back to an Aurelia page shows the app again.

| Notice | Meaning |
| --- | --- |
| Looking for Aurelia… | Detection is still running (shown after 300 ms). |
| No Aurelia app on this page yet. It is picked up automatically when it starts. | The extension is active but no app has started. An app that starts later appears as soon as it starts, without a reload. The notice lists two things to check (a production build, a page opened before the extension was installed) and links to [Troubleshooting](#troubleshooting). The Elements pane adds "App in an iframe? Select an element inside it in Elements." when the page has an iframe with an Aurelia app; the panel lists iframe apps itself. |
| No Aurelia application detected. The extension was not active when this page loaded. Reload the page to attach. | The page was loaded before the extension (for example, right after installing it). Use **Reload page**. |
| Aurelia DevTools is disabled on this page | The app [opted out](#opting-out). |
| The page runs an older inspector. Reload the page. | The page stayed open while the extension was updated and still runs the old inspector, so parts of the panel may show nothing. Shown above the tabs and in both panes while the app runs. Use **Reload page**. |
| Extension was reloaded | The extension was reloaded or updated. Close and reopen DevTools. |

The extension never reloads the page on its own.

### Narrow layouts

When DevTools is docked to the side, the panel adapts:

- below 720px wide, split panes stack vertically
- tabs that do not fit move into the **»** More tabs menu, at every width
- below 480px, the Memory table shows only the last two snapshots and Change,
  and the Profiler's Activities list starts 3 rows high so the waterfall
  keeps the rest; drag its separator to make it taller (the size is
  remembered, Enter or a double-click on the separator restores 3 rows)
- below 400px, some columns (Timeline component, Router component, Services origin) are
  hidden; their data stays in the detail panes

### Light and dark theme

The extension follows the DevTools theme, also when you change it in DevTools
**Settings > Appearance** while DevTools is open.

## Panel basics

The panel header holds the tab list, whose first tab is the Aurelia logo (the
Overview tab; screen readers hear "Overview"), the detected version (for example
`Aurelia 2`; nothing until the version is known), and the **Panel actions** toolbar: the picker and the
Settings gear. **Highlight on hover** is in [Settings](#settings) and on Alt+H.

When the inspected frame runs two or more Aurelia apps, an **app switcher**
sits before the version: **All apps ▾**, or the picked app's root name with
its place, such as **second-app ▾ 2 of 2**. Its menu lists **All apps** and
each app by its root name with one line of facts (components, router, store
names), read when the menu opens, and ends with "Scopes Components, Services
and Messaging." Picking an app narrows only those three tabs: Components shows
only that app's root and its components (search, the counts and the command
palette follow), Services only that app's containers, and Messaging only its
group under Subscribers and its messages. Every other tab still shows the
whole page. Selecting a component of another app (a link, the picker, or the
Elements panel while the Aurelia panel is hidden) or a container of another
app goes back to all apps first and says so; a selection DevTools makes itself
while the panel is shown (on Aurelia 1 it selects `<body>`, which hosts an
app) keeps the pick. The choice is not saved: a reload or navigation, a frame
change or the picked app going away resets it to All apps. Below 900 px the
switcher is one icon button. A page with one app shows only the version.

The tab list holds only the tabs the page can use: Overview, Components,
Services, Resources, Timeline, Messaging, Profiler, Memory, Router (when an app of the
inspected frame has a router), Store (when one has a store), i18n (when the
page registers `@aurelia/i18n` or `aurelia-i18n`), Validation (when it
registers `@aurelia/validation` or `aurelia-validation`), and Plugins once a
plugin has registered a panel or the page has i18n or validation. Router and Store are listed
until the panel has read the app list; a frame change reads it again. Thin lines group the tabs:
Overview; Components, Services and Resources (what the app is made of);
Timeline, Messaging, Profiler and Memory (recording and measuring); Router, Store,
i18n and Validation (the app's state); Plugins. The **»** menu shows the same lines. The panel opens on the tab you
had open last, or on Overview the first time. When the open tab is left out,
the panel switches to Overview and says why: "Plugins tab closed: no plugin
panels on this page", "Router tab closed: no router on this page", "Store
tab closed: no store on this page", "i18n tab closed: no i18n on this page"
or "Validation tab closed: no validation on this page". Tabs that do not fit the width move,
from the end, into the **»** button (**More tabs**); the open tab always stays
in the bar.

A **status bar** under the tabs, like the one under Chrome's Network panel,
shows the open tab's totals, one fact per item: "20 components" and "4
attributes", "11 services" and "174 hidden", "40 events" and "6 shown", "3
activities", "2 snapshots", "5 routes" or "3 navigations", "4 actions" and "6
before reload", "12 messages" or "8 channels" and "2 signals", "3 panels", "2
apps". An item that would read 0 is left out. While a search or filter has text its match count comes first: "2
matches", and "1 of 2" once you step with Enter or the arrows next to the
search box. The search fields point screen readers at that count, and the
panel says the count ("3 matches") once you stop typing. The bar ends, at the
bottom right, with the tab's **Refresh**: the same circular-arrow button with
the word "Refresh" in every tab that reads data from the page (Overview,
Components, Services, Resources, Messaging Subscribers, Router Routes, Store,
i18n, Validation and Plugins); its name says what it reloads ("Refresh
routes") and its tooltip says "Read routes again from the page". Timeline,
Profiler and Memory record instead and have no Refresh. Below 360 px only the
first item and Refresh show; the bar's tooltip lists every item. Settings has
no status bar.

Every tab toolbar uses the same order, leaving out what a tab does not have:
the view or store picker, the main actions (Record, Pause, Dispatch…),
**Clear** (always with the word, and disabled while there is nothing to
clear), the filter or search, and chips and view options. Refresh is never in
a toolbar; it is in the status bar. A toolbar that does not fit wraps onto a
second line instead of scrolling.

Alt+[ and Alt+] switch to the previous and next tab from anywhere in the panel except text fields. They are
matched by the physical key, so on a German keyboard they are Alt+Ü and Alt++.
Ctrl+[ and Ctrl+] are left to DevTools, which uses them to switch DevTools
panels. Alt+[ and Alt+] are not bound in DevTools or Chrome; Ctrl+Shift+[ and ]
were not used because they switch browser tabs on macOS. AltGr combinations
are ignored. In the tab list itself, the arrow keys, Home and End move between
the tabs in the bar; Right on the last one moves to **»**. Each tab's tooltip
says what the tab shows; the tab list's own tooltip names the keys:
"Previous / next tab: Alt+[ / Alt+]. Commands: Ctrl+K".

### Run a command (Ctrl+K)

Ctrl+K (Cmd+K on macOS) opens **Run a command** at the top of the panel, also
from a text field, but not while Settings is open. It lists "Go to" for every
tab the page can use, the panel actions (Start or Stop the picker, Turn on or
off Highlight on hover, Turn on or off Track updates, Open Settings, Show keyboard shortcuts),
each named by what it will do now and with its shortcut key at the right end
(Alt+P, Alt+H, Alt+U, ?), and every component row the Components tree
shows; a row inside an iframe names its frame, and a name the tree shows more
than once says where each one is and which it is ("in repeat · 2 of 3"). Type words in any order to
narrow the list; "card user" finds user-card. ArrowUp and ArrowDown move,
Enter or a click runs the row, Escape closes. The list shows 50 rows at a time
and says how many more match. Closing gives the focus back to where it was; a
component row opens the Components tab with that component selected, and a
"Go to" row focuses the tab. The list is built when it opens and does not
change while you type.

## Overview tab

The Overview tab answers "which app, where is it now, is anything wrong" for
the page (or the selected frame), Aurelia 1 and 2.

Until you first use them, a line above the apps names the two shortcuts:
"Alt+P picks a component. Ctrl+K finds any tab or component." (Cmd+K on
macOS). It goes for good once the picker starts (in the panel or the Elements
pane), the command palette opens, or you press **Dismiss**.
There is no setting for it; clearing the extension's storage shows it again.

Each app has its own section, in the order the apps started, headed by its
root component's name (with its host tag when it differs, `app <div>`), and
"Aurelia 1" or "Aurelia 2" only when the page's apps differ in version or the
app is in an iframe. When a loaded script URL proves the exact version (see
[Exact versions](#exact-versions)), the header shows it, for example
"Aurelia 2.0.0-rc.2", with its source in the tooltip; only when the app's own
frame loaded that script and holds no other app of that major version. Under the header only the facts that exist:

| Row | What it says |
| --- | --- |
| Route | The current path and the route count, a link to the Router tab |
| Store | The store count and names ("1 store · default"), a link to the Store tab; an Aurelia 1 store is `default` |
| Components | "20 components · 4 attributes", counted the way the Components status bar counts them (custom attributes only, template controllers such as `if` and `repeat` are not counted). The counts are a button that selects the app's root component in Components. "N errors" opens Components with the search set to `has:errors` when the app's components have lifecycle errors |
| Plugins | i18n, Dialogs and Validation as the Plugins tab finds them, only when there are some; "i18n" and "Validation" open their own tabs when the bar shows them, every other name opens the Plugins tab |

An app with neither router nor store shows only its Components row. The route
belongs to the first app with a router; another app with its own router shows
a "Routes" link instead.

**Server-rendered apps.** An Aurelia 2 app that `Aurelia.hydrate()` brings to life on server-rendered markup never calls `start()`, so the page has no `$aurelia` and fires no `au-started`. The panel still finds it when no app on the page called `start()`, and its header says "Hydrated". A page that starts one app and hydrates another shows only the started one. In Components, the Definition section of each element says whether it adopted the server HTML (Server HTML row). Hydration mismatches (AUR0822-0824: the server HTML does not match the manifest) show in the Errors list with their docs link. Aurelia 1 has no `hydrate()`.

After the apps, **This page** lists only what is going on: "Timeline is recording" and "Profiler is
recording" (with a link), and the apps in iframes. Lifecycle errors show only on their app (the "N errors"
button above). On a quiet page it is not shown. The coloured dots only repeat what the text
says. Without a started app the tab says "No Aurelia app has started yet.
Apps appear here when they start."

The tab has no toolbar: the status bar says "2 apps" (and "1 in iframes" when
there are some, or "1 in other frames" while an iframe is selected) and holds **Refresh apps**. The tab reads the page when you
open it and when the component tree changes; **Refresh apps** reads it again.

## Components tab

The Components tab has the component tree on the left and the inspector on the
right. Drag the divider between them to resize, or focus it and use the arrow
keys (Shift for bigger steps, Home and End for the limits, Enter or
double-click to reset). The size is remembered.

### Component tree

The tree is built from the app's controllers, so it includes custom elements,
custom attributes, template controllers (`if`, `repeat` and so on), synthetic
views, components without a host element and components inside shadow roots.
With several apps in one page, each app is a top-level row, in the order
the apps started.
Badges after a name say what is special about it in words: `attribute`
(custom attribute), `no host element` (a containerless component),
`shadow DOM` (rendered inside a shadow root) and, on a `repeat`, `2 items`.
Template controllers such as `if` and `repeat` need no badge: their name says
it. Hover a badge for its explanation. A red `2 errors` after a name means the
component has two recorded errors (see [Errors](#errors)); it shows even when
the Timeline is not recording. An amber `2 warnings` after it means the
Timeline recorded two Aurelia warnings while that component ran (see
[Warnings](#warnings)); warnings are recorded only while the Timeline records
the Warnings layer, and Timeline **Clear** removes these badges.

**Names**: a row shows the tag the template wrote. When a component is used
under another name (Aurelia 1 `<require from="./user-card" as="person-card">`,
Aurelia 2 `<import from="./user-card" as="person-card">` or an alias), the row
and the inspector header read `person-card as user-card`: the written tag first,
the registered name muted after it. Search, Find and `-word` match either name;
a match only in the registered name is marked there.

The tree updates by itself when components are added or removed. While another
tab is shown, the tree is read once when you come back to Components. The status
bar reads, for example, "19 components" and "4 attributes": the first counts
custom elements, the second custom attributes, without template controllers
such as `if` and `repeat` (left out when there are none). **Refresh components**
re-reads the tree by hand.

- **Search**: type in **Find component** (Ctrl/Cmd+F or / focuses it). Matching
  rows are marked, their ancestors stay visible, other rows are hidden, and the
  status bar shows "5 matches", and "2 of 5" once you step. You can also search by badge words such as
  `no host element`, `shadow DOM` or `attribute` (the older words
  `containerless` and `pending` still match). The search ignores case and
  hyphens, so a class name such as `UserCard` finds `<user-card>` (not in
  regex mode). Enter (or the ↓ button) selects the next
  match and wraps around, Shift+Enter (or ↑) the previous one; focus stays in
  the search box. Down moves focus into the tree at the current match, and
  Escape clears the search. Clearing restores the expanded rows you had.
- **Search words**: `is:starred` (starred components), `is:activating`
  (still activating), `is:cached` (hidden, cached components), `has:errors` (a red error count), `has:warnings` (a
  warnings count; warnings are counted only while the Timeline records), `is:updated` (an
  update count, with Track updates on) and `-word` (leave out rows whose name
  or badge matches the word) narrow the search. Words combine, so
  `is:starred -compose user` finds starred rows named like "user" that are not
  "compose". A left-out row stays visible when a match is inside it. An unknown
  word such as `is:foo` is named under the search box. When nothing matches,
  the tree says so and lists these words; the search box tooltip lists them too.
- **Most updated first**: `sort:updates` lists the rows with an update count
  as a flat list, the most updated first, so the component that re-renders most
  is on top. The other words narrow the list first, for example
  `sort:updates user`. Rows without a count are left out; with Track updates
  off the list is empty. The list is flat, so Expand all / Collapse all is hidden
  while `sort:updates` is on.
- **By file**: `file:<path>` keeps the components whose source file path
  contains the text, for example `file:users/` for every component from a
  `users` folder. Case does not matter and `\` reads as `/`. The panel reads
  the page's source maps once, on the first `file:` word, and keeps them until
  the page reloads. A component is found by its file name: `user-card.ts` or
  `UserCard.ts` for `<user-card>`, so a component whose file has another name
  is not found. A file named `index` counts by its folder:
  `user-card/index.ts` is `<user-card>`. Without source maps the tree says "file: needs source maps;
  none were found on this page." The Elements pane's Find component has no
  `file:` word.
- **Keyboard**: Up and Down move between rows, Right expands or moves to the
  first child, Left collapses or moves to the parent, Home and End go to the
  first and last row, `*` expands all siblings, and Enter or Space selects.
  Alt+Enter on the focused row does the same as a double click.
  Typing letters jumps to the next row whose name starts with them.
- **Breadcrumb**: above the inspector, the ancestors of the selected component
  (the inspector header names the component itself). Click one to select it. An
  app root has no breadcrumb.

Selection is kept by component id, so it survives tree updates. When the
selected component is removed from the page, the inspector keeps its last
values read-only and shows **Component was detached** with a **Select parent**
button.

After a page reload (F5 or a full navigation) the Components tab selects the
same component again, found by its path of names, for example the second
`user-card` under `app`. While it looks, a line above the inspector reads
"Finding user-card on the reloaded page…" instead of **Component was detached**.
Screen readers hear "Selected user-card again after the page reloaded." When the component is not on the reloaded page within 5 seconds,
its closest ancestor is selected and a line above the inspector says so, for
example "counter is not on the reloaded page. Selected its parent app." or
"user-detail is not on the reloaded page. Selected its closest ancestor app.".
Selecting a row yourself before then keeps your choice; a row you click while
the tree still shows the previous page is found the same way on the new page. When neither the
component nor an ancestor is on the reloaded page, the tree drops the old row
and shows what Elements has selected, or nothing. Hot module reloads and
route changes inside the page keep the selection as before.

The tree, the path above the inspector and **Select parent** always follow the
component the inspector shows: a row you chose gives way when you then select
another component in the Elements panel or open a custom attribute.

Double-click a row in the tree to select the component's element in the Elements
panel. A single click only selects the row and keeps you in the Aurelia panel.

**Settings > Components > Hide in the tree** can hide rows: template controllers (`if`,
`repeat`, `with`…), custom attributes, and framework elements (`au-viewport`,
`au-compose`, `au-slot`, and on Aurelia 1 `router-view` and `compose`). All
are shown by default. The children of a hidden row move up a level, and the
keyboard, search and levels follow the shown rows. When the selected component
is hidden, the tree says "The selected component is hidden by a tree setting."
and the inspector still shows it; **Show it** turns off only the settings that
hides it and focuses its row. The Elements-pane search is not affected.

**Settings > Components > Hide in the tree > Hide components whose name matches** hides
the app's own wrappers, such as layout or library elements. Tick the box and
type a regular expression, for example `^ux-` or `-wrapper$`; case does not
matter, and the rule matches a row's name and its written tag. Matching rows
hide like the settings above, their children move up a level. An invalid
expression shows "Not a valid regular expression" under the field and hides
nothing. **Show it** on a row hidden by the rule turns the rule off and keeps
its text, so ticking the box brings it back. The rule is empty and off by
default, kept across sessions, and works on Aurelia 1 and 2.

**Settings > Components > Show hidden (cached) components** (off by
default, kept across sessions) also lists what a template controller keeps
while it hides it: an `if` (Aurelia 1 and 2) with `cache` on, the other
branch of an `if`/`else`, a `switch` case and a `promise` branch. Such a
component keeps its state and shows again as it was, which explains a form
that comes back with its old values or a component "still in memory". It is
listed under its template controller as a muted row with the badge
`cached`, and `is:cached` finds it. Hovering it outlines nothing, and a
double click does not reveal it, as it has no element on the page. Selecting
it opens the inspector read-only, without **Reveal in Elements**, with a line
such as "Hidden by if: shows again when its condition is true." (or "…is
false." for a component in its `else` branch). An `if` with
`cache: false` drops its view, so nothing is listed. Check for leaks and the
Memory tab are not affected. The Elements pane never lists cached components.


The Components toolbar has the same switches in place: **Components only**
is a chip that turns all three Hide settings on (pressed) or off; it is
pressed only while all three are on. One button expands and collapses: it reads
**Expand all** while any row is closed and opens every row, otherwise
**Collapse all**, which closes every row below the app roots and, when the
selected row ends up inside a closed row, selects its app root. Neither reads
the page again. **Clear counts** follows it while Track updates is on. Rows
indent 12 px per level, in every tree of the panel.

#### Activations

When a page hangs on "loading", the tree shows which component is still
waiting. While the panel or the Elements pane is open, an Aurelia 2 custom
element whose activation (an `async binding()`, `attaching()` or `loading()`)
has not finished after half a second gets an `activating 2.3 s` badge that
counts up every second. Its tooltip reads "Still activating after 2.3 s. A
lifecycle hook (binding, attaching, loading …) is waiting." A component that
started activating before DevTools was opened shows `activating` without a
time. The badge goes away as soon as the activation finishes, without a tree
reload. Ancestors that wait for the same child are activating too.

- **Still activating (2)** appears in the tree toolbar only while something is
  activating. It shows only those components and their ancestors; when the
  last one finishes, the button turns off and goes away. It never appears on
  Aurelia 1.
- A `promise` row (`promise.bind`) shows which branch is rendered: `pending`,
  `resolved` or `rejected`.
- The inspector of an activating component says "Still activating (2.3 s)."
  and, when a child it waits for is activating too, "Waiting for slow-panel." with
  the deepest activating child as a link (in the Elements and Sources panes it
  shows that component in the pane). When the selected component finishes, screen readers
  hear "slow-panel finished activating after 2.3 s".

A tree with more than 300 visible rows renders only the rows in view, so large
apps stay fast; scrolling, the keyboard, Find component and the picker still
reach every row.

### Inspector

The inspector header shows the component name and kind ("custom element",
"custom attribute" or "template controller"), in the Elements and
Sources panes the line "In the Console: $au0" (see
[Console references](#console-references); in the panel the selected tree row
shows it), a **Star** button and three buttons, the same in the panel and the
Elements pane:

- **Star** (☆, ★ when on) marks every component with this name on this site
  (the page's origin). Starred rows get a ★ in the tree, and `is:starred` finds
  them. Stars stay when you close DevTools; the extension keeps at most 200 per
  site, dropping the oldest. Two components with the same name share a star;
  one written under another tag is starred as `person-card (user-card)`, apart
  from the plain `user-card` rows.

- **Elements** (Alt+E) selects the component's host element in the
  Elements panel. For containerless components and template controllers it
  selects the first element they render.
- **Sources** (Alt+O) opens the component class in the Sources panel.
- **Editor** (Alt+Shift+O) opens the component class in your editor. See
  [Open in editor](#open-in-editor).

Each pane leaves out the action that points at itself: the Elements pane has no
**Elements** button, menu entry or Alt+E, and the Aurelia tab in Sources has no
**Sources** button, menu entry or Alt+O. The panel shows all three.

On Aurelia 2, a component projected into another component's `<au-slot>`
sits under that component in the tree, but its bindings read the component whose
template declared it. The header then says "Declared in app", and the name
selects that component in Components (in the Elements and Sources panes it
shows that component in the pane). Composed and routed components show no such line, because
with framework elements hidden their tree parent already is the component that
declared them. Aurelia 1 shows none either: its tree already follows the
template that declared each component.

Sources and Editor work on Aurelia 1 and 2. They are not shown when the page's
Aurelia version does not report the component class, because there is nothing
to open.

**More actions** (`⋯`) holds the rest, with each item's shortcut on the right.
Opening it moves the focus to its first item; Up, Down, Home and End move
between items, and Escape or Tab closes it and goes back to More actions
(Escape does not open the DevTools Console drawer):

- **Scroll into view** scrolls the page so the component is visible: its host
  element, or the first element a containerless component or template
  controller renders. Aurelia 1 and 2.
- **Open template in Sources** and **Open template in editor** open the
  component's HTML template at line 1. They are shown only when the template
  file is among the page's source-map sources: the `.html` file next to the
  class file, else the one source named after the component
  (`user-card.html`). No other path is guessed, so an inline template, a page
  without source maps or two same-named templates show neither. **Open
  template in Sources** is shown only when DevTools has the template's HTML
  at that address. The Aurelia build plugins often serve the template as a
  compiled JavaScript module (`export const template = "…"`, in a Vite build
  named `user-card.$au.ts`); then only **Open template in editor** is shown,
  and it opens `user-card.html`.
- **Log to console** (Alt+L) logs the live view-model in the page console.
- **Copy as JSON** copies the inspected data to the clipboard, with secret keys
  hidden (see [Settings](#settings)).
- **Show in Services** (Alt+S, panel only, custom elements, Aurelia 1 and 2)
  opens the Services tab on the component's nearest DI container.

When the inspector is narrower than 320 px, Elements, Sources and Editor move
to the top of the More actions menu. In a property row the value gives way
first; when the row is still too narrow, a long property name is cut with an
ellipsis, so the value and the row buttons stay in view.

Every tab and pane uses this same button for Reveal in Elements, Open in
sources and Open in editor: the `<>`, `{}` or pencil icon with the short
label **Elements**, **Sources** or **Editor**. The tooltip and the screen
reader name say the whole action, for example "Open AuthService in editor".
Dense rows (lifecycle hooks, Computed, watch callbacks, template bindings,
slots, route hooks, stack frames) show the icon only, and narrow panes drop
the labels. Menus keep the full words. The rest of this guide names the
buttons by their action.

If Reveal, Scroll into view or Open fails, a short error appears under the
header until you select another component. Where there is a next step, the
error offers it:

- **Several files with the component's name.** When Open in editor cannot find
  the exact file, it says "Several files are named user-card. Pick one:" with a
  button per file (at most 5, then "and 2 more. Turn on source maps so the
  exact file can be found."). A button opens that file at line 1.
- **The component is gone.** When Reveal in Elements or Scroll into view finds
  that the component has left the page, the error reads "This component is no
  longer on the page." with **Select parent**. In the panel it selects the
  nearest ancestor still in the tree; in the Elements pane it selects the host
  of the nearest ancestor component still on the page in Elements, and the
  pane follows it. When that ancestor is gone too: "Its parent is no longer
  on the page either. Select a component on the page." On Aurelia 1 the
  Elements pane cannot find the parent and says so; the panel can.

The sections below the header appear when the component has data for them,
in this order: Errors (only when there are errors), the component's state
(Bindables, Properties, Dependency injection, Custom attributes, Repeat
context, Route, Slots), Updates, Reactivity, plugin sections, **Internals** and Evaluate.
Dependency injection starts expanded when the component injects something; when it injects nothing its header says **none** and it starts collapsed. Internals is one collapsed group for the
framework details: Controller, Lifecycle hooks, Computed, Scope
chain, Definition and Template (its header's tooltip names them). Reactivity and
Internals start collapsed. Each section and the Internals group can be collapsed, and the open or closed state
is remembered and shared by both surfaces.

**Filter** above the sections narrows the property rows by name or shown value
(case-insensitive) in Bindables, Properties, Repeat context, Controller, Custom
attributes and Computed (by name only). Section headers then show `n of m` and sections without
a match are hidden. Internals opens while you filter, so matching Controller and
Computed rows show. Updates, Route, Slots, Lifecycle hooks, Reactivity,
Dependency injection, Definition and Template are hidden until the filter is
empty; Evaluate stays.
The matched text is marked. An expanded row also stays when one of its loaded
children matches, and then shows only those children; values never expanded are
matched by their shown one-line text only, and nothing is loaded for the filter.
Long text cut short in the row is matched only as far as it is shown. Ctrl/Cmd+F or /
focuses the filter while focus is in the inspector (in the tree it still
focuses Find component), Escape clears it, and it resets when you select
another component. When nothing matches, `No properties match "foo".` and a
**Clear filter** button appear.

| Section | Contents |
| --- | --- |
| Errors | The component's recorded errors, the newest 200, newest first, with time, message, **Open in Sources** and **Open in editor** for the first app frame of the stack, and one muted "Cause: <message>" line per linked `cause` (up to five) under the message. **Clear errors** removes them. Shown only when there are errors, always first. |
| Bindables | The component's bindable properties. A bindable set by a binding in the parent shows its mode after the name (`fromView`, `twoWay` or `oneTime`); `toView`, the default, is not shown, and hovering the name says it. A name with a dotted underline is one the view does not follow, or follows by polling: see [Names with a dotted underline](#names-with-a-dotted-underline). |
| Properties | Other view-model properties. The template's bindings are not listed here (on Aurelia 1 and 2); they are under Internals › Controller and Internals › Template. An `@observable` field is listed here too, as a normal editable row, on Aurelia 1 and 2: an edit goes through its setter, so its `Changed` handler (for example `stepChanged`) runs. For a built-in template controller (`if`, `repeat`, `promise`, …) the section starts closed each time you select one; opening it there does not change how it starts for other components. |
| Dependency injection | The services the component injects, under **Injected services**, and the container hierarchy. The list has one row per service: what the class declares (see below) and what its fields hold. A field that holds an instance a container of the component already holds (a created singleton, an instance registration or one of the instances Aurelia provides, such as `INode`) is listed with the field name first, for example **ea IEventAggregator**; this is how services injected with `resolve()` show, since `resolve()` leaves no other trace. A declared service whose instance a field holds is one row with that field name. A service known by several keys (an alias, such as `ISettings` for `IAppConfig`) shows one name, the key that matches the field or else the interface key; the other keys are in the row's tooltip as **a.k.a. IAppConfig**. Bindables and `$controller` are never listed; a field that got a singleton some other way (assigned from another service, for example) is listed too, because only the instance is compared. Transients and resolver results (`lazy`, `factory`, `newInstanceOf`) are never matched in fields; they show only when declared. When nothing is injected the header says **none**, the section starts collapsed, and opened it says **Injects no services.** with no container hierarchy. In the panel, the dependency's name is a link to Services (**Show <name> in Services**): it selects that registration in the Services tab (in the container the row names, or else the component's container or the nearest parent container that has it). In the Elements pane the name is plain text. Each service is one line: the field, the key, the kind (interface, class or token, hidden below 320 px), the lifetime and the container that answers it, for example **route ICurrentRoute interface · singleton · Root**. The owner is the component whose container has the nearest registration, as a link that selects it (in the Elements and Sources panes it shows it in the pane) (**Root** for the root container). An Aurelia 1 `NewInstance.of(...)` row says **new instance** in place of the lifetime. When a farther container registers the same key too, the line ends with **in 2 containers** in the warning colour (hidden below 320 px, where the row's tooltip still says it). When no container answers, the line says why in short: **not registered**, **this component's container** or, for an Aurelia 2 resolver such as `lazy(...)` (its key stays hidden), **a resolver**. Hover a row for the details: **from <owner> · <lifetime>**, **also registered in Root (not used)**, and the full resolver text (Aurelia 1, for example **a new instance for this component** for `NewInstance.of(...)`; a class nobody registers adds **Aurelia registers a class in the root container on first use**). The instance itself is under Properties, in the field that holds it. This reads the registrations only and creates nothing. The container hierarchy is one line from the root to the component's container, such as **Root › app › service-scope**, the component's own container in the accent colour, named after its owner or else the selected component; a parent container whose owner component is known shows the owner's name as a link (**Root** for the root container, which belongs to the app root): it selects that component in Components, or, in the Elements and Sources panes, shows it in the pane. Every service of a container is listed in the Services tab. On Aurelia 2 the declared list comes from what Aurelia records on the class when it first creates it (static `inject`, `@inject(...)`, `design:paramtypes` and a base class's injects), falling back to static `inject`. On Aurelia 1 the dependencies come from the class's `inject` (an array or a static `inject()`), which `@autoinject` and parameter decorators such as `@lazy(ApiClient)` also fill, or, for a class with no `inject` (for example one with only `@customElement`), from its `design:paramtypes` metadata. The list is what Aurelia will inject, so a build that emits no decorator metadata shows none for `@autoinject`; a resolver such as `NewInstance.of(ScopedCounter)` is listed under that name, and its name link selects `ScopedCounter`. The container hierarchy follows the page structure. |
| Custom attributes | Custom attributes on the element, with their bindables, which can be edited. |
| Repeat context | The nearest `repeat` or `virtual-repeat` item or `with` context above the component, or above the element selected in the Elements panel: the item (for example `user`), `$index` and `$length` (Aurelia 2) first, then `$previous` when there is a previous item (Aurelia 2.0.0-beta.27 and later), then one muted line with the flags that are true, for example `$last $odd`. The header counts the rows, not the flags. Aurelia 1 and 2. |
| Route | The route the component renders and its parameters (read from the router on Aurelia 1 and 2, so any routed page shows it; a `routeConfig` the view-model sets still wins). In the panel, **Show in Router** opens the Router tab with this component's route selected; a component without a route of its own selects the current route and says so. |
| Slots | The header says how many slots have content, for example "1 of 2 filled". Each slot (`au-slot` and shadow DOM `slot`) and whether content is projected into it. A slot with content has a **Reveal in Elements** icon that selects the first projected element in the Elements panel. |
| Updates | Collapsed by default. The header shows "off" while Track updates is off, and once open the number of updates listed ("none" for none). While [Track updates](#track-updates) is off it says "Track updates is off." with **Turn on** on the same line, which turns it on (Alt+U toggles it) and shows the updates or "No updates yet." in its place; this works in the Sources pane too. Why the component re-rendered: its last 20 updates, newest first, as `HH:MM:SS.mmm target ← expression`, for example `text ← value` for `${value}` in text, `input.value ← user.name` for an element property and `user-card.user ← selected` for a child's bindable. After the expression comes what the binding wrote: `3 → 4` with the value it wrote before, or `4` alone for its first write since tracking started. Values are short previews (objects show their first entries, "(gone)" once the page dropped the object) and are not masked by Hide values. A binding that writes without passing a value (an attribute interpolation on Aurelia 2, or `let`) shows no value. Refreshed when the component's count changes. While the Timeline records, an update ends with "after click button.save", the event that caused it; see [Causes](#track-updates). |
| Internals › Controller | Controller details, including its `bindings` (and `instructions` on Aurelia 1). |
| Internals › Lifecycle hooks | The lifecycle hooks the view-model implements, with their count, and which are async. Router hooks the view-model implements follow, marked "(router)": `canLoad`, `loading`, `loaded`, `canUnload` and `unloading` on Aurelia 2, `canActivate`, `activate`, `canDeactivate` and `deactivate` on Aurelia 1 (where `activate` also runs for a `compose` view-model). "This component implements no lifecycle hooks." when there are none. Each hook has **Open in Sources** and **Open in editor** at the right end of its row, shown while you hover the row or it holds focus; a hook inherited from a base class opens in the base class. On Aurelia 2, each hook also lists, one step in, the `@lifecycleHooks` classes that run it for this component ("also runs AuditHooks.loading()", or "runs AuditHooks.loading()" when the component has no such method itself, which then lists the hook too), each with its own **Open in Sources** and **Open in editor**. A class's router hooks are listed only on a component a route renders, since the router calls them on no other. Aurelia 1 and 2. |
| Internals › Computed | Getters and setters, marked `get` and `set` right after the name or value. Bindables are not listed here (they are under Bindables), also on Aurelia 1, where they are accessors on the class. An `@observable` is not listed here either; it is under Properties. A getter with a setter shows its value when Aurelia already runs that getter (`@computedFrom`, or used by the template or a watch). Any other one shows `(…)`, and its getter runs only when you click it (*Read <name>*), so selecting a component never runs app code. You edit the value like a property (click the value): the new value goes through the setter, and the row then shows what the getter returns. An object or array value is not editable there but expands like a property, and a setter that throws shows its message under the row. A getter without a setter follows the same rule: its value when Aurelia already runs it, otherwise `(…)`. Each row has **Open in Sources** and **Open in editor**, which open the getter (the setter when there is no getter). A dotted underline on a name marks a getter Aurelia polls: see [Names with a dotted underline](#names-with-a-dotted-underline). Aurelia 1 and 2. |
| Reactivity | Where each property's value comes from, what reacts to it and where it goes: see [Reactivity](#reactivity) below. Loaded only while the section is open. |
| Internals › Scope chain | The scopes that bindings on the element look up names in, nearest first: see [Scope chain](#scope-chain) below. Shown only when there is more than the component's own view-model. |
| Internals › Definition | Collapsed by default. The public definition fields: Name, Aliases, Containerless, Shadow DOM (`open`, `closed` or `none`), **Server HTML** (in an app started with `Aurelia.hydrate()` only: Adopted when the element took over the HTML the server sent, Rendered in the browser when it was created after hydration, for example by an `if` that turned true; not shown for other apps or on Aurelia 1), Native &lt;slot&gt; (shadow DOM `<slot>` elements only; `<au-slot>` projections are listed under Slots), Capture, Registered resources (the count of the template resources, not the injected services; hover for the names) and Watches (the count; on Aurelia 2 click it to list each `@watch`: its expression, or "function" for a getter function, and its callback with **Open in Sources** and **Open in editor**). When the template file is found (see Open template in More actions), a **Template** row names it, for example `user-card.html`, with **Open in Sources** and **Open in editor**. On Aurelia 1, Native &lt;slot&gt; is Yes when the element's compiled template keeps a real `<slot>` (a shadow DOM element; Aurelia 1 replaces the `<slot>`s of a light DOM element with its own anchors) and Registered resources are the resources its template `<require>`s (0 when it uses only global ones, an aliased resource counted once, a `<require as>` named as the view uses it with the registered name after it, for example `person-card (user-card)`); Aliases lists a custom attribute's aliases and shows "–" for an element; Capture and Watches show "–". Anything the definition does not have shows "–". |
| Internals › Template | The template's bindings (kind: `property`, `attribute`, `text`, `event`, `ref` or `let`; target, mode and expression; click a row for its value, and **Bound no** when the binding is not bound). The target is the property, attribute (`class.active`, `style.color`), event, `text` for `${…}` in text, or `ref`. The mode reads the Aurelia way: `toView`, `fromView`, `twoWay` or `oneTime`; a listener shows no mode, since its kind already says `event`; hover it for the direction (for example "twoWay: parent ⇄ component", or "element" for an element target). An event binding that calls a method of the component (`click.trigger="save()"`, `click.delegate` on Aurelia 1) has **Open in Sources** and **Open in editor** for that method; any other expression has none. Template controllers are listed too (condition, cached views, repeat items); on Aurelia 2 an `if`, `else`, `switch` or `case` row shows its expression, for example `if isEditing active` (an `else` shows the expression of its `if`). Tags show slots, shadow DOM mode and containerless (Aurelia 1 and 2); a template with tags and no bindings still shows the section. After an Elements selection inside the component, the rows that bind the selected element come first, with an accent edge on the left and the tooltip "Binds &lt;element&gt;, the selected element", which screen readers also announce. |
| Evaluate | Run a JavaScript expression with the component as `this`, for example `this.items.length`. Enter or **Run** evaluates; earlier expressions are listed below for reuse until you inspect a page of another origin. Selecting another component clears the result and the expression. When a name the component has as a property is used without `this.`, the error says so, for example "value is not defined. Did you mean this.value?". Typing `this.`, or a path such as `this.user.`, lists the members at that level (fields and methods), and so does Ctrl+Space, which puts `this.` before a bare word; Up and Down pick one, Tab or Enter inserts it, Escape closes the list. Reading the path runs its getters, as Run would. A large result shows its first 30 keys or 50 items, up to 5 levels deep, and says how many more there are. After a result, **Log to console** logs the value to the Console (see [Console references](#console-references)). |

If one section cannot be read, only that section shows "Could not read
&lt;section&gt;." with a **Retry** button.

### Names with a dotted underline

A Bindables, Properties or Computed name with a dotted underline tells you why
the view does not update, or how it updates; hover it for the reason and the
fix. Four cases:

- **Not observed**: the view does not follow it. No binding, `@watch` or
  getter of the component reads the property, so changing it does not update
  the view. The usual cause is a field the template reads only inside a
  method, as in `${getTotal()}`. Bind it directly, make it `@observable`,
  or `@watch` it. On Aurelia 1, which has no `@watch`: bind it directly or
  make it `@observable` (or use `BindingEngine.propertyObserver`).
- **Written by the view**: its only bindings are `fromView`, such as
  counter's `parity` with `<counter-badge parity.from-view="parity">`. The
  child writes it; changing it in code updates nothing. The Properties or
  Bindables row says so once Reactivity has loaded; until then it
  reads Not observed.
- **Not read by this component's view**: the view does not follow it either.
  A bindable or `@observable` field nothing in the view reads. Changing it
  still runs its change callback, such as `configChanged()`, but updates
  nothing in this component.
- **Dirty-checked**: the view follows by polling, which costs time. Aurelia
  cannot observe the getter, so it re-reads it on a timer. On Aurelia 1 that
  is a getter without `@computedFrom` (every 120 ms; add
  `@computedFrom('a', 'b')` with the properties it reads). On Aurelia 2 it
  is a getter that is not configurable.

Getters and setters, functions, DOM nodes, class instances (such as a
`LruCache`) and injected services (the fields Internals › Dependencies lists)
are never marked Not observed: nobody expects them to update the view. The
Reactivity rows mark their names the same way. The marks come from the
observers Aurelia already made; selecting a component creates none and runs no
getter. Names that start with `$` or `_`, and the rows inside an expanded value,
are never marked. Aurelia 1 and 2.

### Scope chain

Internals › Scope chain shows where a binding on the selected element finds a
name. It starts with "Bindings on <user-card> look up names in these scopes,
nearest first. The component's own template sees only its view-model." and
lists one row per scope:

- `user-card view-model` with the tag **this component**: its values are under
  Properties, so it does not open.
- A repeat item, for example `repeat.for="user of users" · item 2 of 4`, with
  the item and `$index`, `$first` and the other repeat values. It starts
  closed; Repeat context shows the same values. On Aurelia 1 a repeat whose
  place in the page cannot be found reads `repeat item 2`. A `virtual-repeat`
  row reads `virtual-repeat.for="item of items" · item 42 of 1000`: its number
  in the list, also after scrolling reused the row for another item.
- A `with` context, for example `with.bind="address"`.
- Another component, for example `app view-model`, with the tag **boundary**
  and **Select**, which selects it.
- **Context object** for any other scope.

A value that a nearer scope also has carries the tag **hidden**: bindings read
the nearer one. Scopes past the first boundary follow the line "Reached only
with $parent" and are dimmed. All values are read-only. For an element in the
Elements panel that is not a component, the list starts at the element's own
scope ("Bindings on <li> …"): inside a repeat or `with`, that item comes
first. The section is hidden when the component's own
view-model is the only scope.

### Reactivity

The Reactivity section answers, for each property of the selected component:
where does the value come from, what runs here when it changes, and where
does it go? Each row is one property: its name, `bindable`, `property` or `getter`,
and, when the parent binds it, the binding mode (`toView`, `fromView`,
`twoWay` or `oneTime`; hover for the direction). Bindables come first, then
other properties that a binding, `@watch` or getter of the component reads
(bindings inside its rendered `if`, `repeat` and `with` views count too, so
`showSlow` of `<slow-panel if.bind="showSlow">` inside another `if` has its
row; a `repeat` item or a `let` is no row), then the getters a binding,
watcher or other getter reads, then paths into other objects such as an injected service (`counter.count`).

An open row has three groups. What a step leads to is indented below it, so one
row answers "what changes if I edit this" and "why does this not update":

- **Comes from**: the binding in the parent that sets the value, as
  "<component> · <property>" with the binding as written (for example
  `value.two-way="counter"`) and its mode. When that parent property is itself
  a bindable, the next line shows where it comes from, up to 8 levels, then
  "and n more". A hop's mode is shown only when it differs from the row's own
  mode; hovering the hop shows it. A literal or an expression ends the chain. A bindable with no
  binding reads "not bound (default value or a plain attribute)". A
  `fromView` binding in this component's own template is listed here first,
  as "<child> · <property>" with `fromView`, since the child writes the
  value: for counter's `<counter-badge parity.from-view="parity">`, `parity`
  comes from `counter-badge · parity`. In the collapsed summary it reads
  "Comes from counter-badge · parity".

  A two-way binding of this template on the property itself is listed after
  the parent, since it writes the value too: for
  `<input value.two-way="name">`, `name` comes from `<input> value` and goes
  to it.

  Through a `repeat` over an array, one line shows the path to the item. For
  the second `<user-card repeat.for="user of users" name.bind="user.name">`,
  `name` comes from `app · users[1].name`, with the index starting at 0 as in
  code, and goes on from where `users` comes from. Hover the line for the
  `repeat.for` and "item 2 of 2"; the link opens app's `users` row. Nested
  repeats give one path too, such as `app · groups[1].users[0].email`.

  When there is no such path (a Map, a Set, a number, a method call or value
  converter in the `repeat.for`, a destructured name), the repeat has its own
  line: `app · roles` `repeat.for="[role, n] of roles"` with a note. The note names the item by its
  position: "item 2 of 4, key "admin"" for a Map, "key of item 2 of 4" when
  the key is read, "name of item 2 of 4" for a destructured name. A `with`
  hop reads "read through with: selected.name". `$index` and the other
  contextual values end the chain ("$index of item 3 of 50"), and so does a
  literal list, shown as plain text (`repeat · 5`). A `with` has
  its own line as well, and a `virtual-repeat` is followed like a `repeat`.
- **Reacts here**: what runs in this component when the value changes:
  `valueChanged()`, `propertyChanged()`, `@watch logValue()` and getters such
  as `get doubled`. Each opens in Sources, except a getter that has its own
  row: **get doubled** then goes to the `doubled` row ("Show the doubled
  row"). When nothing reacts, the group is left out.

  Below a getter, indented, is everything it leads to, down to the end of the
  chain: the callbacks and watchers that react to it, the page parts, template
  controllers and child component properties its value goes to, and the getters
  that read it, with their own steps. For counter's `value`, `get doubled` holds
  `<span class="counter-value"> title`. The chain ends at a child component's property; its link shows
  how it goes on there. What a callback writes is not known, so nothing is
  listed below one.
- **Goes to**: the bindings in this component's template that read the value
  (a `fromView` binding is under Comes from instead, unless it sits in a
  `repeat`, `with` or `if` view):
  a child component as "<child> · <property>" with its mode and what reacts
  there ("reacts: countChanged()"; nothing when nothing reacts), or an element of
  the template with what is set on it (for example
  `<div class="user-avatar"> text`); left out when no binding reads it. An
  element is named by its tag and its id or first class, shortened when long;
  hover the line for the whole name and what happens there ("The text of this
  element shows the value."). A binding
  into `repeat`, `with` or `if` shows as plain text (`repeat · user
  of users`) and continues into its rendered views, one step in: for app's
  `users`, `user-card · name` with "in each of 2 items". Identical bindings are
  grouped ("in each of 4 items"), and at most 200 views are read; the rest show
  as "and 37 more". For a `virtual-repeat` that counts the rows on the page now,
  not the whole list. A `repeat`, `with` or `if` whose own binding does not
  read the value is listed too when a binding in its views reads it: for
  `<p if.bind="open">${user.name}</p>`, `user` goes to `if · open` and,
  one step in, `<p> text`. When two parts in a list look the same, such as two
  `<span> text`, hovering one shows its expression.

A getter row reads `getter`. Its Comes from lists what the getter reads, one
"reads <name>" per property (from Aurelia 2's own observer of the getter, or
from `@computedFrom` on Aurelia 1); each is a button that opens and focuses that
property's row ("Showing <name>" is announced), so you can walk from
`value` to `get doubled` and back. A path into another object, such as
`reads counter.count`, is listed too (Aurelia 2). The step shows the current
value when the property is listed under Bindables or Properties. Below each is where that value
comes from, down to the source: `reads value` holds `app · counter`. A bindable
that nothing binds reads "not bound". Open the getter itself from its Computed row.

A step whose property Aurelia does not observe or polls has the dotted underline
and says why on the next line ("Not observed: changing rate does not update the
view."); hover it for what to do. The row's own reason stands above Comes
from. A `oneTime` binding says "One time: later changes in the parent do not
arrive.", above the groups for the row's own binding and on the step for any
other.

A getter that is already listed in the same group with its steps reads "shown
above" the second time, which also ends a cycle. Steps nest up to 8 levels, and
a nested list shows up to 20 steps; what is left out reads "and n more".

A "<component> · <property>" hop is a button: it selects that component and
opens and focuses its row for the property ("Showing <property> of
<component>" is announced). In the Elements and Sources panes it shows that
component in the pane. With more than 8 rows, rows start closed and show a
one-line summary, for example "Comes from app · counter; Reacts here: 3; Goes
to: 2, 1 more through getters". The last part counts the page parts, child
properties and callbacks that the property reaches only through getters; it is
left out when there are none. A row keeps its open or closed state while the section refreshes.

The section shows the state as of the last change and reloads shortly after a
property of the selected component changes. A component with nothing bound or
observed says "This component has no bound or observed properties." Limits:
a `repeat`, `with` or `if` view is followed only when the controller's own
binding reads the value, and `au-slot` projections and `au-compose` end the
chain; getters that nothing has observed yet are not listed (Computed still shows them). On Aurelia 1 the section shows modes,
Comes from, Goes to, `xxxChanged()` and `propertyChanged()`, and getters only
through `@computedFrom`, with the note "@watch and getter dependencies need
Aurelia 2."

A row whose name has a dotted underline is not observed or is dirty-checked,
as in Properties; see [Names with a dotted underline](#names-with-a-dotted-underline).

### Live values and editing

The inspector watches the selected component through the observers Aurelia
already created (bindables and properties a binding reads), so property values
update as the app changes them. This works on Aurelia 1 and 2. A changed value
is briefly marked. When live updates are not possible (the component has no
observed property), the inspector checks the values every 0.5 s instead, only while it is visible.
An open Map or Set row (or one of its groups) is compared with the page once a second while the inspector is visible, so added, removed and changed entries show with the same mark.
BigInt, Symbol and non-finite number fields read as `10n`, `Symbol(busy)`, `NaN`, `Infinity` or `-Infinity`, in the rows and in Evaluate results (`1n + 1n` gives `2n`).
A function field reads `function <name>`, or `function` when it has no name (for example the function an Aurelia 1 `@lazy(ApiClient)` injects); it cannot be edited.

To edit a value, click it (its tooltip says "Click to edit"), or focus its row
and press Enter or F2. Clicking an object or array value expands it instead.
Enter commits, Escape cancels; leaving the editor with its text unchanged
writes nothing. After Enter or Escape the row keeps focus, also when the edit
makes the component tree refresh, and the panel does not announce "Tree
updated" for a refresh within 1 s of its own write. The text is converted to the property's
current type: a number field accepts a number, `NaN`, `Infinity` or
`-Infinity`, a BigInt field a whole number, and a boolean only `true` or `false`. Other text keeps the
editor open with "Couldn't set value: Enter a number", "Couldn't set
value: Enter a whole number" or "Couldn't set value: Enter true or false". A `null` or `undefined` field, such as
`selectedUser = null`, can be set too: its text is read as a number,
`true`, `false`, `null` or JSON (an object, an array or a quoted string),
anything else as text, so its type can change. Type undefined or null to set that value; type "undefined" in quotes for the text. Its editor opens empty and shows what it
accepts; leaving it empty keeps the value. Bindables of custom attributes, in **Custom attributes**, are edited
the same way. The edit goes through Aurelia's
observers, so bindings update. After a successful edit the inspector reads
the component's values once more, so a side effect shows without selecting
it again (for example a `stepChanged()` handler that counts in
`stepChanges`). Until the page confirms the new value, it shows
dimmed. If the write fails, the old value comes back with "Couldn't set value:
&lt;message&gt;". Updates from the page do not overwrite the text while you
edit.

A `Date` value opens a date and time field in your local time, with the
zone next to it, for example `(UTC+1)`, and the exact UTC time as the
field's tooltip (`2026-12-07T10:00:00.000Z (UTC)`); both follow the field,
so a summer date shows `(UTC+2)`. Change a part of the date or time with
the keyboard or the calendar button, then press Enter (Escape cancels). The
page gets a new `Date` for that instant, so bindings update; it keeps the old
milliseconds, and an unchanged field writes nothing. To set an exact time,
paste an ISO time with a zone into the field, such as
`2026-12-07T10:00:00.250Z` or `2026-12-07T11:00:00+01:00`; text without a
zone shows "Couldn't set value: Enter a date with a time zone, for example
2026-12-07T10:00:00Z". An `Invalid Date` or a year outside 1 to 9999 opens an
empty field; an emptied field shows "Couldn't set value: Enter a date and
time". Dates are edited in a component's Bindables, Properties and Custom
attributes, in the panel and the Elements pane, on Aurelia 1 and 2; Store
state, Services state, plugin values and the Sources pane show them read
only, and text that looks like a date stays text.

Values inside objects and arrays can be edited the same way, for example
`users` > `0` > `name`. The inspector writes along the row's path from the
component, so the page sees the change: an array item is replaced with
`splice`, which Aurelia's array observers notice. In **More actions**, an
array row has **Add item**, an object row has **Add property**, and every
nested row has **Delete**. Add item opens a field "New item value" under the
last entry; Add property opens "New property name" and "New property value".
The value is read as a number, `true`, `false`, `null` or JSON (an object,
an array or a quoted string), anything else as text. Enter adds, Escape
cancels. Delete removes an array item with `splice` or deletes the key, with
no confirmation, like Chrome's own editors. A Map row has **Add entry**
("New entry key" and "New entry value", the key read like a value; an
existing key gets the new value), a Set row has **Add item**, and each Map
entry and Set item has **Delete**. The `value` under an open Map entry is
edited like any value. These writes call the Map's `set` and `delete` and the
Set's `add` and `delete`, so the app's own observers fire. Map keys and Set
items are not edited in place: delete and add them instead. If the entry
was removed from the page in the meantime, the row says "Couldn't set value:
The value at roleCounts[2] is no longer there". Getters and frozen objects
stay read-only ("This value cannot be changed here"). Store state is
edited in the [Store tab](#store-tab), one value at a time.
If the value has gone in the meantime, the row says "Couldn't set value: The
value at users[5].name is no longer there". On Aurelia 2, a binding to a
deleted key shows `undefined` only when it is read again. Nested values in
the Services tab's State stay read-only; its top-level values can be edited.

Rows with nested values have a disclosure arrow. Click a name or the arrow to
open an object, array, Map or Set (selecting the name to copy it does not open
it). If a value changes while it
opens, the panel says so; click again. A collapsed object or array
shows a one-line preview of its first entries, like the Console does, for
example `Array(3) [{…}, {…}, {…}]` or `User {name: "User 6", role: "user"}`.
Maps show `Map(1) {"ann" => {…}}` and Sets `Set(2) {1, "a"}`. A `Date`,
`RegExp`, `URL` or `Error` reads as text: `Date 2026-12-07T10:00:00.000Z`
(UTC; an invalid date shows `Invalid Date`), `/a+/g`,
`URL https://example.com/a?b=1` and `TypeError: boom`, also inside a
preview. Dates, patterns and URLs have no arrow; patterns and URLs cannot be
edited (dates can, see above); an error
expands to its read-only `name`, `message`, `stack` and `cause`. Copy and
the Store and Messaging payloads use the same text. Rows inside an
expanded array, Map or Set use the same preview, for example
`0: {name: "Ann", age: 31}` or `[0]: "ann" => {name: "Ann", …}`.
An array, Map or Set with more than 100 entries opens into groups of 100, like
the Console: `[0 … 99]`, `[100 … 199]`, the last one `[200 … 249]`; with
more than 10 000 entries the first groups hold 10 000 each (`[0 … 9999]`) and
open into groups of 100. A Map or Set keeps its `size` row first. The page
sends only the group you open. A group row shows only its name (title "Items
0 to 99"), with no value, copy button or menu; the items inside it are edited
as usual, and Add item stays on the array's own row.

Other built-in values, on Aurelia 1 and 2, also inside a preview and in
Copy and the Store and Messaging payloads:

- A typed array reads like an array with its type, `Uint8Array(1024) [0, 0, …]`,
  and opens in the same groups. Its numbers are edited in place; the items of a
  `BigInt64Array` or `BigUint64Array` are read-only. Its length is fixed, so
  it has no Add item and its items no Delete. Copy and the payloads send it as
  an array.
- `ArrayBuffer(16)`, `SharedArrayBuffer(16)` and `DataView(16)` show their
  size in bytes and open to a read-only `byteLength` (and `byteOffset` for a
  DataView).
- A `Temporal` value reads as its type and text, `Temporal.PlainDate 2026-12-08`.
- `WeakMap`, `WeakSet`, `WeakRef` and `Promise` show only their name. They
  have no arrow, and hovering the value says why, for example "Entries of a
  WeakMap cannot be listed.".

Temporal values, weak collections and promises cannot be edited. A large typed
array costs the page no more than a small one when its component is selected.

The preview never runs getters and is cut off with `…` after about 80
characters. On hover, and always on the focused row, each row shows two
buttons: **Copy** and **More actions** (⋯). The menu holds **Edit value**,
**Add item**, **Add property**, **Add entry**, **Delete**, **Log to console**, **Reveal in Elements**, **Log changes to console** and **Pause when it changes**,
each only where it applies. Copy copies the value. On objects, arrays, Maps and Sets it copies the value as
formatted JSON (Maps as objects, Sets as arrays, cycles as `"[Circular]"`),
with the values of keys matching [Hide values of keys matching](#settings)
written as `"[hidden]"`; a row whose own name matches copies `"[hidden]"`.
If the value cannot be turned into JSON, the preview text is copied instead
and the button says so. Up and Down move between rows.

A value that is a DOM element (a `ref`, an injected element, an element kept
for a widget) shows its type, for example `HTMLDivElement`. While **Highlight
on hover** is on, pointing at the row draws the page box around that element,
labelled `tag#id`, else `tag.firstClass`, else `tag`. **Reveal in
Elements** in the row's menu selects the node in the Elements panel; if the
node has left the page, the panel says so. This works on Aurelia 1 and 2, in
the inspector only (Store, Timeline, Messaging and Router values are copies
without a live node).

Keyboard: from a focused row, Tab reaches **Copy** and then **More actions**.
Enter, Space or Down on More actions, or Shift+F10 or the context-menu key on
the row, open the menu on its first item. Up, Down, Home and End move through
the items, Escape closes the menu and goes back to More actions, and Tab
closes it and moves on.

### Force a branch

Select an `if`, `switch` or `promise` row in the tree to see a **Force** line
under the inspector header. It renders a branch without changing app state:

- `if`: **Show** or **Hide**.
- `switch`: a case picker listing the case values its template declares, and
  `default` for a `default-case`. **As the app sets it** leaves it alone.
- `promise`: **Pending**, **Resolved** (with `undefined`) or **Rejected** (with
  `Error("Forced by Aurelia DevTools")`). The forced rejection never reaches the
  page's `unhandledrejection` handlers.

While a branch is forced its tree row shows a **forced** badge, and the app's
own changes to the bound value wait. **Restore**, at the right end of the line,
reads the binding again, so the branch shows what the app's value gives now,
even if it changed while forced. Closing DevTools restores every forced branch;
a reload starts fresh. If the page throws while switching the branch, the
error is shown under the line and Restore still works. A controller set from
a plain attribute (`if="true"`) has no binding to restore from, so it cannot
be forced.

The Elements pane shows the same line when you select the comment Aurelia
leaves in the controller's place (`<!--au-end-->` on Aurelia 2, `<!--anchor-->`
on Aurelia 1). On Aurelia 1 only `if` can be forced.

### Log changes and pause on change

Rows in Bindables, Properties and Custom attributes have two more items in
their **More actions** menu. Nested rows have them too, for example `name`
under an open `selectedUser`, when the object holding them already has an
observer for that key; rows under an array index or a Map or Set entry do not.

- **Log changes to console** (W) logs every change of the property to the page console
  as `[Aurelia DevTools] <component>.<property>: <old> → <new>`. Old and new values are
  separate arguments, so objects stay expandable. The prefix is the same as
  Log to console, so the Console filter `[Aurelia DevTools]` finds both.
- **Pause when it changes** (B) pauses the page debugger right after the property
  changes. The Console shows the same line followed by "(paused by Aurelia
  DevTools, step out (Shift+F11) to see the write)". Press Shift+F11 in
  Sources to reach the code that wrote the value. Pausing does nothing while
  breakpoints are deactivated in Sources (Ctrl+F8).

Focus a row and press W or B (no modifier) to switch them from the keyboard.
The keys do nothing while the value editor is open. A row with one on says so
next to its value, "logs changes", "pauses on change" or both, and the
section header shows "N watched" (cut short with "…" in a narrow pane). Edits you
make in the inspector are logged but never pause. While the Timeline records
the DOM events layer, each logged change is also a Change row there (see
[Timeline tab](#timeline-tab)). A nested watch logs and records its path:
`toggled-panel.selectedUser.name: …`. Closing DevTools ends every watch.
To put a value back, select its Change row in the Timeline and pick
**Restore old value** in the **More actions** menu of its Details.

A Computed row whose getter Aurelia already observes has two buttons for the
same switches, **Log changes of <name> to console** and **Pause when <name>
changes**, and its own "N watched" count in the Computed header.

A nested watch stays on the object it was set on. When a parent on its path
is replaced, for example `selectedUser` is set to another user, the watch
stops, the row loses its badge, and DevTools says "Stopped the watch on
selectedUser.name: selectedUser was replaced." Turn it on again on the new
object's row. A parent that no binding reads cannot report the change, so the
watch then stays on the old object.

The row switches at once and then takes the state the page reports. If the
page refuses or does not answer within 2 seconds, it switches back and the
row shows "Could not watch &lt;name&gt;: &lt;reason&gt;" with **Retry**.

A property that no binding reads yet has no observer, so its menu has no
watch items until a binding reads it or it is @observable. The extension
never creates observers.
Watches belong to the component in the page: they survive reselection and
switching between the panel and the Elements pane, stop when the component is
removed ("Stopped N watches on &lt;name&gt;: component was detached.") and end
when the page reloads. Both also work on Aurelia 1.

While the page is paused, DevTools shows Sources. The Aurelia panel keeps its
content without an error, and after you resume it shows the values written
during the pause within a few seconds.

## Services tab

The Services tab shows the app's dependency injection containers (Aurelia 1
and 2).

- The container tree lists each app's root container, then the containers of
  components that have their own registrations (for example through
  `dependencies`), nested by component ancestry. With several apps in one page, the second
  app's root is "Root container (app 2)", and so on. A component that
  registers only a framework service of its own, such as its own event
  aggregator, is listed too; turn **Framework** on to see that row. The
  providers Aurelia puts into every component container (`INode`,
  `IController`, the router's route context, …) do not list a component.
- The list shows the selected container's **own** registrations, with lifetime
  (singleton, transient, instance, callback, `alias → Target`, `array (n)`)
  and origin. A key registered twice shows as one `array (2)` row.
- Names come from the interface name, the class name or a Symbol's
  description. A key without any of these is named after what it holds:
  `instance of Clock` or `callback createClock`. An interface created without
  a name (such as Aurelia's own `IModuleLoader`) is named after the class it
  resolves to.
- `newInstanceForScope` registers its instance in the requesting component's
  container, so that component appears in the tree. `lazy`, `optional`,
  `all`, `factory` and `newInstanceOf` resolve without registering anything,
  so they are not listed.
- App services are always listed. The **Framework** chip (off at first,
  remembered) adds Aurelia's own, and **Filter** filters services by name (`.*` for a
  regular expression, as in the Timeline). Ctrl/Cmd+F or / focuses
  the filter; Escape empties it, and a second Escape moves to the list. When the filter hides every service, the line right under the
  list header says `No services match "zzz".` with a **Clear filter** button. The filter and the chip share one toolbar row; below 480px the filter takes a
  line of its own. **Refresh services** is in the status bar.
- The list has the columns **Service**, **Registration** (singleton,
  transient, instance and so on) and **Created**, plus
  **Origin** while two or more chips are on. **Created** says "yes" once
  something has resolved a singleton and a muted "no" before that; the tool
  never creates one. The
  container tree shows counts such as "11 services" on every container; they
  follow the chips and the filter, so a filter that matches nothing reads
  "0 services" everywhere. A container whose own registrations are all
  framework ones reads "framework only" while Framework is off and the filter
  is empty. The status bar says how many services the chips show
  and how many Framework hides ("11 services", "174 hidden"), and while the
  filter has text how many match.
- Registration, Origin and Created can be resized and hidden from the
  **Columns** button or a right-click on the header (see [Columns](#columns)).
- The tab re-reads the selected container every 2 seconds while it is visible.
  If it found no container yet, for example right after the page loaded, it
  reads the container list again instead, so the tree shows without Refresh.
  A read that gets no answer for 4 seconds is given up, and the next one runs.
  A value field or a row's More actions menu you have open stays open
  through these reads; a value that changed meanwhile shows once the field
  closes.
- Select a created singleton or an instance to see its **State**. Values
  can be edited like in the inspector. A singleton nobody used yet says "Not
  created yet. It is created the first time something resolves it.": the tool
  never resolves or creates a service. When the page creates it, the list
  says so ("AuthService created").
- The detail header names the service and, as one muted text, its lifetime,
  state and container, such as "singleton · created · in Root container", at
  every width.
- **Registration** is a plain list without quotes of what the header and the
  tree do not show: Origin ("Aurelia" for framework rows, no row for app
  rows), Key kind (interface, class or string, with "minified" when the
  bundler shortened the name), and Alias of or Count only when the
  registration has one. When the key kind would be its only fact and there is
  no Registered in list, the section is left out and the header names the key
  kind instead ("singleton · not created yet · class · in Root container").
- The **Registration** and **State** sections collapse from their headers
  (click, Enter or Space). Both start expanded and stay as you left them when
  you select another service, until the panel is closed.
- **Show in Services** (Alt+S, in the Components inspector's More actions menu) jumps to the component's nearest
  container.
- In the inspector's Dependency injection section, an injected service's
  name is a link to Services: it selects that registration in the container
  the row names (so a row ending in "Root" selects it in the root container),
  or else in the component's container or the nearest parent container that
  has it. This includes
  services found in fields, such as those injected with `resolve()`.
- The detail header has **Open in Sources** and **Open in editor** for the
  selected registration's class (or the factory function of a callback
  registration). For a registration of a plain value, such as `IAppConfig`,
  both buttons are disabled and their tooltip says there is no class to open.
- A row whose name another container of the same app also registers shows
  "in 2 containers" after its name in muted text; its tooltip and
  accessible name add "also registered in service-scope". This is a fact, not an error: a
  deliberate per-component instance (`NewInstance.of`, a feature's own
  service) is marked too. A line under the list header names these services
  as links, such as "1 service registered in more than one container:
  ScopedCounter"; a link selects the first container that registers it and
  the row. Framework services count only while **Framework** is on, on a
  second line "Framework: …"; the providers Aurelia puts into every
  component container (`INode`, `IController`, …) are never marked. The
  line is a way to rows out of view, so it hides while the list already
  shows every name it would name.
- Selecting a marked row adds **Registered in** to the Registration section:
  one link per container, such as "service-scope · singleton · not created
  yet", and a sentence such as "2 instances exist, one per container."
- When the filter hides every row of the selected container but other
  containers match, the message adds "Found in service-scope, di-modes." with
  each container as a link.
- If the nearest registration of an injected singleton was never created but
  a container further up holds an instance, the inspector names the one that
  holds it ("singleton · Root", "in 2 containers") and its tooltip lists the
  nearer one as "also registered in service-scope (not used)".

- **Used by**, after Registration, lists the components under the selected
  container that use the selected service: "counter · field ea" when a
  component holds the instance in a field, "profile-card · in inject" when it
  only declares the key in `inject` (Aurelia 1 and 2). Instances with the same
  name and the same way of injecting share one row, such as "counter · field ea
  · 12 instances"; the name then selects the first of them. At most 200 rows
  are listed, then "and N more". Each name selects the component in
  Components. It is read once when you select the service; its header shows
  how many component instances use it, or "none" (closed) when none does,
  and its tooltip then says that service-to-service injection is not tracked. A service injected through
  `resolve()` counts only once it is created and held in a field; nothing is
  created to answer.

**Is a service created twice?** Open Services and read the line under the
list header. Select the name: **Registered in** lists every container with
its state, and the sentence says how many instances exist.

Custom elements, attributes, value converters and binding behaviors are not
listed here; the [Resources tab](#resources-tab) shows them.

Origin is a best guess. Production builds minify class names, so class keys
show their minified names, marked "(minified)" when they are two characters
or fewer, and interface keys keep their friendly name. A long lifetime such as
`alias → IAppConfig` is cut with an ellipsis; its tooltip has the full text.

On Aurelia 1, the tree lists the root container and the containers of custom
elements that hold app registrations (for example through
`NewInstance.of`) or their own framework singleton (such as
`container.registerSingleton(EventAggregator)`), including routed and containerless components, nested like
the component tree. Aurelia 1 turns a singleton
into an instance once it is resolved, so an instance of its own class key
shows as a resolved singleton. A row named after what it holds, such as
`instance of PipelineSlot`, takes the origin of that class. Show in Services works on Aurelia 1 too: it selects the component's own
container or the nearest one above it in the component tree.

## Resources tab

The Resources tab lists what the app registered for its templates (Aurelia 1
and 2), in four groups: **Custom elements**, **Custom attributes**, **Value
converters** and **Binding behaviors**, each with its count.

- Each row shows the resource name. A template controller (`if`, `repeat`)
  is marked **tc**. A resource registered for one component only (Aurelia 2
  `dependencies`, Aurelia 1 `<require>`) shows the badge **local**; its
  tooltip says "local to user-detail: registered only for user-detail and its view".
- Custom elements and attributes say how many are rendered now ("2 rendered")
  or "not rendered". Value converters and binding behaviors say how many
  bindings on the page use them now ("used 3 times") or "not used", uses
  inside a longer expression included. Hidden branches (`if` false, other
  routes) are not counted.
- The header over the tree reads **Name** and **On page**. On page holds
  these counts as plain numbers in a column of its own, empty for none (hover
  the header for what the number counts; screen readers still hear the words); drag its edge to give names more room,
  or hide it (see [Columns](#columns)). The Components tree has no such column.
- **Framework** (off at first, remembered) shows Aurelia's own resources
  (`if`, `repeat`, `au-compose`, `sanitize`, `debounce`…). **Filter**
  filters by name (`.*` for a regular expression); Ctrl/Cmd+F or / focuses it,
  Escape empties it and a second Escape moves to the list. In the list, Enter
  moves focus to the detail and Escape comes back to the row, as in Services.
  When nothing matches, the list says
  `No resources match "zzz".` with a **Clear filter** button that empties the
  filter and puts the cursor back in it. When only Aurelia's own resources match
  while Framework is off, it says `No app resources match "repeat". Aurelia has 1.`
  with **Show framework resources**.
- The detail header names the resource and sums it up in muted text: the
  kind and its count ("custom element · 2 rendered", "value converter ·
  used 1 time").
- Select a resource to see its **Class**, where it is **Registered in** (the
  root container or a component) and its **Aliases** (only when it has
  some). On Aurelia 2 the container name under Registered in is a link
  ("Show Root container in Services") that opens that container in the Services tab with the
  resource's registration selected, for example
  `au:resource:custom-element:local-tag`. Services has no category for
  resources, so it lists that one row anyway, with the line "local-tag is a
  resource; shown because you came from Resources." under the list header,
  until you select another container or leave the tab. For a component that
  registers only resources, it opens the nearest container with services.
  **Sources** and **Editor** open the class. When the extension finds no class
  name, the Class row is left out and both are disabled; hovering them says why.
- **Used in** lists the rendered components whose templates use the resource,
  each with its count ("user-list · 4 rendered" for an element or attribute,
  "user-list · used 2 times" for a value converter or binding behavior), at
  most 200 and then "and n more".
  Each component name is a link; picking it selects the component in the Components tab. The header
  shows how many components use it; with no use it shows "none" and stays closed. Hover the **Used in** header for
  "Counts cover what is rendered now. Hidden branches (if false, other routes)
  are not counted." For a value converter it adds "Record the Timeline to see
  which bindings call it." The list is read again when you select a resource
  and when the tree changes.
- **Called by** (value converters only) follows **Used in** after
  you record the [Timeline](#timeline-tab): one row per binding that called
  the converter, such as "user-card · born|dateFormat → text · 2 calls", with
  the component as a link to the Components tab (also for a component a route
  shows), the expression, what the binding
  writes to, "fromView" for a call that converts an input back, and how many
  times it called. A row whose component is not known starts with the
  expression. The header counts the callers; after 50 the list ends with
  "and n more". Hover the header for "Bindings that called dateFormat while the
  Timeline recorded." Without recorded calls the section is hidden. Aurelia 1
  does not pass the binding to a converter, so its rows name the component and
  the converter part of the expression (`msg|probeLocale`, without the
  binding behaviors after it) and no target; the header title says so. A new
  recording clears the counts.
- The tab reads the page when you open it and on **Refresh resources**. While
  it is hidden, a change in the component tree only marks it out of date; it
  reads once when you come back. It never reads on a timer.

A resource counts as Aurelia's own when its class has an Aurelia class name or
when its kind and registered name are one Aurelia 2 registers (`if`, `repeat`,
`au-compose`, `debounce`, `sanitize`, ...), so minified production builds sort
the same way. An app resource registered under one of those names (your own
`if`) replaces Aurelia's and is listed as Aurelia's own too. On Aurelia 1, Show in
Services is not offered (resources are not DI registrations there) and
Registered in reads "Global resources" or the component whose view
`<require>`s it.

## Timeline tab

The Timeline tab records app-wide events. Nothing is recorded until you press
**Record**, and recording has almost no cost while it is off.

- **Record** (Ctrl/Cmd+E) starts recording; while it records the button reads
  **Stop** and the Timeline tab label shows a red dot. Recording keeps running in the page when
  you switch tabs or close the panel; when you come back, the missed rows are
  loaded. When the page reloads or you type a URL, recording continues on the
  new page and the earlier rows stay. Closing DevTools stops recording. An AI
  agent can start and stop a recording with the `aurelia_timeline`
  [agent tool](#agent-tools-experimental); the tab shows that recording once its rows come
  in or when you open the tab, and shows the agent's stop within about two
  seconds.
- **Reload and record** (Ctrl/Cmd+Shift+E) clears the list and reloads the
  page with recording already on, for the layers that are on. The app's first
  navigation is recorded as the page load row ("Page loaded at /users/2"),
  its startup messages are recorded, and the Store log starts
  when the app starts. To time the app start, use **Reload and profile** in
  the [Profiler](#profiler-tab).
- **Clear** (Ctrl+L / Cmd+L) empties the list. Recording state does not change.
- While it records, the Timeline also counts which bindings call each value
  converter. These calls get no rows of their own (a converter runs on every
  update of every binding that uses it); the
  [Resources tab](#resources-tab) lists them under **Called by**,
  and the [Sources pane](#sources-pane) names the caller while the
  page is paused in a converter.
- **Layers** choose what is captured and shown. A chip that is on is filled;
  a chip that is off is outlined. A chip whose count is 0 is dimmed and still
  works. Every tab uses the same chips.
  Each chip shows its row count; while a filter is set, it counts only the rows
  that match the filter, also for a chip that is off, and its tooltip says
  "3 shown with the current filter". Keys 1 to 5 toggle them while the list has
  focus, and 6 toggles Plugins when it is shown. The layers you turn off are
  remembered, so a layer added in a later version starts on. Aurelia 1 has the
  same chips. The sixth chip, **Plugins**, is shown only while a plugin on the
  page adds Timeline rows (see [Plugin API](#plugin-api-experimental)) or the
  page has the built-in i18n or Validation plugin.
- With no rows, the list says "Press Record, use the app, then press Stop.
  DOM events, messages and navigations show up here."

Each row's **Type** column uses the chip's name in the singular:

| Chip | Type | What creates a row |
| --- | --- | --- |
| DOM events | DOM event | A template event binding handling a DOM event (`click.trigger`, `click.delegate` and so on, on Aurelia 1 and 2). Detail shows the target and handler expression; payload shows the event. When the handler threw, the row reads `click: handler threw`. A change of a property watched with Log changes or Pause when it changes is a **Change** row in this layer: `counter.value: 1 → 2`, with both values, typed, in the payload. **More actions** in its Details holds **Restore old value** when the old value can be written back exactly (see [Restore old value](#restore-old-value)). |
| Messages | Message | `EventAggregator.publish` (Aurelia 1 and 2). The title is the channel (or the message class name); detail shows the subscriber count. The router's own publishes (`au:router:*`, Aurelia 1 `router:navigation:*`) are Navigation rows instead. |
| Navigation | Navigation | Router events: `au:router:*` on Aurelia 2, `router:navigation:*` on Aurelia 1. On Aurelia 1 also `pushState`, `replaceState` and `popstate` rows, but only for a history change the router did not make (app code); a router link or Back gives no such row. On both, one page load row for a full page load, such as a typed URL: `Page loaded at /users/1`, or `Page loaded at /old-users → /users/1` when a redirect route moved it; when the Timeline records while the page loads, the router's first navigation is that row, with its duration and routed component, and adds no "Navigating to" or "Navigated to" row. Each in-app navigation is one row: "Navigating to /users/1…" while it runs, then "Navigated to /users/1" (or "Navigation to /x cancelled", "Navigation to /x failed: &lt;error&gt;") at the time it started, with its duration; the "Navigated to" row names the routed component, and its Details section lists Path, Trigger ("link or code", "back or forward"), Components (`app > user-detail`), Redirected from and Error. A redirect ends with "Navigated to /users/1 (redirected from /old-users)". A router link click is not a page change: rows, Messaging and Store stay, each row once. |
| Errors | Error | Uncaught errors, failed lifecycle hooks and navigations: see [Errors](#errors). |
| Warnings | Warning | Aurelia warnings printed to the Console by development builds: see [Warnings](#warnings). |
| Plugins | the plugin's name | A row a plugin recorded, such as "Item added" tagged "Cart". Detail names the plugin and lists what it passed. The built-in i18n plugin adds "Locale en → de" tagged "i18n" for each locale change, with Old and New in its detail (Aurelia 1 and 2). The built-in Validation plugin adds "Validated forms-page.validation" tagged "Validation" for each validation run, with its duration and Object, Property ("all" for a whole run), Rules and Errors in its detail (Aurelia 1 and 2). Their page code is loaded and listens only while the Timeline records with Plugins on; Stop removes the listener and puts `validate` back. A form that opens while you record is watched too. A run that fails with an error (for example a custom rule that throws) adds "Validation failed: <message>" tagged "Validation", with its duration, Object and Property. |

- **Filter** filters events by title, component, target and channel. It only
  changes what is shown, not what is recorded. The `.*` **Regex** button inside the
  field (Use regular expression) reads the text as a case-insensitive regular
  expression; an invalid one gets a red border and hides nothing. The button
  is remembered per tab and is also in the Messaging and Services filters, but
  not in Find component or Find route, which step through matches.
- **Durations.** While the Timeline records, a DOM events row shows how long its
  handler ran and a "Navigated to" (or cancelled or failed) row how long the
  navigation took, muted after the title in the **Duration** column: `12.4 ms`. Other rows have none.
  Type `>20` in the filter (also `>20ms`, `> 20` or `>=20`) to keep only rows
  of 20 ms or more; rows without a duration hide while it is set, and the rest
  of the text filters as usual (`click >20`). A token that is not a number,
  such as `>x`, is plain text.
- The newest row is on top; older rows move down as new ones arrive.
- A long list (more than 300 rows) puts only the rows in view on the page, so
  DevTools' own Find (Ctrl+F) finds only those; use **Filter** to find any row.
- Select a row to see its **Details**, **Payload** and **Component** sections.
  The detail starts with the row's full title, wrapped, so a title the Name
  column cuts can be read, and a muted line with its time and type.
  The Details section adds to the row instead of repeating it: no type, title,
  time or component, and no value equal to the title (a message's channel).
  It starts, on Message rows, with **Subscribers** with how many subscribers
  received it (also 0), then the facts such as **Target** and **Handler**. A payload is a copy of at most 2000 objects; past that each object reads `[Too large]`, and symbols and BigInts read as text (`Symbol(id)`, `10n`).
  The component link (or Alt+Enter on a row, or a double-click) selects the
  component in the Components tab. Hovering a row highlights its component.
- **Caused by.** A recorded event, publish or navigation is the cause of the
  rows that follow it in the same task, until the browser runs its next task.
  Such a row's Details section ends with "Caused by click button.save"; the
  label selects the causing row. A publish made inside another handler names
  that handler too: "Caused by publish users:added ← click button.save" (one
  level, no deeper chain). When the buffer has dropped the causing row, the
  line reads "Caused by click button.save (no longer in the Timeline)"
  without a link. Each event outside a handler starts its own cause, so a
  double click gives two. A cause does not reach work after a timer, a
  `fetch` or an `await`, and work the browser runs
  before that timer ends the cause (a due interval or an animation frame) can
  be counted too. Messages in the Messaging tab and store actions in the
  Store tab keep the cause too and show the same "Caused by" line, and so do
  Profiler activities (above the waterfall) and the Components entries of the
  Performance panel track (a `cause` property). Aurelia 1 and 2.
- A Message row's Details section has a **Show subscribers** link that opens
  the [Messaging tab](#messaging-tab) filtered to that channel.
- A DOM event row's Details section has **Reveal in Elements**, which selects
  the element the event was recorded on (for example `button.increment`) in
  the Elements panel, on Aurelia 1 and 2. If the element has left the page
  since, the detail says "This element is no longer on the page." under the
  links until you select another row.
- A Navigation row's Details section has **Show in Router**, which opens the
  Router tab with the same navigation marked in History. When History no
  longer has it (or the row has no navigation id, as on Aurelia 1), the Router
  selects the route the row's path matches, else the current route, and says
  so.
- The Store tab's **Show in Timeline** opens this tab at the row nearest to an
  action's time (within one second), turning on its layer and clearing the
  filter if they hide it. The Profiler's **Show in Timeline** does the same
  for an activity or a navigation row.
- A row recorded during an activity that the Profiler shows has **Show in
  Profiler**. It opens the Profiler with that activity and the row that was
  running at that moment selected (for a Navigation row, the navigation).
  Rows outside every shown activity have no such button.
- Component activation times are in the Profiler, not in the Timeline. A
  layer setting saved by an older version that still has Lifecycle loads
  without it, and Warnings is on after the update.
- Rows are kept in a ring buffer of 500 rows by default (50 to 5000, set in
  [Settings](#settings) as "Keep the last [500] Timeline events"). Only after
  older rows were dropped, the end of the list says "Showing the last 500
  events. Older ones were dropped." with a **Change limit** button that opens
  that setting. A fast burst (thousands of clicks in a loop) can outrun the
  live updates; the Timeline then reads the missed rows from the page, so it
  ends with every row the page kept.
- When you scroll down, the rows you see stay put and a "Show 3 new" button at
  the top of the list jumps
  back to the newest row on top (Home does the same). A repeated warning that
  moves to the top from above your view does not move the rows you see. Rows that arrive while
  another tab is shown are kept; coming back shows the newest row on top, or,
  when you had scrolled down, keeps your place and offers "Show N new".
- **Record**/**Stop** and **Clear** keep their words at every width; a narrow
  toolbar wraps onto a second line. The same holds in the Profiler.

Keyboard: Up, Down, Home, End, PageUp and PageDown move through rows, Enter
moves focus to the detail and Escape comes back, Ctrl/Cmd+C copies the row as
one tab-separated line, and Escape in the filter clears it.

Events that happened before you pressed Record are not shown; use **Reload
and record** to record from the start.

### Restore old value

The Details section of a Change row has **Restore old value** in its **More
actions** menu (Aurelia 1 and 2). It writes the row's old value back to that
component's property, the same write as editing the value in the inspector,
and announces "Restored <property>". Its tooltip says "Set <property> back to
<old value>". While Log changes is on, the write shows up as a new Change row.

It restores one property, not a rewind of the component: later changes and other
properties stay as they are. The item shows only when the old value comes
back exactly: a number, true or false, null or a text, on a top-level
property of a component still on the page. It is not offered for objects,
arrays, Maps, Sets, dates, values cut short or circular, nested watches
(`selectedUser.name`) or rows of a loaded Timeline file. When the write fails,
for example on a getter without a setter, the Details section says why.

### Exclude rules

Rows you never look at (an `input` handler, a ticking clock component, a
polling channel) can be kept out of the recording, so they do not push the
rows that matter out of the buffer (Aurelia 1 and 2):

- In the Details, **More actions** (the "…" button at the end of the
  action row) holds **Exclude this event**, which stops recording rows with the same
  layer and title (for example DOM events `input`), and **Exclude <name>**, shown
  when the row names a component, stops recording that component's rows on
  every layer. Each announces "<name> rows will not be recorded".
- The page drops matching rows before they enter the buffer: they are not
  listed, not counted as dropped and are no cause of later rows. Rows already
  recorded stay. Matching is exact and case-sensitive.
- While rules exist, a **Not recorded** row under the layer chips lists them;
  the × on a chip (labelled "Record <name> again") removes the rule.
- Rules are saved, hold with the panel closed and after a reload, and are
  shared with the Messaging tab's rules (at most 50 in all). A loaded
  Timeline file is not filtered.

### Columns

The Timeline, Services, the Profiler's Ranked list and Differences table,
the Memory table, the Store action log, the Messaging message and subscriber
lists, the Router history, the Resources tree and the i18n Keys and Missing
tables let you change their columns (Aurelia 1 and 2):

- Drag a column's edge in the header to make it wider or narrower; the rows
  follow at once. With the edge focused (Tab), Left and Right arrows step it
  by 8px (32px with Shift), and Home or a double click puts it back to its
  first width. Screen readers announce each edge as "Type column width" with
  its width in pixels.
- The **Columns** button at the right end of the header, or a right-click on
  the header, opens a menu with a check box per column and **Reset columns**.
  The main column (Event, Service, Component, Measure, Action, Message,
  Subscriber, Path, Name, Key) is always shown.
  **Reset columns** puts back the first widths and shows every column.
- Widths and hidden columns are remembered per table, also after you close
  DevTools. A narrow panel can still hide more columns, as before.
- The Profiler waterfall has an edge for its name column only. The Memory
  table resizes **Measure** and can hide **Change**; its snapshot columns go
  away with Clear snapshots, and a Memory column gets no narrower than its
  widest text.
- The i18n Keys table has one column per loaded locale, so its Columns menu
  lists Key, Namespace, each locale and Untranslated in; a hidden locale leaves
  the header and every row. The list follows the loaded locales: a locale
  that is no longer loaded drops its saved width and hidden flag.

### Save and load

**Save** at the end of the Timeline toolbar writes the panel's rows to a JSON
file named like `aurelia-timeline-localhost-2026-12-18-1412.json`, with the
page URL, the Aurelia version, the save time and each row's cause (Aurelia 1
and 2). Values under keys that match
[Hide values of keys matching](#settings) are written as `"[hidden]"`, in the
payload and the Details section; other values, component names and event
targets are in the file as recorded. Save is hidden while the list is empty.

**Load** opens such a file read-only: the list, filters, layers, Details
and Caused by work on the file's rows, and a line says "Loaded from
<file>, saved <date> from <url>." Record, Reload and record, Clear and Save
are hidden, and so are links to the live page (Reveal in Elements, Open in
Sources, Show subscribers, Show in Router and Show in Profiler); the source
line shows as text. **Back to live** returns to the live rows, which kept
arriving while the file was open. A file that is not a Timeline, was saved by
a newer version or is larger than 20 MB shows a message and leaves the list
as it was. A link from another tab to a Timeline row also goes back to live.

### Errors

From the moment DevTools is opened, the extension records the errors the app
runs into, even while the Timeline is not recording:

- uncaught errors and unhandled promise rejections in the page;
- failed router navigations (Aurelia 1 and 2);
- on Aurelia 2, a custom element whose `binding`, `attaching`, `attached` or
  other activation or deactivation hook throws or rejects;
- on Aurelia 1, a custom element whose `bind`, `attached`, `detached` or
  `unbind` throws.

The app still gets the same error; the extension only looks at it.

The last 200 errors are kept. While the Timeline records the **Errors** layer,
each one is also a red Error row. Its Details section says where it was raised ("Raised in" "uncaught error",
"unhandled promise rejection", "lifecycle hook" or "navigation"; a failed navigation, including a lazy route module
that fails to load, names its path: "navigation to /users/1"), **Open in Sources** and **Open in editor** for the
first app frame of the stack, a docs link first in the action row, such as **AUR0507 docs** (**Docs** without a code), only when the message itself contains an Aurelia docs link (`docs.aurelia.io` for Aurelia 2, `aurelia.io/docs` for Aurelia 1; any other link in the message gives none), and the
stack. An error thrown with a `cause` (`new Error('save failed', { cause })`)
shows one muted "Cause: <message>" line per linked cause after the facts, up to
five, in order.

The stack is a list of frames: each shows its function name and, for a frame
with a file, a link such as `broken-widget.ts:12` and an **Editor** button
(shown while you hover the frame or it holds focus).
The link opens that line in Sources, original file first; **Editor** opens it
in your editor. Frames of the extension itself are left
out, and a long stack stops after 50 frames with "… <n> more frames". Two or
more framework frames in a row (Aurelia packages, `node_modules`) fold into
one "7 framework frames" button, so your own frames stand out; Enter, Space or
a click lists them. The same holds for Dispatched from in Store and Published
from in Messaging.

Open in Sources on an error, a Timeline row or a subscribe site opens your
original file through the source map, for example
"Opened src/components/broken-widget.ts:12 in Sources". When you connected the
project folder in Sources > Workspace, DevTools shows the file on disk
instead, which you can edit and save. Without a source map it opens the
compiled bundle line and says so: "This is compiled code: the script has no
source map." Errors of a component also give its tree row a red `N errors` badge and its
inspector an **Errors** section; errors without a component appear in the
Timeline only.

When an Aurelia 2 component inside `if` fails with a rejected promise (an
async hook), Aurelia removes it again, so it has no tree row: its error is in
the Timeline only.

### Warnings

Development builds of Aurelia print warnings to the Console, where they
scroll away. While DevTools is open and the Timeline records the
**Warnings** layer, each Aurelia warning is also a Warning row with an amber
border: `[DEV:aurelia] …` and `AURnnnn` messages on Aurelia 2, and
aurelia-logging's `WARN [logger]` messages on Aurelia 1.

The same text printed again does not add a row: its row moves to the top
and ends with the count, such as "Fixture warning: check (2 times)". The Details
section shows the rest of the message when it is longer than the title,
**Open in Sources** and **Open in editor** for the first app frame of the
stack, and the stack. A warning printed while a component's lifecycle
hook or one of its event handlers runs names that component in the
Component column and offers **Select in Components** and **Exclude** for it; a
warning printed later, after an `await` or a timer, names none. A repeated
warning keeps the component of its first print. Up to 200 different warnings
are kept per page; **Clear** starts counting again.

A warning that names a component also gives its Components tree row an amber
`N warnings` badge, the sum of its rows' counts. The badge stays when
recording stops and goes on Timeline **Clear** or when the page navigates.

The Console still shows every warning as before. While the Warnings layer
records, the Console's source link of an Aurelia warning points at an
extension VM script and the app's line is next in the stack; when the layer is
off, the extension leaves `console.warn` alone and the link points at the app.
Production builds print no warnings, so the layer stays empty there.

## Messaging tab

The Messaging tab shows what is published on the event aggregator and who
listens on it and on binding signals (Aurelia 1 and 2). It has two views:
**Messages** (shown first) and **Subscribers**.

### Messages

- A live log of `ea.publish` calls while the panel is open, newest on top.
  Each row shows the time, the channel (or the class name for a message
  class), a one-line payload preview (without the class name), and how many
  subscribers received it.
  A message published on a component's own event aggregator reads
  "scope:ping on service-scope"; one published on an aggregator outside every
  app and component container reads "… on an unregistered event aggregator".
  A `0` in the warning colour means nobody was listening. The panel reads the log only when the
  page reports a new message, so an idle Messages view makes no calls into
  the page.
- The header names the columns **Time**, **Message**, **Preview** and
  **Received by**; all but Message can be resized and hidden (see
  [Columns](#columns)).
- Recording starts when the panel opens, so messages published while another
  tab is shown are there when you switch. Closing DevTools stops it; it starts
  again when you open the tab. The log keeps the last 500
  messages. **Pause** stops recording in the page and then reads **Resume**; **Clear**
  (Ctrl/Cmd+L) empties the log; a full page load starts a new log unless
  **Preserve log** (after Clear, off by default, remembered) is ticked: then
  the earlier messages stay below a row "Page reloaded at 14:03:21". The 500
  cap counts them too, and Log payload and Copy as JSON on an earlier row say
  "This message is no longer kept in the page".
- The Filter field matches channel names and payload previews (`.*` for a
  regular expression, as in the Timeline; Subscribers shares it). Aurelia's own
  `au:` (router) and `i18n:` messages are hidden until you press the
  **Aurelia's own** chip at the right of the view switch; it serves both views
  and is remembered. When only such messages arrived, the log says "Only Aurelia's
  own messages so far." with a **Show Aurelia's own** button. When
  the filter hides every message, the log says `No messages match "zzz".` with a
  **Clear filter** button.
- A long log (more than 300 messages) puts only the rows in view on the page,
  so DevTools' own Find (Ctrl+F) finds only those; use the Filter field to find
  any message.
- Selecting a message shows its payload (objects in the same property list as
  the Components tab) and **Received by**, one row per subscriber like the
  Subscribers rows: its name, `subscribeOnce` or `bound`, then its owner. A
  subscriber that subscribed while a custom element's lifecycle hook or
  recorded event handler ran shows that owner as a link that selects it in
  Components (titled "Select <name> in Components. Subscribed while <name>'s
  lifecycle ran."); one made in a
  constructor, a timer or after an `await` has no owner, and one made in a
  constructor of a child created during its parent's activation names the
  parent. Owners are kept only for subscriptions made while DevTools was
  open. A subscriber with a known subscribe line also gets **Sources**, which
  opens that line and names it in its title ("Open onUserSaved in Sources
  (app.ts:39)"); without one the row shows where it subscribed (`file:line`)
  as muted text. Aurelia 1 and 2. **Log payload** (Alt+L) logs the payload to the console and
  **Copy as JSON** copies it as JSON, secret keys hidden as in Store Export. The log holds object payloads weakly, so
  once the app drops a payload both say it is no longer in memory; the
  payload shown in the tab stays.
- **Published from** (after Payload) lists the code that published the
  message, the same way as the Store tab's Dispatched from: each frame has a
  Sources link and an **Editor** button. It needs
  [Record where actions and messages come from](#record-where-actions-and-messages-come-from);
  without a stack the section stays collapsed with one header line, as in the
  Store: "Origin not recorded" with **Record origins**, "Origin not recorded ·
  recorded before the setting was on", or "Published from the Messaging tab"
  for the tab's own **Publish**. The message's actions (Log payload, Copy as
  JSON, Exclude this message) sit in its one toolbar row, and Payload,
  Published from and Received by are sections that collapse from their headers.
- **Caused by** (after Published from) appears while the Timeline records:
  "Caused by click button.save" names the event that published the message,
  with " ← click …" when it ran inside another handler. The label shows the
  causing row in the Timeline tab, or the moment of the message when the
  buffer has dropped the row. Aurelia 1 and 2.
- **Exclude this message** in the message detail stops recording messages of
  that channel or class (Aurelia 1 and 2): the page drops them before the log,
  so they are not listed and not counted in Subscribers' published counts.
  Messages already logged stay. The rules show as **Not recorded** chips under
  the toolbar; the × on a chip records the name again. Timeline Messages rows
  have their own rules (see [Exclude rules](#exclude-rules)).
- Message class names of 2 characters or fewer are probably minified by the
  production build; their tooltip says so.

### Subscribers

- The tree on the left has four groups: **Channels in Root container** (string channels of
  `ea.subscribe`), **Message types** (`ea.subscribe(SomeClass, ...)`, each
  labelled with its class name), **Framework channels** (`au:` and `i18n:` channels,
  shown only with the **Aurelia's own** chip and collapsed at first) and **Signals** (`& signal` bindings and value converters
  with `signals`). Each name shows its subscriber count, and how
  often it was published since the panel opened or the message log was last
  cleared ("14 published"; the tooltip has the last time; Clear resets it). A channel published while nobody listens is listed too,
  with a ⚠. With several apps on the page each app gets its own top level.
- The Channels in Root container and Message types groups are the app's root event aggregator
  (the Channels group's tooltip says "Root container only", the Message types
  group's "Messages published and subscribed by class"). An event
  aggregator registered in a component's own container, such as a feature
  that gives itself its own aggregator, gets its own group after them,
  "Channels in <component>", with its channels and message types. Its
  subscribers have the same actions as the root's. Only aggregators that
  already exist are listed: the extension never creates one. On Aurelia 2,
  register it in the component's container before resolving it (a
  registration in `static dependencies` is added after the constructor ran,
  so constructor injection still gets the root aggregator).
- An empty group explains why, for example "No event aggregator yet. Aurelia
  creates it the first time the app injects IEventAggregator." or "No signals yet. They appear
  after the first binding that uses & signal."
- A channel whose subscribers were all disposed stays in the list, muted, as
  "0 subscribers, disposed".
- A `+N` badge means the count is higher than in the previous snapshot. Growth
  on a first visit to a route is normal; only growth on every repeated visit
  suggests a leak.
- In the filter, Escape clears it (or, when empty, moves focus to the tree)
  and Down arrow moves focus to the tree.
- A single click selects a name and loads its subscribers; double click or
  Alt+Enter on a name also moves focus to its first subscriber. In the
  subscriber list, the arrow keys, Home and End move between rows. Its header
  names **Subscriber**, **Kind** (`bound`, a signal binding's kind) and
  **Owner** (`<user-list>`), or **Subscribed at** when no subscriber of the name
  has a known owner and the column shows subscribe sites; Kind and that column
  can be resized and hidden (see [Columns](#columns)).
  Kind is left out when no row has one. The first subscriber is selected when
  a name's subscribers load.
- Subscribers are named by their function name; an arrow function by where it
  subscribed (`about-page.ts:10`), otherwise "anonymous function". `once`
  marks a `subscribeOnce` and `bound` a bound function. Signal subscribers
  show the binding expression, its kind and the owning component: the
  component whose template holds the binding, on Aurelia 1 and 2.
- The extension records every `subscribe` and `subscribeOnce` from page
  start, also with DevTools closed, so subscriptions made at startup (for
  example in the root component's constructor) show their subscribe site and
  open in Sources too. Only subscriptions made before the extension was
  loaded (it was installed or enabled after the page loaded) miss this: a
  `subscribeOnce` then shows as "subscribeOnce (made before recording
  started)" and the tooltip asks you to reload the page.
- **Open in Sources** (Alt+O) opens the subscriber's own function, also for
  `subscribeOnce`; for a bound function it opens the line that subscribed.
  When neither is possible the button is disabled and its tooltip says why,
  instead of opening Aurelia's code. **Open in editor** opens the same
  function in your editor (see [Open in editor](#open-in-editor)). **Select in Components** (Alt+C) selects a
  signal subscriber's component in the Components tab, **Log to console**
  (Alt+L) logs the subscriber or binding, and **Dispatch** fires the selected
  signal in the page. Double click or Alt+Enter on a subscriber runs Open in
  sources or Select in Components.
- **Publish…** on a channel opens a "Payload (JSON)" field prefilled with
  `{}`. **Publish** (or Ctrl+Enter in the field) publishes the payload on that
  channel in the page, on Aurelia 2 and Aurelia 1, and the message appears in
  Messages like any other publish. Invalid JSON shows "Invalid JSON: …" and
  sends nothing; Esc or **Cancel** closes the field. Message types have no
  Publish… button, because the extension cannot build an instance of an app
  class. Aurelia's own `au:` channels show the note "This channel belongs to
  Aurelia. Publishing can change app state." When the app has event
  aggregators in component containers, a **Publish on** select lists the
  root event aggregator first (selected) and then each "<component> event
  aggregator"; the message goes through the one you choose, and the status
  reads "Published on scope:ping (service-scope event aggregator)".
- Router channels (`au:router:*`) only show a count: their subscribers are the
  router's event wrapper and cannot be named or opened.
- The view reads a new snapshot when it is shown, on Refresh, after the page
  navigates and after router navigations while it is visible. While
  recording, the published count and last time follow new messages. After a page
  reload it waits until the reloaded app answers (up to 10 seconds) and keeps
  the old list until then.
- A Message row in the [Timeline tab](#timeline-tab) has a **Show
  subscribers** link that opens Subscribers filtered to that channel and
  selects it.

## Profiler tab

The Profiler tab shows where the time went after a click, a navigation or an
update. Press **Record** (Ctrl/Cmd+E while the tab is shown), use the app,
then press **Stop** (the same button while it records). Nothing is measured
until you press Record. On Aurelia 1 the Profiler records navigations,
component activations and deactivations, the hooks `bind`, `attached`,
`detached` and `unbind`, the router hooks `canActivate`, `activate`,
`canDeactivate` and `deactivate`, template compiles, renders, binding
updates and requests, as on Aurelia 2. An activity a DOM event started is
named after it ("click → increment()"), one a binding update started
"Updates", and one nothing else names "Activity".

- The toolbar reads, as in the Timeline, **Record**, **Reload and profile**,
  **Clear**, then the filter, then **Save**, **Load** and **Compare…**.
- **Reload and profile** (Ctrl/Cmd+Shift+E) reloads the page and records from the start, so
  the app's first activation, its first navigation and its first requests
  are in the first activity ("app activate"). The Timeline does not start
  with it. Press **Stop** when the page has loaded. If the reloaded page
  has not started recording after 5 s, the tab stops and shows **Record**
  again.
- While recording, the toolbar shows "Recording… 3 s, 2 activities" and the
  Profiler tab label shows a red dot ("Profiler is recording"), also while
  another tab is shown. Recording stops by itself at 500 activities or 20,000 spans and then says
  "Recording stopped at the limit of 500 activities." Closing DevTools stops
  it and drops the data. If the Profiler is set up again while the page
  records (for example after switching frames), it shows **Stop** and the
  running recording, with the seconds counted from then.
- **Save** (shown with a profile) downloads the profile as a JSON file named
  `aurelia-profile-localhost-2026-12-06-1412.json` (the page's host and the
  local time). The file holds the profile and the page where recording started,
  even if the app navigates while recording, so it contains the page URL,
  component names and request URLs with their query strings. It holds no page
  values, so [Hide values of keys matching](#settings) does not apply. The panel then says "Saved <file name>".
- **Load** opens a file saved with Save and shows it like a recorded profile,
  with "Loaded from <file name> (saved 2026-12-06 14:12 from
  http://localhost:4173/users/1)." above the Activities and a **Close**
  button that goes back to the last recorded profile. Record also closes it.
  Load is disabled while recording. In a loaded profile **Select in
  Components**, **Open in Sources**, **Open in editor** and **Show in
  Timeline** are disabled ("Not available for a loaded profile"); **Copy
  URL** works. A wrong file keeps the shown profile and says "This file is
  not an Aurelia DevTools profile.", "This profile was saved by a newer
  version of the extension." or "This file is larger than 20 MB."
- **Clear** (Ctrl+L / Cmd+L) drops the shown profile. It is disabled while
  there is no profile and while recording. **Waterfall** and **Ranked** appear
  in the toolbar once there is a profile.
- **Activities** (left) lists what the app did, in time order, named after
  what started it: "Navigation to /users/1, 412 ms", "click → increment(),
  9.0 ms". An activity starts with the first thing recorded and ends when
  nothing has waited and nothing new happened for 100 ms; one open for 30 s
  is cut ("cut at 30 s"). When a long frame lasted longer than the
  activity itself, its row adds "302 ms frame" in the warning colour. After Stop the
  longest activity is selected.
  An activity that started while the Timeline recorded shows "Caused by
  click button.save" above the waterfall; the label shows that row in the
  Timeline (plain text in a loaded profile).
  Requests no hook started are listed last as "Other requests (3)", and
  slow clicks, key presses and taps as "Slow interactions (2)". Up/Down,
  Home and End move. Drag the divider between the Activities and the
  waterfall to resize the list; the width is remembered.
- **Slow interactions** lists every click, key press or tap during the
  recording that took 200 ms or more until the next paint, the same measure
  Chrome uses for Interaction to Next Paint. Each row, for example
  `click on button "Slow click"` followed by a muted "312 ms", has one bar in three parts: input
  delay (hatched, the time before the page started handling it), processing
  (solid, the event handlers) and presentation (light, until the next paint).
  Selected row then says what was clicked and in which component, how the
  time splits ("312 ms: input delay 4 ms, processing 300 ms, presentation
  8 ms"), which script ran longest in that frame ("Longest script: onSave
  (298 ms)") and which components the matching activity updated
  ("Updated: app, counter (2 times)"). **Show activity** selects that activity,
  **Select in Components** the component the clicked element is in, and
  **Open in Sources** opens the longest script; its tooltip names the file. The list needs Chrome's Event
  Timing; the longest script needs Long Animation Frames. Chrome often does
  not say which file an event handler came from; the line then names the
  handler, such as "BUTTON.onclick", and Open in Sources is not offered.
  This is always the case for handlers Aurelia binds, such as
  `click.trigger`; when an Aurelia event started the activity, the line
  names that event instead, such as "click → slowClick()". At most 100 interactions are kept, the longest. Saved
  profiles keep them.
- **Waterfall** shows the selected activity as a tree on one time axis: the
  navigation, each component's activate or deactivate, its hooks
  (`user-detail binding()`), router hooks (`user-detail loading()`), requests (`GET /users/1.json`),
  "user-card template compiled", "user-card rendered" and "<name> updates (3)".
  Each row's name ends with its duration in muted text ("12.3 ms"). Each row's bar is
  solid while it worked and hatched while it waited for a promise. Up/Down
  move, Right opens a row or goes to its first child, Left closes it or goes
  to its parent, Enter or a click selects. At most 1,000 rows are drawn;
  **Show 500 more** draws more.
- The bar above the waterfall turns each row type on or off
  (Navigation, Components, Hooks, Router hooks, Requests, Templates,
  Updates); it lists only the types the selected activity has, and the
  "Waiting" key only when a row waited. A type that is on is underlined in
  its colour, as on the Timeline. The keys ("Waiting", "Reading the body")
  sit after a divider and are not buttons; below 420 px they are hidden and
  the bar parts say the same on hover. The rows under a hidden one move up. **Zoom in**, **Zoom out**
  and **Fit** (or +, - and 0 in the waterfall) zoom the time axis around the
  selected row. Ctrl+wheel (Cmd+wheel on macOS) or a trackpad pinch zooms
  around the mouse pointer; the wheel alone scrolls. Drag across the ruler
  (the time axis above the rows) to zoom to that range: a band follows the
  pointer, and on release the range fills the waterfall (up to 64x) with its
  start at the left edge. Esc while dragging cancels; Fit shows the whole
  activity again. Below 420 px, Zoom out and Fit show only while zoomed in.
  The bars keep their place when you resize the panel.
- **Selected row**, directly under the waterfall, starts with the selected
  row's name as its heading, then the rest of its first line in grey, then
  its actions, for example `user-detail` over `loading() · 212 ms · own
  4.1 ms · waiting 208 ms`. "started 1 request" appears only for requests no
  "waits for" line already names. A hook row then lists each request it started that was still open while it waited,
  longest first, as `waits for GET /users/1.json (177 ms)` (at most three,
  then "and 1 more"); a request only "probably started" by the hook is not
  listed. The component's activation repeats the longest one, as
  `loading() waits for GET /users/1.json`. Hook and
  component rows have **Select in Components**, **Open in Sources** and
  **Open in editor** (a hook row opens the hook function); the two Open
  buttons sit together at the right end. A request row says
  who started it, shows the full URL with **Copy URL** and its connect,
  waiting-for-server and download times, and `read 12 ms` when the app read
  its body. A component's update row lists its bindings under the summary,
  longest first, as `value → text · 1 time · 0.1 ms` (expression, target,
  updates, time): at most ten, then "and 2 more". Saved profiles keep these
  lines; a profile saved before shows the summary only. For a component that is no longer
  on the page the buttons are disabled. Below 480 px its lines wrap instead
  of being cut.
- **Long frames**, under the selected row, lists up to five long animation
  frames (Chrome's frames of 50 ms or more) that overlap the selected
  activity, longest first, as `302 ms frame · Longest script: busyScript
  (300 ms)`, with **Open in Sources** and **Open in editor** at the right
  end. Hover the line for how long the frame blocked input and the
  script's file. A handler Aurelia binds is named by the Aurelia event, as
  in Slow interactions. A frame Chrome names no script for says "no script
  attribution"; a script without a file (a handler Aurelia binds, such as
  `click.trigger`) has no Open buttons. The recording keeps the 200 longest
  frames, and saved profiles keep them too. It needs Long Animation Frames.
- **Show in Timeline** in the detail opens the Timeline at the row nearest to
  the selected navigation row, or else to the start of the selected
  activity. The Timeline must have been recording at that time.
- **Ranked** lists the activity's components by own time plus update time,
  with **Own time**, **Waiting** and **Requests** columns. A row's
  description adds "waits for 2 requests" when its hooks waited for requests
  they started. A row's own time adds up all of the component's rows in the
  activity (template compile, render, hooks), so selecting it first shows that
  same number, "own 0.6 ms in this activity", then its activation line with
  the activation's own time.
  - **Group by component**, a toggle in the toolbar while Ranked is shown
    (remembered), adds up all instances of each
    component in one row with a **Count** column: own time, update time and
    requests are summed, and waiting counts time when several instances waited
    at once only once. Selecting a grouped row says, for example, "24
    instances of user-card in this activity."; **Show instances** releases
    the toggle and lists only those instances (not `user-card-list`); edit the
    filter text to match parts of names again.
  - **Filter components**, in the main toolbar, keeps the rows whose name
    contains the text (case does not matter, `.*` for a regular expression),
    grouped or not, and stays when you select another activity. In the
    Waterfall it keeps the matching rows and the rows above them. Ctrl/Cmd+F
    or / focuses it; Escape empties it and a second Escape moves to the list.
    With no match the Ranked list says "No component matches "<text>"."
    Loaded profiles work the same; the Compare table is not filtered.

Own time is the time a row worked, before it started waiting, minus its
child rows; a component row keeps its own hooks, compile and render in its own
time and its details also show "Aurelia" time, its own time without
them. Waiting time runs from the hook returning its promise to the promise
settling, so other work the page did meanwhile counts as waiting. Binding
updates of a component that run inside its own activation or hooks count once,
in its Updates and not in its own time; the row's details then say "updates
inside 1.2 ms". Profiles saved by an earlier version of the extension have no such time and
keep their old own time. The Profiler does not record anything before you press Record or Reload and
profile.

**Open a profile without an app.** A saved profile opens on any page, also
one without Aurelia. On the panel's notices "No Aurelia app on this page yet"
and "No Aurelia application detected", **Open a saved profile** opens a file
with the same checks and messages as Load; a wrong file's message appears
under the button. The panel then shows only the Profiler tab with the
"Loaded from …" line and a toolbar of Load, Compare… and **Close profile**.
Record, Reload and profile, Save and Clear are not shown, because they need an
app. Close profile goes back to the notice. If an app starts meanwhile, all
tabs appear and the Profiler keeps showing the file until you close it. The
Elements pane has no such button.

**Compare two profiles.** With a profile shown, **Compare…** (after Load)
opens a file saved with Save, with the same checks and messages as Load. The
file is "Before" and the shown profile is "After". The tab then says
"Comparing with <file name> (saved 2026-12-06 14:12 from
http://localhost:4173/users/1)." with a **Close comparison** button, and the
waterfall of the selected activity is replaced by a **Differences** table.
**Compared with** picks the activity of the file to compare with: by default
the first one with the same trigger text ("Navigation to /users/1"), else the
one at the same position, else "No matching activity". The table has one row
per component and step (a hook, a request, an activation) with the summed
time on each side: **Component**, **Step**, **Before**, **After** and
**Change**, largest change first. A step on one side only shows "–" on the
other. A step without a component, such as a request, leaves Component blank. Changes read "+12.3 ms" (slower, in red) or "−4.0 ms" (faster); the colour
marks only changes of at least 1 ms and 10% of Before, so jitter stays
uncoloured. A time that rounds to 0.0 reads "<0.1 ms", here and in the
rest of the Profiler, a measured 0 included (Chrome rounds timings to 0.1 ms
on most pages); only the ruler starts at "0 ms". After
200 rows the table says "and 12 more". Step names the step only, without
repeating the component. Rows whose change rounds to 0 ms fold into one
muted last row, "5 unchanged". Selecting another activity compares it with its own match.
Close comparison, Load, Record, Reload and profile and Clear end the
comparison. The Ranked list and the Differences table have resizable columns
and a **Columns** menu, and the waterfall a resizable name column (see
[Columns](#columns)). Two runs of the same click differ by a few ms of noise, so look
at the top rows first.

**What is measured.** While recording, the Profiler times every custom
element `activate` and `deactivate`, its lifecycle hooks (`binding`, `bound`,
`attaching`, `attached`, `detaching`, `unbinding`), its router hooks
(`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`), template compiles,
renders, navigations and binding updates. To time the hooks, the Profiler
wraps them on your component classes while it records and puts the originals
back at Stop, so `binding.toString()` shows the wrapper during a recording;
**Open in Sources** still opens your code. A hook written as an instance
field (`binding = async () => …`) is not wrapped: its time is part of the
activation's own time.

**Requests.** While recording, the Profiler also records every `fetch` call,
every `XMLHttpRequest` and every `HttpClient.fetch` call from
`@aurelia/fetch-client`, with method, path, status and time. A request that
a component hook started directly is "started in" that hook. A request that
starts after an `await`, while exactly one hook was waiting, is "probably
started by" that hook: it is a guess, because the browser does not say who
started a request. The time comes from the browser's Resource Timing, split
into connecting, waiting for the server and download; a request to another
origin that does not send `Timing-Allow-Origin` shows its total time only
("The server hides timing details"). When no timing entry was found, the
time runs until the response headers arrived; a request waits up to 5 s
after its response for that entry. When the app reads the
response body (`json()`, `text()`, `arrayBuffer()`, `blob()` or
`formData()` on a recorded `fetch` or `HttpClient` response), the request
ends at the end of that read: its bar gets a lighter **Reading the body**
part at the end (with a key after the row types, next to Waiting), and the activity stays open
until the read is done, up to the 30 s cut. A read that ends after its
activity closed is not added. `XMLHttpRequest` bodies and `response.body`
stream readers are not timed. Requests no hook started
(polling, for example) do not start an activity and are listed as "Other
requests". While recording, `window.fetch`, `XMLHttpRequest` and the body
read methods of `Response.prototype` are wrapped, so `fetch.toString()` shows the wrapper; Stop puts the originals back. An
app that resolved its `HttpClient` during a recording keeps the wrapper,
which then does nothing.

## Memory tab

The Memory tab counts what the app keeps in memory, so you can see what
grows while you use it. It sits after the Profiler.

The toolbar reads **Record creations** (Ctrl/Cmd+E), **Clear** (Ctrl/Cmd+L,
clears the snapshots and the creation graph), **Take snapshot**, **Collect
garbage** and **Check for leaks**. It is hidden while Check for leaks is open.
Check for leaks is off while creations record; its tooltip says "Stop
recording creations first".

Press **Take snapshot**, use the app, then press **Take snapshot** again.
Each snapshot adds a column (at most 10; the oldest goes first), and the
last column, **Change**, compares the last two snapshots: `+1`, `−3`,
or `–` when the values are equal or a value is unknown. Rows with `–` are
greyed out, so the rows that changed stand out.

A line above the table answers the first question in plain words. After
the first snapshot it says what is on the page, for example "On the page: 32
components, 212 bindings. Most used: user-card (3 instances), counter (2 instances), …"; a name used once shows without a count. After
the next one it says what changed and which components came or went, for
example "Since snapshot 1: +1 component (user-card +1), +12 bindings.", or
"Nothing changed since snapshot 1." Each component name in the line is a
link that opens Components with that name searched. The rows are:

| Row | What is counted |
| --- | --- |
| Components | Custom elements that are active now |
| Views | Views of `if`, `repeat`, `with` and other template controllers that are active now |
| Bindings | Bindings of those components and views |
| Message subscribers | Event aggregator subscriptions (channels and message classes) |
| Signal subscribers | Bindings listening to a `& signal` |
| DOM nodes | Elements under the app hosts, shadow roots included |
| Window and document listeners | Event listeners on `window` and `document`, without the extension's own |
| Page memory | Only on cross-origin isolated pages: the page's memory as Chrome measured it |

The counts are exact: the tab walks the component tree once and reads the
event aggregator and signaler the app already created. Counting creates
nothing and changes nothing. Listener counts need real DevTools
(`getEventListeners`); elsewhere they show `–`. **Measure** can be made
wider and **Change** hidden from the **Columns** button at the right end of the header row (see
[Columns](#columns)).

**Collect garbage** runs a full garbage collection, so that what the app
dropped is gone before the next snapshot. It may print an empty list in the
Console: that is the DevTools command (`queryObjects`) the button uses.

**Page memory** is only reported on cross-origin isolated pages, where Chrome
can measure it (`performance.measureUserAgentSpecificMemory`). Chrome
measures at its next garbage collection, which can take up to 20 s; the tab
shows "Measuring…" and runs one garbage collection to speed it up. Every
snapshot still measuring gets the same answer, since Chrome measures the whole
page. **Clear** waits until the snapshot being taken is done. On other
pages there is no such row and no text about it; for heap size use Chrome's
**Memory** panel. The tab never shows `performance.memory`, which is rounded and updated
too rarely to compare.

On Aurelia 1 the tab shows the same rows: it walks the bound controllers
from the app root, and reads `aurelia-event-aggregator` and the
`BindingSignaler` (counted as 0 until a `& signal` binding has created it).
Below 480 px the table shows only the last two snapshots and Change.

### Check for leaks

**Check for leaks** (Aurelia 1 and 2) finds components that the app removed
but that stay in memory. It replaces the table with three steps:

1. Go to the page you want to start from, for example Home, and press
   **Start**.
2. Open the view you want to check and come back. This first round trip fills
   Aurelia's caches, so it does not count. Press **Next**.
3. Do the same round trip once more and press **Check**.

**Cancel** at any step ends the check. Check first makes Chrome collect
garbage: it allocates short-lived memory in the page for a moment (a few
hundred milliseconds), because the DevTools command `queryObjects` alone
leaves removed components in memory. Then it runs `queryObjects` (the Console
may show an empty list) and lists each component the second
round trip removed that is still in memory after garbage collection, for
example "leaky-panel" ("leaky-panel (2 instances)" for more than one), with the reasons it found:

- Still listening on window for "resize" (added in attached())
- Message subscription to "user:changed" was not disposed (added in binding())
- Interval still running (started in attached())
- Still listening to signal "refresh" (added in bound())
- Selected in the Elements panel ($0). Select another element to free it.
- 3 bindings are still bound
- Still referenced from window.pageCache.pages[0]

A reason names the lifecycle hook that added the listener, subscription or
interval; something added in a constructor or an arrow-function hook gives no
reason. "Still referenced from" is the first path the extension finds from
the page's own `window` properties or the app's services (for example
`service UserStore.pages.get("home")`); it does not look into closures.
Without any reason the row says how to find the holder in Chrome's **Memory**
panel: take a heap snapshot, type the class name it gives (for example
`HomePage`) into the Class filter, select a row and read **Retainers**; the
first entry that is not Aurelia's keeps it. Each row has **Log to console**,
**Open in Sources** and **Open in editor** (the class), and Log to console logs a weak reference (`WeakRef`), so logging
does not keep the component in memory.

Under the rows, the counts that grew on the second round trip are listed, for
example "Message subscribers: 9 → 10 on the second round trip." A count that a
reason above already explains is left out: Components while a leak is listed,
listeners for "Still listening on", message subscribers for a subscription,
signal subscribers for a signal and bindings for "bindings are still bound".
Views and DOM nodes always show. **Kept for
reuse by Aurelia** lists removed components that Aurelia still holds on
purpose, such as cached `if` views; they are not leaks. Objects you logged to
the Console or selected in Elements stay in memory until you clear the
Console or select another element, so they can show up as leaks. The
extension itself keeps no removed component: the Messages log holds message
payloads weakly, so a router navigation message does not keep its pages, and
the values you inspected or expanded of a removed component are let go when
the check collects garbage. During the second round trip the extension does
not read a removed component, so one you still have selected shows as no
longer on the page until you press **Check** or **Cancel**. `@aurelia/fetch-client` keeps the container of the
first component that resolved `IHttpClient`, so that one component always
shows as still in memory; this is how the framework works, not a leak in your
app. On Aurelia 1 and Aurelia 2, Chrome sometimes keeps a removed component
past the check's garbage collection although nothing holds it, so it shows
with "No reason the extension can see". Press **Start again** and repeat the
round trips to confirm.

On Aurelia 1 a component counts as removed once it is unbound, and reasons
name the hooks `bind`, `attached`, `detached` and `unbind` ("added in
bind()"). Kept for reuse are the components of a view that a bound `if` or
`else` caches (`cache` on, the default). Something added in a router hook
(`canActivate`, `activate`, `canDeactivate`, `deactivate`) is named after
that hook ("added in activate()"), also when the hook ran before the
component was created.

Where the extension cannot collect garbage, step 3 asks you to press
**Collect garbage** in Chrome's Memory panel first, and rows read "still in
memory 12 s after removal". **Start again** runs a new check; **Close** brings
the table back.

### Where objects are created

**Record creations** (Aurelia 1 and 2) shows which code makes the app create
so many components, views, bindings and subscriptions. Press it, use the app,
then press **Stop** (the same button, as in Timeline and Profiler). Until
the first recording the section reads "Record creations to see where Aurelia creates components, views, bindings and subscriptions, with their stacks. Recording slows the page until Stop. For the whole JavaScript heap, use Chrome's Memory panel." in place of the graph.
The section folds away from its header; **Record creations** opens it again.

While it records, the status bar counts every creation per kind ("Recording…
3 components, 3 views, 24 bindings and 39 subscriptions created."). The hook keeps the JavaScript stack of every
creation, which slows the page while it records; recording stops keeping
stacks at 2000 different stacks or 20 000 creations, and the totals then add
"…, 20,000 with stacks". Stop draws those stacks as a flame graph:

- The outermost frame is on top; each row below is a call it made. A frame's
  width is the share of recorded creations that went through it, and its
  colour shows the kind most of them were.
- **All**, **Components**, **Views**, **Bindings** and **Subscriptions** are
  one choice (like Waterfall and Ranked) and count only that kind, and each says how many were created ("Views 4"), or how many
  kept a stack of how many were created once the limit was hit ("Views 1 of 4").
  A kind with no stack says "No views created while recording." or, at the
  limit, "4 views created, no stacks kept: recording hit its limit." A kind whose creation point the hook did not find in
  this app is greyed with the title "Not found in this app".
- **Hide framework frames** (on by default) leaves out frames from Aurelia's
  packages and `node_modules`, so your own code lines up. After Stop the
  extension reads the page's source maps once, so it also finds Aurelia's
  frames inside a production bundle or a Vite dependency chunk, and frames of
  an Aurelia checkout linked from `…/aurelia…/packages/<name>/`. Without a source
  map, a bundle's frames count as your code.
- A stack with no frame of your code, such as an Aurelia 1 `repeat` that
  renders in a microtask, is drawn as one cell **Framework (templating)**
  (or router, binding, DI), named after the innermost frame whose package is
  known; plain **Framework** when no frame names a known package.
- A frame too narrow for its name shows no text; hover it for the name.
- Hover a frame for its name, file, count, share and creator. Click it, or
  move with the arrow keys (Down to the widest call it made, Up to its caller,
  Left and Right along the row). The row above the graph names the creator,
  "created by App.addUser() (app.ts:42)": the innermost frame of your code in
  the heaviest stack through that frame, or "created by the framework
  (templating)". When that is the selected frame itself, the line is left out. **Sources** opens that line; **Editor** shows only on frames
  of your code. A **Framework** cell has neither.
- Frames under half a percent are merged into one "…" frame, and the graph
  stops at 2000 frames.

It is not the whole JavaScript heap: for that use Chrome's **Memory** panel,
**Allocation sampling**. The hook keeps at most 2000 different stacks, 20 000
stacked creations and 32 frames per stack; at the limit it stops keeping
stacks and says "Stacks stopped at the limit; totals are still exact." Recording costs
nothing until you start it, and Stop removes every patch. A page reload stops
the recording ("Recording stopped: page reloaded").

On Aurelia 1 the bindings of a view are counted when the view is created,
with the view's stack, since `aurelia-templating` creates them there.
Aurelia 1 renders a `repeat` change in a microtask, so its stacks start in
the framework, not in the method that changed the array.

## Router tab

The Router tab shows `@aurelia/router` state (Aurelia 2) and `aurelia-router`
state (Aurelia 1). With several apps in one page it shows the first app
that has a router.

- The Navigate row starts with the current path, followed by "navigating"
  while a navigation runs. Hover the path to read the URL (only when it
  differs from the path, for example with a query) and the title; click it to
  select the current route in the tree.
- **Navigate**: type a path (for example `/users/2`) and press Enter or
  **Go**. A cancelled or failed navigation shows a message under the field;
  if the page lost its router meanwhile, it says "This page has no router.".
  **Check match** (or Shift+Enter in the field) shows which route the path matches,
  without navigating: "Matches users/:id · id = 2 · query tab = info",
  "Redirects to /users/1" or "No route matches /foo"; when the page cannot
  answer it says "Could not check …". A path into a child
  route names every level, on Aurelia 1 and Aurelia 2: "Matches
  reports/:quarter · quarter = q1". Child routes can only be asked while
  their parent route is open, so from another page the line reads "Matches
  reports · open reports to check q1"; a route without child routes says
  "Matches about · x is ignored: about has no child routes" on Aurelia 1
  and "Matches about · no route in about matches x" on Aurelia 2, whose
  router fails that navigation. If a child route
  cannot check its part of the path, the line says why. The deepest matched
  route is selected in Routes.
  **Use in Navigate** in the route detail (or Alt+Enter or a double-click on a route)
  copies the selected route's path into the field without navigating.
- **Routes** shows the configured route tree, each route by its full path
  (`users/:id/posts`), the path you would type into Navigate. Active routes are marked, and
  the deepest active route is selected after each navigation unless you chose
  one. A single click only selects a route; it never navigates the page.
  Rows are marked `lazy` for routes whose component is imported on demand,
  `(not loaded)` while that import has not run, and `→ <target>` for
  redirect routes. On Aurelia 1 the root row shows the component whose
  `configureRouter` set up the app router, usually `app`.
- **Find route** (Ctrl/Cmd+F or / from anywhere in the tab) filters the tree by
  path, component name and the row markers. While it has text the status bar
  shows the number of matches and the toolbar the **Previous match** / **Next match** buttons.
  Enter and Shift+Enter, or the **Next match** and **Previous match** buttons,
  select the next or previous match and wrap at the ends; the count then shows
  "2 of 5", and a screen reader hears "Match 2 of 5: <route>". Escape clears the search, a second Escape moves focus to
  the tree.
- **Refresh routes** (in the status bar on Routes; not on History) re-reads
  the route tree and the current route and says "Routes reloaded". History
  keeps its rows.
- The detail shows the **Route** (Path only when it differs from the
  detail's name, Final path only when it differs from the path, Component, Title only when it differs from the name),
  **Config** (only the settings that differ from the router's defaults, and
  `id`, `redirectTo` and `fallback` when set; Aurelia 2 defaults are
  `viewport` default, `transitionPlan` replace, `caseSensitive` false and
  `nav` true, Aurelia 1 ones the same with `transitionPlan` no-change and
  `nav` false; `transitionPlan` shows only when the route sets it, so an app-wide plan in the router options is not repeated on every route; with nothing to list Config is not shown), **Hooks**, and the route's
  params, query params and data, each only when it has entries and all
  without quotes. **Hooks** lists the router hooks that run
  for the route (`canLoad`, `loading`, `loaded`, `canUnload`,
  `unloading`), from the component and from `@lifecycleHooks` classes,
  which are marked `(lifecycle)`. Hooks of a lazy route are known only after
  it loads. For a route that has never rendered, `@lifecycleHooks` that its
  own component registers are not listed.
- **Open in Sources** (Alt+O) opens the route's component class in Sources;
  the button on a hook row opens that hook; it shows while you hover the row
  or it has the focus, and stays in the Tab order. It is unavailable for a lazy
  route that has not loaded and for redirect routes. The tab never loads a
  lazy route to read it. **Open in editor** next to it opens the component
  class in your editor (see [Open in editor](#open-in-editor)). A
  `fallback` function in Config has its own **Open in Sources**.
- **Select in Components** (Alt+C) selects the route's component in the
  Components tab. It is disabled for routes that are not active.
- The Components inspector's **Show in Router** (in its Route section) opens
  this tab with the inspected component's route selected and focused.
- **History** lists the navigations since the panel attached, one row per
  navigation, under a header with **Time**, **Path** and **Details**. Time
  and Details can be resized and hidden (see [Columns](#columns)). A
  running navigation reads "Navigating…"; when it ends the same row shows
  where it went and, in Details, the duration, "redirected from /old-users"
  when a redirect route moved it, and what started it: "8 ms · redirected
  from /old-users · by link or code" ("by back or forward" for Back or
  Forward); hover a cut-off Details to read all of it. A cancelled navigation says "cancelled", a failed one
  "failed: <message>". The clear button empties
  the list. Selecting a row shows the route that navigation went to: the
  active route, or for an older navigation the route its path matches now
  (no navigation happens), the home route for a "/" row; with no match a screen reader hears "No route
  matches this navigation now.". A Timeline navigation row's **Show in Router** opens History with
  the same navigation marked and focused; if History no longer has it, Routes
  selects the route its path matches, or the current route with "This
  navigation is no longer in the Router history. Showing the current route." A
  full page load (a reload or a typed URL) adds a row with the path the app
  settled on and "Page loaded" in Details ("Page loaded · redirected from
  /old-users" when a redirect route moved it). The router finishes this first navigation
  before DevTools can listen, so it is captured at page start and shown when
  the panel connects.
- When the inspected tab goes to a page of another origin (another app), the
  tab forgets the picked route, the Navigate text, the last result and
  History, and reads the new app's routes, once more when the new app has
  started. A reload of the same app keeps them.

The tab updates itself after every navigation. A page without a router has no
Router tab. Navigations also appear in the Timeline Navigation
layer when it is recording.

On Aurelia 1 the tree lists the configured routes of the app router (and of
the child router of the active route) with the module as component, and
History reads `router:navigation:processing`, `success`, `canceled` and
`error` into one row per navigation, as on Aurelia 2. A redirect route shows
`→ <target>`. **Hooks** on the root row lists the app router's pipeline steps
(`authorize`, `preActivate`, `preRender`, `postRender`), marked
`(pipeline)`; on the active route it lists the `canActivate`, `activate`,
`canDeactivate` and `deactivate` its view-model implements. Active routes
know their component, so Select in Components and the inspector's Show in
Router work as on Aurelia 2. Aurelia 1 keeps
only the active route's component, so another route says "Hooks are shown
while this route is active." and Open in Sources opens only the active
route's class, its hooks and the steps' `run`; on the root row it opens
the class of the component that configured the router (`app`). Navigate calls
`router.navigate`.

## Store tab

The Store tab shows `@aurelia/state` stores (Aurelia 2) and the `aurelia-store`
store (Aurelia 1).

- With more than one store, a **Store** select picks the store. With one store
  there is nothing to pick and no store name is shown. After a reload or
  navigation the select stays on the store you chose when the new page has a
  store of that name.
- The action log lists every action dispatched since DevTools attached, with
  its index and time with milliseconds (`23:59:52.734`, like the Timeline). The newest action is on top and the initial state
  (`@init`) at the bottom; Down moves to older rows, Home selects the newest. The right pane shows the state after the selected
  action, in this order: Changes, the action's payload (open), Dispatched
  from and the state. The payload leaves out the `type` (or name) the row
  already shows, and is not shown when nothing else is left. The current row holds the page's current state; after a
  jump it is marked **current**. With only `@init` the log says "Only the initial state
  so far. Actions the app dispatches appear here."
- The log has a header with **#**, **Action**, **Changes** and **Time**; #,
  Changes and Time can be resized and hidden (see [Columns](#columns)).
- An array with more than 100 items in the state opens into the same groups as
  in the inspector (`[0 … 99]`, `[100 … 199]`, …), so every item can be
  reached. Open groups stay open when you select another row.
- **Find in state** (the field above the state) finds keys and text, number,
  `true`/`false` and `null` values that contain what you type, ignoring case.
  The state then shows only the matching rows and the rows above them, opened
  (also the groups that hold a match), with the match marked. A row whose key
  matches keeps all its rows below it; those without a match stay closed. A line under
  the field says how many rows match ("1 match", "12 matches"), "Showing the
  first 200 matches." when there are more, or "No key or value matches
  "zzz"." Escape empties the field and brings back the rows you had open
  before. The field keeps its text when you select another row.
- From 100 KB the status bar gives the size of the selected state as JSON
  (what the 1 MB limit measures), for example "State 1.2 MB", and its tooltip
  the three largest top-level keys: "Largest: entities 812 KB, users 120 KB,
  ui 3 KB" (an object state only). Sizes are whole KB below 1 MB and MB with
  one decimal above. A smaller state shows no size, nor does a state that was
  not kept.
- **Pin in log** (in a state row's **More actions** menu) keeps one value in
  view: the log then gets a column named after the path (hover its header for
  "Value of cart.total after each action"), and each row shows in it, in muted
  text, that path's value after its action, for example `42`. A row shows "–" when the path did not exist
  in that state, and "not kept" when its state was dropped before you pinned
  (see the 8 MB note below); hovering the value shows it in full (up to 80
  characters). The toolbar shows **Pinned** and the path; its close icon (**Unpin**) unpins.
  Each store has one pin; pinning another row replaces it. The pin is kept per
  site and store, so it comes back when you open DevTools again. The page reads
  the value at each dispatch only while a path is pinned.
- **Changes** above the state lists what the selected action changed:
  `+ items[2]` (added), `− user.token` (removed), `~ count 1 → 2` (changed).
  Each row's Changes column shows how many state paths its action changed
  ("3"; hover it for "3 state paths changed").
- **Jump to state** (button, Enter or double-click on a row) sets the page to
  that row's state. To go back to the initial state, select the `@init` row and
  use Jump to state. Rows after the current one stay, so you can jump forward
  again.
- **Edit a value**: on the current row, text, number, `true`/`false` and
  `null` values in the state can be edited like in the inspector (click the
  value, or Enter). The page's store gets the new state and the log gets an
  `@edit <path>` row (for example `@edit user.name`) that becomes current and
  shows the path and value as its payload; the tab says "Page state changed:
  user.name". To undo it, select the row before it and use Jump to state.
  Objects and arrays cannot be edited here, and items or properties cannot be
  added or deleted; use Import… for that. Past rows are read-only: hovering a
  string, number, boolean or null value shows it in full with "Jump to this row
  to edit its state." below. Editing needs time travel, and a state over 1 MB
  is not editable.
- **Show in Timeline** opens the Timeline tab at the row nearest to the
  selected action's time, usually the click that dispatched it. The Timeline
  must have been recording: with no row within one second it says "The
  Timeline has no events from this moment. Record in the Timeline, then
  dispatch again." `@init` has no moment, so it has no such button.
- **Dispatched from** (above Find in state) lists the code that dispatched
  the selected action, with the first app frame on top. Each frame has a
  Sources link and an **Editor** button. It needs
  [Record where actions and messages come from](#record-where-actions-and-messages-come-from)
  in Settings. Without a stack the section stays collapsed with one line in
  its header: "Origin not recorded" with **Record origins** while the setting
  is off (it turns the setting on in place: "Origin not recorded · Dispatch
  again to record it"), "Origin not recorded · recorded before the setting was
  on" for older actions, and "Dispatched from the Store tab" for the tab's own
  **Dispatch…**.
- **Caused by** (after Dispatched from) appears while the Timeline records:
  "Caused by click button.add" names the event that led to the action, with
  " ← click …" when that event ran inside another handler. The label shows
  the causing row in the Timeline tab, or the moment of the action when the
  buffer has dropped the row. Actions the tab writes itself (`@init`,
  `@attached`, Import, edits) have no cause. Aurelia 1 and 2.
- **Clear** (Clear action log, Ctrl/Cmd+L) only clears the tab. It is
  disabled while the log holds only the initial state.
- **Preserve log** (after Clear, off by default) keeps the log when the
  page reloads or navigates: the earlier rows stay below a row "Page
  reloaded at 14:03:21" and the new page's actions follow above it. Earlier
  rows are read only ("From before the reload"): they show their action,
  changes, pinned value and any state the tab already had, but Jump to state
  is disabled, and a state the tab never had reads "State not kept (page
  reloaded)". Kept rows count toward the
  [Timeline buffer size](#settings), oldest first, and **Clear** empties
  them too. The checkbox is remembered; the kept rows are only in DevTools' memory
  and are lost when DevTools closes.
- **Refresh store state** (in the status bar) re-reads the store and
  says how many actions the log has, on `@aurelia/state` and `aurelia-store`.
  The picker, the actions and the filter share one toolbar row; below
  480px the filter takes a line of its own.
- **Filter actions** shows only the rows whose label matches (`.*` for a
  regular expression, as in the Timeline). The filter changes what is shown, not what is recorded; the first
  row always stays. When the filter hides every action, `@init` stays and the
  log says `No actions match "zzz".` with a **Clear filter** button.
- A long log (more than 300 rows) puts only the rows in view on the page, so
  DevTools' own Find (Ctrl+F) finds only those; use **Filter actions** to find
  any row.
- **Dispatch…** opens an editor for an action: on `@aurelia/state` the action
  as JSON (`{ "type": "increment" }`), on `aurelia-store` a registered action
  and its arguments as a JSON array (`["Buy milk"]`). Ctrl/Cmd+Enter
  dispatches, Escape cancels. The action appears in the log like any other.
- **Pause** (after Dispatch…) stops recording actions in the page: while
  paused the page copies and compares nothing, and no rows appear. The button
  then reads **Resume**. A page load records again. Closing DevTools stops
  recording; opening the tab again resumes it unless you paused.
- The state pane's toolbar has **Jump to state** and **Show in Timeline**;
  **More actions** (the "…" button) holds **Export**, **Copy as test** and
  **Import…**.
- **Export** downloads the shown state as `<store>-state.json`, with the values
  of keys matching [Hide values of keys matching](#settings) (by default
  `token`, `password` and similar) written as `"[hidden]"`. **Import…**
  opens the shown state as JSON; edit it and **Apply** (Ctrl/Cmd+Enter) to set
  it as the page's state. The log gets an `@import` row.
- **Copy as test** (in More actions, after Export) copies a test body for the selected action:
  a comment with the store, the action number and its name, the state before,
  the action and the state after as JSON, and one assertion. On
  `@aurelia/state` it reads `expect(handler(before, action)).toEqual(after);`
  (rename `handler` to your action handler); on `aurelia-store`
  `expect(await addTodo(before, "Todo 2")).toEqual(after);`. There are no
  imports, so it fits Jest, Vitest and bun test, and secret keys are hidden as
  in Export. Text over 1 MB is cut with a last line `// cut at 1 MB`. The
  button is off, with the title "The state before or after this action was
  not kept", when either state was dropped or the row is from before a reload;
  `@init` has none.

Notes:

- Time travel and Import restore a JSON copy of the state, like Redux
  DevTools: class instances, Maps and other non-JSON values come back as plain
  data. Import needs time travel, so it is off when time travel is.
- Actions dispatched before DevTools attached are not recorded. The log then
  starts with an `@attached` row holding the state at that moment. To record
  them, reload the page or use **Reload and record** in the Timeline.
- Time travel needs the extension's early page hook. On a page where it did
  not run (for example a tab opened before the extension was installed), the
  tab says "The extension was not active when this page loaded, so new
  actions are not shown and time travel is off." with **Reload page**.
- A row "N actions not recorded" marks a gap in the store's action numbers;
  N counts store actions only. Such rows go with the oldest actions when the
  log is cut.
- The log keeps as many actions as the Timeline buffer size.
- The tab holds the state of the newest 50 actions; an older action reads its
  state from the page when you select it.
- Each store keeps at most 8 MB of states. Past that, the oldest states (never
  the initial one) are dropped; their rows stay, the state pane says "State not
  kept: the Store tab keeps at most 8 MB of states and drops the oldest first."
  and Jump to state is disabled.
- States over 1 MB are not compared: the row shows no change count and Changes
  says "Too large to compare (over 1 MB)."
- A Redux DevTools extension on the same page keeps working.
- An app without `@aurelia/state` (or `aurelia-store` on Aurelia 1) shows "No
  store found".
- On Aurelia 1 the actions are the registered action names, with their
  arguments as `params`; a pipe of actions is one row named `a->b`. Time travel uses the connection `aurelia-store` makes
  to the Redux DevTools global, so it is off when the store sets
  `devToolsOptions: { disable: true }`.

## i18n tab

The **i18n** tab appears when the page registers `@aurelia/i18n` (Aurelia 2)
or `aurelia-i18n` (Aurelia 1). Its page code is loaded into the page only the
first time you open the tab, so a page where you never open it pays nothing.
The tab has three views, **Keys** (shown first), **Missing** and **Config**.
**Locale** in the toolbar lists the locales (`supportedLngs`, else the loaded
ones) and switches the app to the one you pick ("Switch the app to this
locale"). **Refresh i18n data** is in the status bar.

### Keys

- One row per key in the loaded locales, with Key, Namespace (only with two
  or more namespaces) and one column per locale. A cell reads "untranslated" where that locale lacks a key another
  locale has, and "missing" in every locale for a key the page uses that no
  locale has; both are red. Values are cut at 120 characters.
- **Filter keys**, **Namespace** (shown with more than one namespace) and
  the **Untranslated only** chip (keys the active locale lacks) narrow the
  list. The page does the filtering, so it also finds keys past the first
  5,000.
- The list is one Tab stop: Up and Down, Home and End move the selection.
- At most 5,000 keys are listed; the footer then adds "and N more". The footer
  reads "4 keys · 2 locales · 1 untranslated in de · 1 missing everywhere"
  (the untranslated item only when there are some), and while a filter is on
  the match count, such as "1 match", which screen readers announce.
- Select a key to see it as the detail's header, its value per locale, a
  line only when another locale or the key itself answers for the active one
  ("de falls back to en" or "de shows the key") and the collapsible **Used on page** section with its count: each
  element that uses the key, such as `input.forms-name [title]`, with
  **Reveal in Elements**. On Aurelia 2 the panel reads literal keys
  (`t="key"`); a key bound through an expression shows "(expression)" when
  its current value names the key. On Aurelia 1 it reads the `t` and `i18n`
  attributes (or the configured ones).
- Below about 520 px the table keeps Key and the active locale and adds
  "Untranslated in", and the detail moves under the list.
- Drag a header edge to resize a column, or hide one (a locale too) from the
  **Columns** button at the right end of the header row or a right-click on
  the header; see
  [Columns](#columns). Widths and hidden columns are kept after you close
  DevTools.

### Missing

- **Record** starts recording the keys the app asks for that are missing
  ("missing": no locale in the chain has them) or answered by another locale
  ("fell back to en"). Each key, namespace and locale is listed once in a table
  (Key, Namespace, Locale, Kind, Count), up to 200, then "and N more" ("and at
  least 1000 more" past that). The table updates every second while recording.
  Its columns resize and hide like the Keys table's.
- Text already on the page was translated before you pressed Record:
  **Re-translate page** sets the current locale again, so every translation on
  the page runs once more and is seen.
- **Stop** ends the recording and keeps the table; **Clear** empties it. Stop,
  a reload and closing DevTools leave the app's `tr` exactly as it was; only
  while recording does each translation cost one extra lookup. One recording
  runs per page.
- The footer reads "2 keys recorded · not recording". Calls to `i18next.t`
  that bypass the Aurelia i18n service are not seen.
- Locale changes are not listed here: while the Timeline records with its
  **Plugins** chip on, each one is a "Locale en → de" row there (see
  [Timeline tab](#timeline-tab)).

### Config

Language, Resolved chain, Fallback, Supported locales, Namespaces, Default
namespace, Key separator, Namespace separator, Save missing, Skip missing keys
and Loaded (the locales and namespaces in the store), with "not set" for an
option the app leaves out.

## Validation tab

The **Validation** tab appears when the page registers `@aurelia/validation`
(Aurelia 2) or `aurelia-validation` (Aurelia 1). Like the i18n tab, its page
code is loaded into the page only the first time you open the tab. The tab
has no toolbar; **Refresh validation data** is in the status bar.

- The list on the left has one row per validation controller held by a
  component view-model, as "<component> › <property>" (for example
  `forms-page › validation`), with its Fields and Errors counts. The first
  controller is selected. The list is one Tab stop: Up and Down, Home and End
  move the selection. The footer reads "1 controller · 1 field · 1 error".
  A read lists at most 200 controllers and 500 fields; the footer then adds
  "and N more".
- With no controller the tab reads "No validation controller on this page."
  and names how a component creates one:
  `newInstanceForScope(IValidationController)` on Aurelia 2,
  `NewInstance.of(ValidationController)` on Aurelia 1.
- The detail starts with **Select in Components** (hover it for the component's
  name), which selects
  the controller's component in the Components tab. **Validate** and **Reset**
  call the selected controller's `validate()` and `reset()`, then read the
  page again.
- Errors, Fields, Objects and Rules are collapsible sections with their count
  in the header. Errors comes first and is open; Rules starts closed.
- **Default trigger**: on Aurelia 2 the trigger the fields' `& validate`
  bindings fall back to (`focusout` unless the app configures another); on
  Aurelia 1 the controller's `validateTrigger` by name (`blur` by default).
  **Renderers**: the subscribers that are not fields on Aurelia 2 (such as
  `validation-container`), the controller's `renderers` on Aurelia 1. An
  Aurelia 1 controller without a renderer reads "none: errors are not shown on
  the page" in the warning colour; on Aurelia 2 "none" is a plain fact.
- **Fields**: Property, Element (such as `input.forms-name`), Trigger, Rules
  and Validated (whether the field has validated once; a `blur` or `focusout` field
  validates only after the first blur), with **Reveal in Elements**. On
  Aurelia 1 the Trigger comes from the binding behavior (`& validateOnChange`
  reads `change`).
- **Objects**: the objects added with `addObject`, with their rule count.
- **Rules**: per property, each rule by its message key with its sequence
  ("1. required"), its tag and "when" for a rule with a condition.
- **Errors**: Property, Message and Rule for each failed result, with
  **Reveal in Elements** when the property's field has an element.
- On Aurelia 2 a `& validate` binding finds a controller only in its own
  component's container. When a view-model resolves `IValidationController`
  instead of `newInstanceForScope(IValidationController)`, the tab shows
  "1 field has & validate but no controller" above the list, naming each
  field's element and component, with **Show** (selects the first in Elements).
  Aurelia 1 throws "A ValidationController has not been registered" instead,
  so it has no notice.
- Validation runs are not listed here: while the Timeline records with its
  **Plugins** chip on, each one is a "Validated forms-page.validation" row
  there with its Rules and Errors counts, and a run that fails is a
  "Validation failed: <message>" row (see [Timeline tab](#timeline-tab)).
- In the panel's Components inspector, **Show in Validation** in a component's
  Validation section opens this tab with that component's first controller
  selected.

## Plugins

Aurelia plugins and the app itself can add their own state to the
inspector and to a **Plugins** tab (Aurelia 1 and 2). The tab appears, last in
the tab list, once a plugin has registered a panel or the page has i18n or
validation. Plugin
functions run only when you look: when the Plugins tab is shown, when you
press **Refresh plugin data** (in the status bar, next to "2 panels"), when you expand a
plugin section, while an expanded section's component changes and after an
action.

- The **Plugins** tab lists the panels in the "Plugin panels" list (built-in
  ones say `built-in`, i18n and Validation say `own tab` and are not counted
  in "N panels") and shows the selected panel: rows, tables and the
  plugin's actions. A plugin that fails shows "Cart failed: <message>" with
  **Retry**; a call over 50 ms shows "Took <n> ms"; content over the limits
  ends with "Some content was left out (limit reached)." A panel with no
  content says "Cart has nothing to show yet." with **Refresh**.
- i18n and Validation have their own tabs and stay listed here: their detail
  reads "Validation has its own tab." with **Open Validation tab**. Only these
  two well-known plugins get a tab of their own.
- The detail header shows a version, muted after the panel name, when one is
  known: for Dialogs, i18n and Validation the package version a script URL
  proves (`@aurelia/i18n 2.0.0-rc.2`, the URL in the tooltip; see
  [Exact versions](#exact-versions)), and for a plugin that registers a
  `version` that text with ", reported by the plugin". The list rows do not
  change.
- Plugins with an inspector part get a section after the built-in ones in
  the inspector, in the panel and in the Elements pane. It starts collapsed
  and remembers whether it is open. An open section
  follows the component: when its properties change (for example while you
  type into a validated field), the section reloads, at most twice a second.
  A failed action shows "Action failed: <message>" until another plugin
  section is shown.
- A page without plugin panels has no Plugins tab. To add one, register a
  plugin as shown in the [Plugin API](#plugin-api-experimental) section below.
  After a reload the tab follows the new page.

Built in, on apps that register the plugin (Aurelia 2 package, Aurelia 1
package in brackets):

- **i18n** (`@aurelia/i18n`; `aurelia-i18n`): listed with a link to the
  [i18n tab](#i18n-tab). While the Timeline records, each locale change is a
  Plugins row tagged "i18n".
- **Dialogs** (`@aurelia/dialog`; `aurelia-dialog`): the "Open dialogs" table
  with Component and State ("modal", "locked", both or empty), or "No dialog is
  open." (also before the app opens its first dialog). On Aurelia 1 State reads
  only "locked", and the panel appears once the app has created its
  `DialogService`. While a dialog is open, **Close dialog** closes it the way
  its own cancel button would, so the app's cancel code runs; with two or more
  open, it closes the one picked in its list (`<order>. <Component>`, the
  topmost first). A dialog that closed meanwhile says
  "That dialog is already closed".
- **Validation** (`@aurelia/validation-html`; `aurelia-validation`): an inspector section for a
  component whose view-model holds a validation controller, with Errors, one
  row per error (`name: Name is required.`), Objects and **Validate now**. In
  the panel it also has **Show in Validation**, which opens the
  [Validation tab](#validation-tab) with that component's first controller
  selected; the Elements and Sources panes do not have it.

### Plugin API (experimental)

A plugin registers with a window event. No import is needed, and the hook
may load before or after the plugin:

```js
const register = () => window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
  detail: {
    id: 'cart',
    label: 'Cart',
    version: '1.2.0',
    api: 2,
    panel: () => ({
      sections: [{ title: 'Cart', rows: [{ label: 'Items', value: cart.items.length, edit: 'items' }] }],
      actions: [{ id: 'clear', label: 'Clear cart' }],
    }),
    inspector: ({ name, viewModel }) =>
      viewModel.cartLine ? { sections: [{ title: 'Line', rows: [{ label: 'Sku', value: viewModel.cartLine.sku }] }] } : null,
    onAction: (actionId, value, context) => { if (actionId === 'clear') cart.clear(); },
    onEdit: (editId, value, context) => {
      if (!Number.isInteger(value) || value < 0) throw new Error('Items must be a whole number');
      cart.resize(value);
    },
    timeline: (record) => { cart.record = record; },
  },
}));
register();
window.addEventListener('aurelia-devtools-ready', register);
```

The shapes, as TypeScript:

```ts
interface PluginRegistration {
  id: string;
  label: string;
  api: 2;
  order?: number;
  version?: string;
  panel?: () => PluginContent | null;
  inspector?: (context: PluginContext) => PluginContent | null;
  onAction?: (actionId: string, value: string | undefined, context: PluginContext | null) => unknown;
  onEdit?: (editId: string, value: string | number | boolean | null, context: PluginContext | null) => unknown;
  timeline?: (record: ((row: { title: string; detail?: unknown; duration?: number }) => void) | null) => unknown;
}
interface PluginContext { componentId: string; name: string; viewModel: object; host: Element | null; version: 1 | 2 }
interface PluginContent { summary?: string; sections: PluginSection[]; actions?: PluginAction[] }
interface PluginSection { title: string; rows?: PluginRow[]; table?: PluginTable }
interface PluginRow { label: string; value: unknown; hint?: string; edit?: string }
interface PluginTable { columns: string[]; rows: unknown[][] }
interface PluginAction { id: string; label: string; choices?: string[]; value?: string }
```

Registering the same id again replaces the plugin. Without the extension the event has no listener, so the code is safe to ship.

- `version` is the plugin's own version, a string of at most 32 characters.
  The Plugins tab shows it as "1.2.0, reported by the plugin"; any other value
  is left out. The older `aurelia-devtools-panel-data` events may carry it too.
- `panel()` returns the content of the plugin's panel; `inspector(context)`
  returns a section for the selected component, where `context` has
  `componentId`, `name`, `viewModel`, `host` and `version` (1 or 2). Return
  `null` for nothing.
- `panel`, `inspector`, `onAction` and `onEdit` run synchronously: a
  returned Promise shows as an error such as "Cart: panel() returned a
  Promise; return synchronously". Start async work yourself and show its
  result on the next refresh.
- Content is `{ summary?, sections: [{ title, rows?: [{ label, value, hint? }],
  table?: { columns, rows } }], actions?: [{ id, label, choices?, value? }] }`.
  An action with `choices` shows a list next to its button; the choice is
  passed to `onAction` as `value`. A row's `hint` shows when you hover its
  value. A section titled like the plugin's label shows no title, since the
  panel already names it.
- A row with `edit` (an id of your choice) is editable like an inspector
  value when the plugin has `onEdit(editId, value, context)`; `context` is
  `null` for panel rows. Only text, numbers, true/false and null are passed.
  After the edit the content is pulled again. Throw to refuse a value: the
  panel shows "Could not set Items: <your message>". Rows are matched by
  label, so two editable rows with the same label in one section edit the
  first.
- `timeline(record)` is called with a `record` function while the Timeline
  records its Plugins layer, and with `null` when that stops (Stop, the
  chip turned off, Clear, unregistering or DevTools closing; after Clear it is
  called again with a new `record`). `record({ title, detail?, duration? })`
  adds a row tagged with the plugin's label; the title is cut at 200
  characters and `duration` is in ms. A `record` kept after it ended does
  nothing. While the Timeline does not record, the plugin is not called.
- Values are copied like other inspector values and shown as text. Limits per
  pull: 20 sections, 200 rows or table rows per section and 64 KB per plugin.
- `aurelia-devtools-plugin-unregister` with `{ id }` removes the plugin.
- A registration without `api: 2`, an `id` or a `label` is ignored and logs
  one console warning "[Aurelia DevTools] plugin ignored, it needs api: 2, id
  and label" with what was sent.
- The older `aurelia-devtools-panel-data` events (with `rows`, `sections` or
  `table`) still work and show as static panels; `aurelia-devtools-panel-remove`
  and `aurelia-devtools-panel-clear` remove them.

The API is experimental and may change. Only plain values can be edited, there
is no custom rendering and all plugins share the one Plugins layer.

## Elements pane

The Aurelia pane in the Elements panel is a quick inspector, built to fit
narrow widths (down to 200px). Its toolbar has:

- the **picker** (Alt+P), shown once an app is found
- **Find component**, a search box with a drop-down list of components. Up and
  Down move through results, Enter selects. Hovering a result highlights it.
  It searches once you stop typing for a moment. It searches the same tree as
  the panel (Aurelia 1 and 2), so containerless components and components
  inside shadow roots are found too; their results carry the
  `no host element` and `shadow DOM` badges. It matches the registered name and
  the written tag, ignoring case and hyphens, so `UserCard` finds `<user-card>`.
  With no match the list says `No component matches "zzz"`.
- the detected version and the Settings gear

While **Follow Elements selection** is off in Settings, a line under the
toolbar says "Not following the Elements selection." with **Follow again**,
which turns it back on.

Below is the same [inspector](#inspector) as in the panel, without Show
in Services and Show in Router. Its links to another component (a container
owner, Declared in, Waiting for, a Data flow hop, a Scope chain frame) read
"Select <name>". While **Follow Elements selection** is on, such a link
selects the component's host element in the Elements panel, and the pane
follows it, so the pane and Elements show the same component (on Aurelia 1
the app root's host is the element the app started on, such as `<body>`).
A containerless component has no host element, so the link shows it in the
pane; with Follow Elements selection off every link shows the component in
the pane and the Elements selection stays. A
component that is gone is announced as "This component is no longer on the
page. Select it again." When the selected element is inside an iframe, the pane inspects
the app of that iframe, same-origin or cross-origin.

The pane always says what it shows for the selected element:

- a component host (for example `<user-card>`): that component;
- an element inside a component: the component around it, with the line
  "Showing user-card, the component that contains div.user-avatar. Its bindings: ${initials}.";
- an element outside any component (for example `<body>`): no component, and
  the notice "<body> is not inside an Aurelia component. Select an element
  inside the app, or pick one on the page."

When the element has bindings of its own, the line names them as written, at most three, for example "Showing counter, the component that contains button.increment. Its bindings: click.trigger="increment()"." (then "and 2 more" past three). They are the bindings on the element, on a text node inside it, on its `style` and on a custom attribute it carries, also inside a shown `if` or `repeat` view (Aurelia 1 and 2). Bindings a parent component puts on the element through a slot are not named: select the parent for those.
In Internals › Template those bindings come first (the ones inside an `if` or `repeat` view are not Template rows, so they are only named), with an accent edge on the left and the tooltip "Binds button.increment, the selected element", which screen readers also announce; the Aurelia panel marks them the same way while it follows the Elements selection.

When the pane finds no app and the page has iframes, its notice says "App in
an iframe? Select an element inside it in Elements."

To see the selected component in the Aurelia panel, click the Aurelia tab at
the top of DevTools: with **Follow Elements selection** on (the default) the
panel's Components tab selects the same component, also inside an iframe.
The pane has no button for this, because Chrome lets an extension switch
DevTools to its panel only while DevTools itself hands it a click, which a
click in this pane is not.

## Sources pane

The Sources panel has an **Aurelia** tab next to Scope and Watch. It shows the
component you last selected in the Aurelia panel or the Elements pane, in the
same compact inspector as the Elements pane. Before you select one, it says
"Shows the component last selected in the Aurelia panel or the Elements pane."

The tab reads the component when it is shown, when you press **Refresh**, and
each time the page pauses. So while the page is paused at a breakpoint, it
shows the values at the pause, for example the count before `counter++` runs.
Live updates wait until you resume.

When the page pauses in a method of a component (the paused code's `this` is
that component), the tab shows that component instead, and its toolbar says
"Paused in app" (hover it: "The page is paused in a method of app. Read only:
edit values in the Aurelia panel or the Elements pane."). Paused
anywhere else, it shows the component you last selected and says "Last
selected". Your selection in the panel and the Elements pane does not change,
so after you resume the next read shows it again. Chrome tells the tab nothing
when you resume, so "Paused in" stays until the next read (the next pause, or
**Refresh**); the values still follow the page. A screen reader hears the note
when it changes. On Aurelia 2 the tab finds the component through the
view-model's `$controller`; on Aurelia 1 through the view-model itself.

When the page pauses inside a value converter, for example at a breakpoint in
its `toView`, while the [Timeline](#timeline-tab) records, the tab shows the
component whose binding called it and says "Called by user-card" (hover it:
"The page is paused in the value converter dateFormat, called by born |
dateFormat on text of user-card. Read only: edit values in the Aurelia panel
or the Elements pane."). On Aurelia 1 the title leaves out "on text", since
Aurelia 1 does not pass the binding to a converter. Not recording, a pause in
a converter shows the last selection, as anywhere else.

The tab does not edit or force values: its toolbar starts with **Refresh**, the
icon with the word (hover it: "Read values again from the page"), then only the
"Paused in" or "Last selected" note on the same line; its tooltip says the tab
is read only. A long name is cut at its end, so "Paused in" stays readable, and
the short Sources sidebar keeps its room for the Bindables rows. Reveal in
Elements, Open in editor and the watches work as in the other two places; there
is no Open in Sources for the component, because you are already in the Sources panel.
It works the same on Aurelia 1 and 2.

When the Sources sidebar shows its sections one below the other (a wide
DevTools window), the Aurelia section grows with its content, from 200 px up
to the height of the DevTools window; it scrolls only when the content is
taller than that.

When the page reloads or opens a new document, the tab forgets the component
and shows its empty text until you select one again, so it never shows a
component of the new page by an old id.

## Console references

The page keeps the view-models of the last five components you selected, in
the panel or the Elements pane, as `$au0` to `$au4` in the Console. `$au0`
is the most recent. Selecting a component again moves it to `$au0`. The
inspector header in the Elements and Sources panes shows "In the Console: $au0"
for the inspected component, and in the panel tree the selected or hovered row
shows its own `$auN`.
`$au` without a number is never defined, and a `$auN` name the page already
uses is left alone.

The globals read the component when you use them. A component that was
removed reads `undefined`, and the other slots keep their numbers.

**Log to console** writes one message to the page console with the live
value, so you can expand it or use the Console's "Store as global variable".
After a log, the Console opens in the DevTools drawer below the current panel
and takes focus, so you can see the message without leaving the Aurelia panel.
Chrome gives extensions no way to switch to the Console panel itself; the
extension uses DevTools' own "Show Console" shortcut (Ctrl+`) instead. If you
changed that shortcut in DevTools' settings, the drawer may not open; press
Esc to show it.

What each Log action writes:

- **More actions** > **Log to console** in the inspector header (Alt+L) logs the whole view-model as `[Aurelia DevTools] <name>`
- **More actions** > **Log to console** on a row (or Alt+L on a focused row) in Bindables, Properties, Repeat
  context, Custom attributes, Computed, Services State and Store state logs
  that value as `[Aurelia DevTools] <name>.path`, `[Aurelia DevTools] Services › Name.path` or
  `[Aurelia DevTools] Store name › path`; array items print as `[i]`, and a nested
  row logs its full path, for example `[Aurelia DevTools] user-card.user.profile.theme`

Alt+L logs the focused row when a loggable row has focus and the selected
component anywhere else in the Components tab or Elements pane. It does
nothing while you type in an input, the Evaluate box or the value editor, and
Ctrl+Alt+L or Alt+Shift+L are left to Chrome. On macOS it is Option+L.

### From the Console to the panel

`inspectAurelia(target)` in the Console brings the Aurelia panel to the
front and selects the component in Components. `target` can be an element
(the nearest component is used, so `inspectAurelia($0)` works for any
element inside a component), a component view-model or a controller. The
Console prints "Selecting <name> in the Aurelia panel.", or
"inspectAurelia: this element is not inside an Aurelia component." and
"inspectAurelia: pass an element, a component view-model or a controller."
when there is nothing to select. When the component lives in an iframe, the
panel expands that iframe's frame row and selects the component in it; a
frame the panel cannot inspect is announced instead. A page that defines its own `inspectAurelia`
keeps it. The function exists once DevTools has been opened for the tab.

### Readable view-models in the Console

Aurelia turns a component's observed properties into accessors, so the
Console normally shows them as `(...)` until you click each one. Turn on
Chrome's custom formatters to see the values at once: open DevTools'
Settings (F1), and under Preferences > Console tick **Enable custom
formatters**. The extension has no setting of its own for this.

With the switch on, a component view-model, for example `$au0`, a logged
view-model or `this` in the Sources Scope pane, shows as its class name and
tag, such as `UserCard <user-card>`, on Aurelia 1 and Aurelia 2. Expanded,
it lists the bindables first, then the other properties with their current
values, without Aurelia's internal `$` properties, at most 100 of them
followed by "… N more", and last `$controller`. A getter the app defined
shows `(getter)` and is not called, so logging a view-model never runs app
code. Every other object looks as before. A component shows this way once
the extension has read it, for example in the panel's component tree or the
Elements pane. A page that
defines its own formatters keeps them, ahead of the extension's. This works
once DevTools has been opened for the tab.

### Evaluate in the Console

After **Run** shows a result in the inspector's Evaluate section, **Log to
console** under it logs the expression's value with the page console as
`[Aurelia DevTools] <expression>`, so you get the Console's full object
viewer instead of the flat text Evaluate prints. An error shows as the
Evaluate error.

When the tree pane is narrow, the `$auN` row hint hides; the inspector
header still shows it.

The value is read in the page when you log it, not copied from the panel. If
the component was removed, the inspector shows "Component is no longer
attached. Select it again." and nothing is logged. If the logged property is
gone, the Console shows `undefined` and the live region says "&lt;name&gt; no
longer exists". DevTools stays on the current panel.

## Highlight, picker and reveal

- **Hover highlight**: when **Highlight on hover** is on (Settings or Alt+H),
  hovering or focusing a component anywhere in the
  UI (tree rows, breadcrumb, Elements-pane search results, Timeline rows)
  draws a box over it in the page. Pointing at an inspector row whose value is
  an element boxes that element. The label shows the name and size in CSS
  pixels. Components without a host element are marked `no host element`; a component
  that renders nothing shows `<name> · not rendered`; a component outside the
  viewport gets a label at the nearest edge with an arrow. The overlay never
  changes page elements and never scrolls the page.
- **Picker**: click the arrow button or press Alt+P, then click a component in
  the page. The page does not receive the click or the mouse press, so a menu
  that closes on a click outside stays open. It also works inside an open modal
  dialog, and Escape then stops the picker, not the dialog. The picked component is selected
  in the tree (or in the Elements pane). Press Escape or **Cancel** to stop.
  The wheel scrolls the list or panel under the pointer, or else the page,
  while picking. In the panel, the
  tree row of the component under the pointer gets the hover background and is
  scrolled into view.
- **Reveal**: see **Reveal in Elements** and **Open in Sources** in the
  [inspector](#inspector).

## Settings

The gear in either surface opens the Settings page in place of the open tab
(in the Elements pane: in place of the inspector). The tab stays open
underneath: **Back**, Escape or the gear bring it back with the same selection,
scroll position and expanded rows, and focus returns to the gear. **?** (on a
German keyboard Shift+ß) opens the Keyboard shortcuts view straight away,
except while you type in a text field; its **Back** returns to the tab. Changes apply at once, are stored per browser
profile, and sync live between the panel and the pane.

The page starts with a **Keyboard shortcuts** button that opens every
shortcut, one table per area, in its own view (**Back** returns to Settings).
Then it groups the settings by what they change: **Components** (selection,
hover, in the panel, **Hide in the tree**, then Track updates), **Recording**
(what else is recorded), **Privacy** (Hide values) and **Editor**, then the
About line. In a wide panel the groups sit in two columns. The picker button
is hidden while Settings is open.

| Setting | Default | Effect |
| --- | --- | --- |
| **Components** | | |
| Follow Elements selection | On | The inspector follows the element selected in Elements. |
| Highlight on hover | On | Hovering components in the UI highlights them in the page. |
| Hide in the tree: Hide template controllers, Hide custom attributes, Hide framework elements | Off | Hides those rows in the Components tree; their children move up a level. Panel only. The Components toolbar's **Components only** switches all three at once. See [Component tree](#component-tree). |
| Hide in the tree: Hide components whose name matches | Off, empty | Hides rows whose name or written tag matches the case-insensitive regular expression in the field; their children move up a level. An invalid expression shows "Not a valid regular expression" and hides nothing. Panel only. See [Component tree](#component-tree). |
| Show hidden (cached) components | Off | Lists the components an `if`, `switch` case or `promise` branch keeps while hidden, as muted read-only rows with the badge `cached`. Panel only. See [Component tree](#component-tree). |
| Track updates | Off | Counts updates in the tree and lists them under Updates. Alt+U. See below. |
| Outline updates on the page | Off | Under Track updates, disabled while it is off. Outlines a component on the page when it re-renders. See below. |
| **Recording** | | |
| Show Aurelia in the Performance panel | Off | Adds an Aurelia track group to Chrome Performance recordings. See below. |
| Keep the last [500] Timeline events | 500 | Rows kept by the Timeline (and actions kept by the Store log). 50 to 5000, in steps of 50. Each kept event uses memory in the page and in DevTools (the field's tooltip). Panel only. |
| Record where actions and messages come from | Off | Keeps a stack trace with each Store action and published message, for Dispatched from and Published from. Panel only. See below. |
| **Privacy** | | |
| Hide values of keys matching | `password\|passwd\|secret\|token\|authorization\|api[-_]?key\|cookie\|session` | A case-insensitive pattern of key names. Store Export and Copy as test, Timeline Save, Copy as JSON (inspector), Messaging Copy as JSON and a row's Copy write `"[hidden]"` in place of the value of every matching key, at any depth, and the agent tools show `[hidden]` for them and cannot set them. Values on screen stay visible. Empty keeps every value. A pattern that is not valid shows "Not a valid pattern; still using the last one." and is not saved. See below. |
| **Editor** | | |
| Editor: Project root, Open with, URL template | empty, JetBrains IDEs | Where Open in editor finds your files and which editor opens them. See [Open in editor](#open-in-editor). |

Hide values matches key names only: a secret under a neutral name such as
`value` is still written, and a harmless key such as `sessionCount` is hidden.
Edit the pattern to fit your app. A Store file imported with `"[hidden]"` values
sets those values to the text `[hidden]`.

The page ends with muted lines: the extension version, for example
"Aurelia DevTools 2.0.0-rc.3" (a release candidate shows its full name);
"Unofficial fork - original by Aurelia Team", where "original by Aurelia Team"
links to the original project on GitHub; "Aurelia 2 on this page" (or 1) once
Aurelia is detected, or the exact version such as "Aurelia 2.0.0-rc.2 on this
page" when a script URL proves it (the tooltip names the package and the URL,
see [Exact versions](#exact-versions)); and the links **User guide** (the documentation
site, rar91279.github.io/devtools), **Aurelia home
page** (aurelia.io) and **Aurelia docs** (docs.aurelia.io). Each link opens in a
new browser tab.

### Exact versions

DevTools shows the exact Aurelia version only when a loaded script URL names it,
for example a CDN or jspm path or a pnpm dev server. A bundled app shows the
major version only.

No Aurelia package states its version in its built code, so the only proof is
a script DevTools lists (or a source-mapped original) at a path that names the
package with its version: `cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/...`,
`unpkg.com`, `esm.sh`, `ga.jspm.io/npm:aurelia-framework@1.4.1/...`, a
`jspm_packages` folder, or the `node_modules/.pnpm/@aurelia+kernel@2.0.0-rc.2/`
and `node_modules/.bun/` folders of an isolated install as a dev server or its
source maps show them. A Vite dev server with a flat install (npm, Yarn, bun
hoisted) and every production bundle have no such path. The app's version
comes from `@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia` or
`@aurelia/runtime` (Aurelia 2) or `aurelia-framework` (Aurelia 1), and only
when its major version is the one detected. A package that loads in two
versions shows none. The exact version shows only when the app's own frame
(the top frame, or the frame selected in the panel) loaded that script and
holds no other app of that major version: a CDN copy in an iframe next to a
bundled app proves nothing for the bundled app. A source-mapped original
counts only on a page without iframes. DevTools reads only the URLs it
already has, never the scripts or anything from the page's server, when
Overview, Plugins or Settings is shown. Agent tools do not return the exact version, because the
page cannot see the DevTools resource list.

### Track updates

Shows which components re-render. While it is on, a component whose template
writes to the DOM gets a short magenta outline in the page if Outline updates
on the page is on (with its name and count when the box is large enough), and its row in the Components tree shows
how many times that happened, for example `3 updates` (above 9999 it shows `9999+ updates`,
with the exact number in its tooltip). The outline stays 600 ms after the last
update. A component that keeps updating gets a stronger outline: thicker from
3 updates while its outline shows, thicker still and lightly filled from 10, so
the busiest spot stands out. With reduced motion turned on in the OS it does not fade, and in
forced-colours mode it uses the system highlight colour without the fill.

- Turn it on in the settings or with **Alt+U** in the panel or the Elements
  pane, or with **Turn on** in the inspector's Updates section (in the panel,
  the Elements pane and the Sources pane).
- **Outline updates on the page** (off by default) draws the outlines. Leave
  it off to keep the counts and the Updates list without drawing on the page;
  this also saves the layout read the outline needs. Alt+U toggles only
  Track updates.
- What counts: one update each time a binding in the component's own template
  writes to the DOM after the component has finished activating. The first
  render, an `if` turning on and new `repeat` items do not count.
- Updates inside `if`, `repeat`, `with`, `switch` and `au-slot` count on the
  nearest custom element. A `value.bind` from a parent to a child is a binding
  in the parent's template, so the **parent** flashes; the child flashes only
  when its own template then changes.
- Several writes in one frame give one flash; each write still adds to the
  count. At most 50 outlines are drawn per frame; counts stay exact.
- **Clear counts** in the Components tree toolbar resets every count. It is
  there only while tracking is on, disabled while nothing was counted. The count badge is
  not a button: clicking it selects the row.
- The count badge's tooltip names the last update and its values, for
  example "Updated 3 times. Last: text ← value (2 → 3)". The inspector's
  **Updates** section lists the last 20 updates of the selected component
  (target, expression and the old and new value). Turning the setting off, Clear counts and removing
  the component discard them.
- **Write time.** While the [Profiler](#profiler-tab) records, an outline
  label adds how long the component's binding writes took in that frame, for
  example `counter ×3 · 0.4 ms`. The time shows only when the writes took a
  measurable amount of time (at least 0.1 ms after rounding). It measures the DOM writes of its bindings
  and the work a write starts, such as a child component's own writes when
  it sets the child's bindable, so a parent's time can include its child's.
  Layout and paint are not in it; the Performance panel shows those.
- **Causes.** While the [Timeline](#timeline-tab) records, an update made in
  the task of a recorded event, publish or navigation ends with "after
  click button.save". In the Aurelia panel the label opens the Timeline with
  that row selected (or the row nearest to the update's time when the buffer
  dropped it); in the Elements and Sources panes it is plain text. The badge
  tooltip adds it too: "Last: text ← value after click button.save". While
  the Timeline does not record, the Updates section says "Record the Timeline
  to see what caused each update." above the list.

- Tracking keeps working while you are in another DevTools panel, stops when
  DevTools closes, and is applied again after a reload. Counts reset on
  navigation.
- Aurelia 1: works the same. An update counts once the component is attached,
  and only bindings in component templates count; a binding a plugin creates
  outside any view is not counted. Rows a `repeat` adds without a component
  of their own count on the component around them from their first update.
- If the extension cannot attach to the page's bindings, the setting shows
  "Could not attach to bindings: …" with **Retry**.

### Show Aurelia in the Performance panel

Adds an Aurelia track to Performance recordings, next to Chrome's own tracks,
so you can see what your app did and what it cost.

1. Turn on **Show Aurelia in the Performance panel** in the settings (either
   surface).
2. In Chrome's Performance panel, open the capture settings (the gear) and
   turn on **Show custom tracks**. Chrome remembers this.
3. Record, interact with the app, and stop. Expand the **Aurelia** group.

| Track | Entry | Span |
| --- | --- | --- |
| Events | `click → increment()` (event and handler) | From the handler call to its return. |
| Components | `counter activate`, `counter deactivate` | Until the returned promise settles, so children nest under parents. Custom elements only. |
| Router | The target path, `/users ✕` when it failed or was cancelled | From navigation start to end, cancel or error. |
| Store | The action type, e.g. `increment` | The `@aurelia/state` or `aurelia-store` dispatch, until it returns or settles. |
| Messages | The event-aggregator channel or message class | A zero-width mark at publish. |
| Components | `user-detail binding` (component and hook) | A component hook, until its returned promise settles. |
| Router | `user-detail loading` (component and router hook) | A router hook, until its returned promise settles. |
| Requests | `GET /users/1.json` (method and path) | A recorded request, to the end of its download or body read. Properties: method, status, started by and read time. |
| Updates | `counter ×2` (component and its updates in the frame) | A zero-width mark per updated component each frame, only while [Track updates](#track-updates) is on too. Properties: component, id, cause, and up to 10 writes, newest last, as `1. count → text` with `1 → 2`. |

Hook, router-hook and request entries appear while the Profiler records.
While the Timeline records, a Components entry also has a `cause` property
with the event that caused it, for example `click button.save`.

Select an entry to see its properties (component, id, handler, path, store,
subscriber count) in the Summary pane. Entries carry names, ids, paths and
counts only, never values or payloads, except Updates entries: they show
short previews of what each binding wrote, and `[hidden]` for a write whose
expression or target names a [Hide values](#settings) key. The hook clears each entry right after
creating it, so the page's own `performance.getEntriesByType('measure')` stays
clean.

Notes:

- The setting is applied again after the page reloads or navigates, and it is
  switched off in the page while DevTools is closed; the stored setting stays
  on.
- A "Reload and record" misses the first app activation: it runs before the
  extension injects its hook. Interactions after the app has started are
  recorded.
- Aurelia 1: a Components entry spans `bind` to the end of `attached`
  (activate) or `detached` to the end of `unbind` (deactivate), and Router
  entries span `router:navigation:processing` to success, canceled or error.
- There is no keyboard shortcut.
- If the page cannot be reached the checkbox reverts and shows "Could not reach
  the page: …".

### Record where actions and messages come from

Shows which code dispatched a Store action or published a message.

1. Turn on **Record where actions and messages come from** in the panel's
   Settings > Recording, or press **Record origins** in Dispatched from or
   Published from. The hint reads "Adds a stack trace to each Store action
   and published message. Makes dispatch and publish slightly slower."
2. Dispatch or publish in the app.
3. In the Store tab select the action, or in Messaging > Messages the message.
   **Dispatched from** or **Published from** lists the stack frames, the first
   app frame on top.

Notes:

- Only actions and messages recorded while the setting is on have a stack.
  Older ones say "Origin not recorded · recorded before the setting was on".
- The stack is taken synchronously, in the call to `dispatch` or `publish`.
  A dispatch from a promise callback or a timer shows the frames up to that
  callback, not the code that scheduled it (no async stacks).
- Frames of the extension, of `node_modules`, of `jspm_packages` (the Aurelia 1
  jspm skeleton) and of Aurelia package files
  (`@aurelia/…`, `aurelia-<name>/dist/…` or `/src/…`, also from a CDN with a
  version) are dropped or listed after the app frame. App code on a path such
  as `/aurelia-admin/` stays an app frame. In a production bundle that inlines
  the framework, a framework frame can stay on top; the app frame is still in
  the list.
- At most 20 frames are kept per record, inside the Store and message log
  limits.
- Works on Aurelia 1 (`aurelia-store`, `aurelia-event-aggregator`) and
  Aurelia 2. The setting is applied again after reloads and switched off in the
  page while DevTools is closed. The Elements pane does not show it.

## Open in editor

**Open in editor** opens the original source file in your editor at the right
line. It sits next to every Open in Sources: the inspector header (**Editor**, Alt+Shift+O),
Errors and Lifecycle hooks rows, the Router route detail, Messaging subscribers and the Timeline
event detail. Set it up once in the **Editor** group of the settings:

| Field | Default | Effect |
| --- | --- | --- |
| Project root | empty | The project folder on disk, for example `C:\dev\my-app`. When it is empty, the folder your dev server publishes is used (see below). Without either, Open in editor opens these settings at this field. The root is kept per site (the page origin, for example `localhost:5173`), so two apps in two tabs each open in their own project; the field is labelled "Project root for localhost:5173". The other Editor fields apply to every site. A root saved before this version moves to the first site where DevTools finds an Aurelia app. Two projects served one after the other on the same origin share one root. The root and the stars stay through a page reload, also while the reloading page does not answer yet. |
| Open with | JetBrains IDEs | JetBrains IDEs (WebStorm, IntelliJ IDEA and others), VS Code, Zed, or Custom URL. |
| IDE | the IDE on port 63342 | JetBrains IDEs only. The running JetBrains IDEs found on ports 63342 to 63352, for example "WebStorm (port 63342)" and "RustRover (port 63343)". |
| URL template | empty | Custom URL only. Placeholders `{path}` (absolute path), `{relativePath}` (relative to the project root), `{line}` and `{column}`. The template needs `{path}` or `{relativePath}`. |

- **JetBrains IDEs** sends `http://localhost:63342/api/file/{path}:{line}:{column}`
  to the IDE's built-in server, without a referrer, and reads the answer. The
  message names the IDE: "Opened src/components/user-card.ts:12 in WebStorm".
  If the IDE refuses the request, open its Settings, search for "Allow
  unsigned requests" and turn it on (the page has moved between IDE
  versions). Keep the project open in the IDE. IDEs from 2026 (WebStorm
  2026.3 and later) open files from the browser only with the "IDE Remote
  Control" plugin (Settings > Plugins). Without it the IDE answers but has no
  open-file service, so the extension hands the IDE its own
  `jetbrains://<ide>/navigate/reference?project=<folder>&path=<file>:<line>:<column>`
  link through the inspected tab instead: Chrome asks once whether to open
  JetBrains, and the IDE that has the project open shows the file. The link
  names the project by the project root's folder name, and the message names
  it too ("for the project "my-app""), so a project the IDE knows by another
  name, or a dev server folder below the project the IDE has open, is not
  found that way; set the project root to the folder the IDE has open, or
  install the plugin. Each running JetBrains IDE
  uses its own port, from 63342 up to 63352. When you switch **Open with**
  to JetBrains IDEs, the settings look for running IDEs on these ports once
  ("Searching for JetBrains IDEs…") and list them under **IDE**; pick the
  one that should open files. Settings remembers the IDE by name, for
  example "RustRover (port 63343)", and does not look again when you open
  it. **Search again** looks once more, for example after you start
  another IDE. A chosen IDE that is not running stays
  selected as "Port 63343 (not answering)"; with no IDE running the list
  shows "Port 63342 (no IDE found)".
- **VS Code** opens `vscode://file/{path}:{line}:{column}`. Chrome may ask
  once whether to open Visual Studio Code.
- **Zed** opens `zed://file/{path}:{line}:{column}`. Chrome may ask once
  whether to open Zed.
- VS Code, Zed and Custom URL links that are not `http(s)` are handed to
  the inspected tab, so Chrome asks there; no new tab opens and the page
  stays where it is, the second time as the first. Chrome does not tell the
  extension whether an app opened such a link, so the message says "Sent
  src/components/user-card.ts:12 to VS Code. If nothing opens, check that VS
  Code is installed." ("your editor" for a Custom URL). In the inspector this
  message, and any other hand-over without an answer (for example "… The path
  is copied."), shows under the header for six seconds.
- A page with a "Leave site?" guard (a `beforeunload` handler) shows that
  question first, because Chrome treats the editor link as leaving the page,
  also while the page is paused at a breakpoint. Cancel keeps the page and opens no editor. The
  extension keeps this way: opening the link from the panel itself crashed
  Chrome in tests, and a background tab would hide Chrome's own "Open Visual
  Studio Code?" question.
- The extension finds the code in the page's scripts, follows the script's
  source map and joins the original path with the project root, so the app
  must ship source maps. If the code is in no script, a component is matched
  by file name (`user-card.ts`, `UserCard.ts`) and opened at line 1.
- **Dev servers.** On a Vite dev server, which serves each file as its own
  module, Open in editor works without a build, also after a reload.
- **Source maps.** The map is the one named by the script's
  `sourceMappingURL` comment. A script without the comment is requested once
  for its `SourceMap` (or older `X-SourceMap`) response header. Index maps,
  which join several maps in `sections`, work too. Code in an inline
  `<script>` of the page is found at its line in the HTML and opened through a
  `sourceMappingURL` comment inside that block.
- **Open template in editor** (inspector More actions and Definition) opens
  the component's `.html` template at line 1 when the source maps hold it.
- **Project folder from your dev server.** Dev servers that support Chrome's
  Automatic Workspace Folders publish the project folder in
  `/.well-known/appspecific/com.chrome.devtools.json`. On `localhost`,
  `*.localhost`, `127.0.0.1` and `[::1]` the extension reads it, and Open in
  editor uses it while no project root is saved. The message then ends with
  "(project folder from your dev server)". The folder is never saved on its
  own: while no root is saved the Project root field shows that folder with
  the note "Detected from your dev server."; typing another folder saves it, and
  clearing the field goes back to the dev server folder. When the saved root
  differs, the group says "Your dev server reports a different folder:
  <folder>." with a **Use this folder** button that saves it. It also reminds
  you: "To edit files on disk from Sources, connect this folder in Sources >
  Workspace." The extension cannot connect the folder for you. Other origins
  are never asked.
- Files outside the project root are never opened ("The file <path> is
  outside the project folder <root>. Check the project root in Settings.").
- When the file does not open, the path is copied and the message says why:
  - "WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link for the project "my-app". If it does not open, set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied." (the IDE answers but has no open-file service; the file went through the jetbrains:// link)
  - "WebStorm has no open-file service for the browser and the jetbrains:// link for the project "my-app" could not be opened. Set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied." (Chrome could not hand over the link)
  - "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied." (the IDE refused the request)
  - "No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied." When another JetBrains IDE answers on a port from 63342 to
    63352, the message adds, for example, "RustRover answers on port 63343."
  - "Your editor answered 500 and did not open the file. The path is copied."
    (another http editor)
  - "Your editor did not answer. The path is copied." (VS Code, Zed or a
    custom scheme that Chrome could not hand over)
- Other messages: "Open in editor needs your project folder. Set it in
  Settings, or let your dev server publish it in com.chrome.devtools.json.",
  "No source map for <file>. Turn on source maps in your build to open the
  original file.", "Could not find this code in the page's scripts. Reload
  the page with DevTools open, or turn on source maps in your build.",
  "Several files are named <name>. Pick one:" (with a button per file, see
  [Inspector](#inspector)) and "Unsupported source map (index map)" (a
  section of an index map whose own file could not be loaded).
- When two components share the same short method text, such as
  `detaching() { this.sub.dispose(); }`, Open in editor does not guess between
  them: it looks the component up by name or says it could not find the code.
  A script whose source map reference is broken gives the source map message for
  that script only.

### Open DevTools links in your editor

Links that DevTools itself draws (Console messages and stack traces, Network
initiators, Performance call frames) can open in your editor too. In DevTools
Settings (F1) > Preferences > Extensions > **Link handling**, choose
**AureliaDevTools**. This is a DevTools setting, so the extension's Settings
do not show it.

- A click on such a link then opens the file in the editor from the Editor
  group, with the same project folder (saved, else the one your dev server
  publishes) and the same preset. A bundle position is followed through its
  source map; an original file of the page (`/src/app.ts`,
  `webpack:///./src/app.js`) opens at its own path. Aurelia 1 and 2, and pages
  without Aurelia.
- A link the editor cannot open is revealed in Sources, as DevTools would have
  done, without a message: no project folder or URL template, compiled code
  without a source map, files of another site, files outside the project
  folder.
- Every link's context menu keeps "Reveal in Sources panel", and lists "Open
  using AureliaDevTools" even while another choice is active. To go back to
  plain Sources links, set Link handling to **Auto**.
- The choice is a DevTools setting, so it applies to every DevTools window.
  Only one extension handles the links; DevTools warns in its own Console when
  another extension also registers for all links.
- VS Code and Zed links are handed to the inspected tab, so Chrome may ask
  there whether to open the editor; the page stays where it is. A page with
  a "Leave site?" guard asks that first, as for Open in editor. A handed-over
  link counts as opened, since Chrome gives no answer for it.
- With a JetBrains IDE that does not answer, the link is revealed in Sources
  at once; only Open in editor looks for IDEs on the other ports.
- A JetBrains IDE without an open-file service for the browser (WebStorm
  2026.3 without the "IDE Remote Control" plugin) gets the link through its
  own jetbrains:// link on the inspected tab, as Open in editor does; when
  Chrome cannot hand that over, the link is revealed in Sources.
- Limits: DevTools hands no `file:` locations, `debugger://` scripts, scripts
  named with `//# sourceURL` or other extensions' files to any extension, so
  such a click does nothing. A link to a file in a connected Sources >
  Workspace folder is passed with its page URL and opens normally. After you
  update the extension, close and reopen DevTools so the new version handles
  the links.

## Agent tools (experimental)

AI agents that drive Chrome through Chrome DevTools for agents
(chrome-devtools-mcp 0.25.0 or later, checked with 1.17.0, started with
`--categoryExperimentalThirdParty=true`) can read the Aurelia app, set one
component property and record the Profiler or the Timeline with nine tools in an
"Aurelia DevTools" group. Each tool's description tells the agent when to call
it and what to call next.

Set up has two parts: the Chrome the agent attaches to, and
chrome-devtools-mcp.

**Chrome.** Start Chrome with
`--remote-debugging-port=9222 --user-data-dir=<folder>`. Since Chrome 136
the remote debugging port is ignored on your default profile, so
`--user-data-dir` must name a folder of its own. Load the extension in that
profile once (Load unpacked, see [Install](#install)); it stays there for the
next start. On Chrome 144 or later you can instead turn on remote debugging
at `chrome://inspect/#remote-debugging` in the Chrome you use, which already
has the extension.

**chrome-devtools-mcp.** Attach it to that Chrome with
`--browserUrl=http://127.0.0.1:9222` (or `--autoConnect` for the
`chrome://inspect` way) and turn on the extension's tools with
`--categoryExperimentalThirdParty=true`. In an MCP config:

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": ["chrome-devtools-mcp@latest", "--browserUrl=http://127.0.0.1:9222", "--categoryExperimentalThirdParty=true"]
    }
  }
}
```

Then open DevTools once on the Aurelia tab. No Aurelia tools means the flag is
missing, chrome-devtools-mcp started its own Chrome without the extension, or
DevTools is not open on that tab. The Agent tools page of the illustrated docs has short
recipes (before and after with `aurelia_profiler`, follow a flow with
`aurelia_timeline`, check a route).

The tools:

- `aurelia_issues`, the agent's first call: one list of what is wrong now,
  worst first, on Aurelia 1 and 2. The kinds come in this order: `error`
  (newest first), `stuck activation` (oldest first; Aurelia 2 only, since
  Aurelia 1 has no pending activation tracking), `slow interaction` (from the
  last stopped Profiler recording, the panel's or an agent's; longest first),
  `leak` (components the last Check for leaks found, with their first
  reason), `warning` (Timeline warning rows) and `unheard publish` (messages
  published with no subscriber while the Messaging log records; framework
  messages left out); within the last three, the highest count first. Each
  entry has `kind` and `text`, and where known `componentId`,
  `componentName`, `ms` and `count`; no stacks (`aurelia_read errors` has
  them). At most 50 entries; past that the result says `truncated: true`.
  `off` lists the sources that collect nothing now (warnings without a
  Timeline recording with the Warnings layer, unheard publishes without the
  Messaging log, slow interactions before the first Profiler recording). A
  stuck activation shows its time only while a DevTools surface of the
  extension is shown; otherwise it says "Activating". Values of Hide values
  keys inside the text show `[hidden]`.
- `aurelia_component_tree`: the id (`aui-N`), name, kind and children of each
  component, on Aurelia 1 and 2. At most 2000 components; past that the result
  says `truncated: true`. With a `name`, it returns `matches` instead: a flat
  list of the id, name and kind of each component whose name contains it,
  ignoring case.
- `aurelia_component_state` with an `id` from the tree: the component's
  `host` element (DevTools gives the agent its snapshot uid; `null` for a
  containerless component), bindables and properties, as the inspector shows
  them, and `owners`, its parents from the app root down as `{ id, name }`.
  An unknown id returns an error that names the id.
- `aurelia_read` with an `area` and an optional `id`: one part of the app,
  as the panel tab reads it. `errors` (all recorded errors, or one
  component's with an id), `warnings` (the Timeline's warning rows; it says
  when the Timeline does not record), `router`, `route` (the id is a path
  such as `/users/7?tab=a`; it answers what the Router tab's Check match
  answers: the route, params, query, a redirect, child levels and the rest;
  nothing navigates), `store` (the store named by
  the id, else the store named default, or the first), `services` (the DI containers, or one container's
  registrations with its id), `resources`, `apps`, `activations` (one
  component's pending activation; Aurelia 1 has none and says so),
  `dependencies` (what one component injects and the container that answered
  each, as the inspector's Dependency injection section shows it, without the
  container's full service list, which `services` with the container's id gives) and `definition` (the
  definition facts, `owners`, the component's parents from the app root down
  as `{ id, name }`, `className`, the view-model class name as the page has
  it, minified in a minified build, plus `declaredIn` when another component's
  template declared it into a slot; Aurelia 2 only). `route`, `activations`,
  `dependencies` and `definition` need an id; an unknown id returns an error that names it. Page
  code cannot read the file and line a class is defined in, so `definition`
  has no source location: search your sources for `className` or the
  definition name, or use the inspector's Sources and Editor buttons.
  An unknown area returns an error that lists the areas.
- `aurelia_timeline_rows` with an optional `limit` (1 to 500, default 100)
  and an optional `layer` (`events`, `event-bus`, `navigation`, `errors`,
  `warnings` or `plugins`): the last Timeline rows, of that layer only when
  given. Each row has its `id`, `t`, `layer`, `title`, `componentId` (for
  `aurelia_component_state`), `componentName`, `duration`, `payload`,
  `detail` (for a click, its target and handler) and `cause`. When the
  Timeline does not record, the result says so; start it with
  `aurelia_timeline` or in the Aurelia panel.
- `aurelia_timeline` with an `action`, on Aurelia 1 and 2, like
  `aurelia_profiler`: `start` starts a [Timeline](#timeline-tab) recording
  with the layers chosen in the panel (all of them until you change the
  chips); when one already runs it starts nothing and answers the status with
  the note "Already recording". The Timeline tab shows an agent's start and
  stop (Record pressed or released) as soon as they happen. `stop` ends only a recording an agent
  started; a recording started in the panel returns an error saying to stop
  it in the Aurelia panel, and a Stop in the panel ends the agent's recording
  for good. `status` returns `recording`, `layers` and `bufferSize`. Any
  other action returns the error "action must be start, stop or status" and
  changes nothing. An agent cannot choose layers or reload and record.
- `aurelia_set_property` with an `id`, a property `name` and a JSON `value`:
  sets one bindable or property the way the inspector's inline edit does, on
  Aurelia 1 and 2, and returns `{ ok: true }`. It only sets a name that
  `aurelia_component_state` lists for that component, so it cannot add fields
  or replace methods. It refuses a key matching Hide values and a property whose
  value holds such a key at any depth.
- `aurelia_profiler` with an `action`, on Aurelia 1 and 2: `start` starts a
  [Profiler](#profiler-tab) recording; when one already runs it starts nothing
  and answers the status with the note "Already recording". `stop` ends only a
  recording an agent started and returns `truncated` and, per activity, its
  `trigger`, `ms`, `spans` (the span count) and `slowest`, its longest span
  as `{ kind, label, name, componentId, ms }`. When the Profiler has them,
  an activity also has `cause` (what started an update, for example
  `click button.increment`, when the Timeline recorded it), `components`
  (at most 5, by their own time as the Profiler tab ranks them:
  `{ componentId, name, ms }`) and `bindings` (the 3 slowest bindings of
  its updates: `{ expression, target, ms, count }`). When interactions of
  200 ms or more happened, it also returns `interactions` with each one's
  `type`, `target`, `componentId`, `componentName` and `ms`. A recording started in the panel returns an
  error saying to stop it in the Aurelia panel. `status` returns whether the
  Profiler records and its activity and span counts. Any other action returns
  the error "action must be start, stop or status".
- `aurelia_component_for_element` with an `element` from the agent's page
  snapshot, on Aurelia 1 and 2: the `id` and `name` of the component that owns
  it, the same one Inspect selects (inside an `if` or `repeat` view, that
  template controller). Use the id with `aurelia_component_state`. An element
  in an iframe or anything that is not an element returns the error "element
  is in an iframe or not an element; use an element of the top page"; an
  element no component owns returns an error too.

With [Show Aurelia in the Performance panel](#show-aurelia-in-the-performance-panel)
on, an agent can also read the Aurelia track: record a trace with
`performance_start_trace` and `performance_stop_trace`, then call
`performance_analyze_custom_track` with `trackGroup` "Aurelia" and a
`trackName` such as "Components".

The tools exist only on pages where the extension's page hook is installed,
which happens when you open DevTools with the extension on the tab; they stay
while DevTools is open on the tab, also after the page reloads. Values under keys matching your
[Hide values of keys matching](#settings) setting show `[hidden]`; by default
`password`, `token`, `secret`, `cookie`, `session` and similar. A property
whose value holds such a key at any depth shows `[hidden]` as a whole. An empty setting
shows every value and lets `aurelia_set_property` set every listed property.
Only `aurelia_set_property` changes the app, and only `aurelia_profiler` and
`aurelia_timeline` start or stop a recording: while DevTools is open on a tab, an
agent with the experimental flag can change that page's component state. A
Break on change watch does not pause on its writes, as for inspector edits. The
DevTools API behind them is experimental and may change.

## Keyboard shortcuts

| Keys | Where | Action |
| --- | --- | --- |
| Alt+[ / Alt+] (de-DE: Alt+Ü / Alt++) | Panel | Previous / next tab |
| Ctrl+K / Cmd+K | Panel | Run a command: go to a tab, run a panel action or select a component |
| ? (de-DE: Shift+ß) | Panel, pane | Show the keyboard shortcuts (not while typing in a text field) |
| Alt+P | Panel, pane | Start or stop the picker |
| Escape | While picking | Cancel the picker |
| Alt+H | Panel, pane | Toggle hover highlight |
| Alt+U | Panel, pane | Toggle Track updates |
| Alt+E | Inspector (panel, Sources) | Reveal in Elements |
| Alt+O | Inspector (panel, Elements pane) | Open in Sources |
| Alt+Shift+O | Inspector | Open in editor (not while typing in a text field) |
| Ctrl+Space | Evaluate | List the members of the component (puts this. before a bare word) |
| Alt+S | Inspector (panel) | Show the component's container in Services |
| Alt+L | Inspector, Services, Store | Log the focused value, or the component, to the console |
| Alt+Enter | Any tree (Components, ...) | Open the focused row, same as a double click (Components: Reveal in Elements) |
| W / B | Focused property row | Log changes to console / Pause when it changes |
| Ctrl/Cmd+F or / | Components, Timeline, Services, Router, Messaging, Profiler, Resources, inspector | Focus the search or filter (inside the inspector: Filter properties; / not while typing in a text field) |
| Ctrl/Cmd+E | Timeline | Start or stop recording |
| Ctrl/Cmd+E | Profiler | Start or stop recording |
| Ctrl/Cmd+E | Memory | Start or stop recording creations |
| Ctrl/Cmd+Shift+E | Timeline | Reload the page and record from the start |
| Ctrl/Cmd+Shift+E | Profiler | Reload the page and profile from the start |
| Ctrl+L / Cmd+L | Timeline, Store, Messaging (Messages), Profiler, Memory | Clear the recording (not while typing in a text field) |
| 1 to 6 | Timeline list | Toggle a layer (6: Plugins, when shown) |
| Alt+Enter | Timeline list | Select the row's component |
| Ctrl/Cmd+C | Timeline list | Copy the row |
| Alt+C | Router | Select in Components |
| Alt+O / Alt+C / Alt+L | Messaging | Subscribers: open the selected subscriber in Sources / select the subscriber's component / log it to the console. Messages: Alt+L logs the selected payload |
| Alt+O | Router | Open the selected route's component in Sources |
| Alt+Enter | Router routes | Use in Navigate for the focused route |
| Enter / Shift+Enter | Find component (Components), Find route | Next / previous match |
| Shift+Enter | Navigate field | Check which route matches without navigating |
| Enter | Store log | Jump to state |
| Ctrl/Cmd+Enter | Store editor | Dispatch the action, or apply the imported state |

The Keyboard shortcuts view lists the same table: press ? or open Settings with
the gear and choose **Keyboard shortcuts**. The Alt shortcuts do nothing while
focus is in a text field, so a character typed with Option on a Mac reaches the
field.

Every double-click is a shortcut for a visible control and a key:

| Double-click on | Visible control | Key |
| --- | --- | --- |
| A row in the Components tree | Reveal in Elements in the inspector header | Alt+Enter on the row, Alt+E in the inspector |
| A name in the Messaging tree | The subscriber list in the detail | Alt+Enter on the name |
| A subscriber in Messaging | Select in Components (signals) or Open in Sources (channels) | Alt+Enter on the row, Alt+C / Alt+O |
| A route in Router | Use in Navigate in the route detail | Alt+Enter on the route |
| A row in the Store log | Jump to state | Enter on the row |
| A row in the Timeline list | The component link in Details | Alt+Enter on the row |
| A property value | Edit value in the row's ⋯ menu | Enter or F2 on the row |
| A divider between two panes | The divider itself: drag it | Enter on the focused divider |

Shortcuts work only while focus is inside the panel or pane, and tab-specific
ones only while their tab is shown (not while Settings covers it). The Router and Messaging tabs' Ctrl/Cmd+F, /,
Alt+O, Alt+C (and Alt+L in Messaging) work with focus anywhere in the panel,
including the tab bar. The tabs keep their shortcuts from DevTools, so
Ctrl/Cmd+F focuses the tab's search or filter instead of opening the DevTools
Find bar. The
inspector's Alt+E, Alt+O, Alt+Shift+O and Alt+S do nothing while the Components tab is
hidden.

## Aurelia 1 support

### Aurelia 1 differences

Every tab and the Elements pane work on Aurelia 1 apps (`aurelia-framework`).
They differ from Aurelia 2 only here:

- **Activations**: not available, so there are no activating badges and no
  **Still activating** button.
- **Force a branch**: `if` only; Aurelia 1 has no `switch` or `promise`
  template controller.
- **Reactivity**: getters are followed only through `@computedFrom`, and a
  getter without it ends the chain with its dirty-checked reason; the section says "@watch and getter dependencies need Aurelia 2."
- **Router**: `/` shows the component that configured the router (`app`) and lists the
  app router's pipeline steps under Hooks.
- **Dialogs**: the "Open dialogs" State column reads only "locked" (Aurelia 1
  dialogs have no modal setting). The panel appears once the app has created
  its `DialogService`, usually when the first component injects it.
- **Profiler**: the templates of global resources compile while the app is
  configured, before anything can be recorded, so a "template compiled" row
  appears only for the root, the start page (with **Reload and profile**) or
  a view used for the first time during the recording (a lazy route). A
  router hook that runs before its component is created (the first
  `canActivate` and `activate` of a routed view model) is named after the
  component's element, else its class (`UserDetail` gives `user-detail`).
  With **Reload and profile** the router composes the start page before the
  root binds, so the first activity is named after the start page
  ("home-page attach"); the `app` attach row is inside it.
  Component rows and activities say "attach" and "detach" (`user-detail
  attach`), the Aurelia 1 words; Aurelia 2 profiles say "activate" and
  "deactivate". A saved profile keeps the data as it is and shows the words
  of the version it was saved from.
- **Performance panel track**: Components entries are for custom elements
  only; activate spans `bind` to the end of `attached`, deactivate `detached`
  to the end of `unbind`.
- **Timeline**: a navigation's Trigger is what aurelia-router reports, so the
  navigation of a full page load or a refresh has none. Warnings are
  aurelia-logging `WARN [logger]` messages.
- **Names**: lifecycle hooks are `bind`, `attached`, `detached` and `unbind`
  (Memory reasons, Timeline errors, Profiler rows). Aurelia 1 has no
  `@lifecycleHooks` classes, so Lifecycle hooks lists only the view-model's own.
  A custom attribute required under an `as` name keeps its registered name
  in the tree and the inspector; an element shows both (see
  [Component tree](#component-tree)).
  Webpack keeps no view file in its source maps, so Open template is not
  shown on an Aurelia 1 webpack build. Messaging reads
  `aurelia-event-aggregator` and `BindingSignaler` (signals once a `& signal`
  binding has created it); the Store tab reads `aurelia-store` (the `default`
  store); the Plugins built-ins read aurelia-i18n, aurelia-dialog and
  aurelia-validation.
- **Live values**: pushed through the observers aurelia-binding created
  (`__observers__`); the 500 ms poll runs only for a component without any.
- **Component tree**: if no app root is found, the tree falls back to a DOM
  scan.
- **Resources**: read from `aurelia.resources` and each rendered view's
  resources. A custom attribute is listed once under its own name, with
  its aliases (`hl` for `highlight`); the container name is plain text.

For `@aurelia/router-direct` apps the Router tab shows "This router is not
supported" and "The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual."

## Troubleshooting and limitations

### Troubleshooting

**The Aurelia tab or pane does not appear.** Check that the extension is
enabled in `chrome://extensions` and has no errors, then close and reopen
DevTools. The panel may be behind the `>>` overflow in the DevTools tab strip.

**"No Aurelia application detected" with a Reload page button.** The page was
loaded before the extension was active. Reload the page.

**A production build is not detected.** The popup says "Production build? Some
builds remove what DevTools needs to find the app." Detection needs, on
Aurelia 2, the `$au` property Aurelia puts on the app's host element when the
app starts; on Aurelia 1, a host element with the `aurelia-app` attribute or
`window.aurelia`. Check two things: an [opt-out](#opting-out) flag such as
`window.__AURELIA_DEVTOOLS_DISABLED__` left on in the production
configuration, and a custom bootstrap that starts the app without a host
element (Aurelia 1: no `aurelia-app` attribute and no `window.aurelia`).
Then reload the page.

**"No Aurelia app on this page yet".** No app has started
yet. If the app starts later it is picked up. The notice also appears after
the tab navigates to a page without Aurelia. Check that the page really runs
Aurelia and has not [opted out](#opting-out). If the app runs in an iframe,
look for its frame row in the Components tree, or select an element inside
the iframe in Elements. A production build may
remove what DevTools needs to find the app. If you installed the extension
after opening the page, reload the page.

**I want to look at a saved profile, but the page has no Aurelia app.** Use
**Open a saved profile** on the Aurelia panel's notice (see
[Profiler tab](#profiler-tab)).

**"The page runs an older inspector. Reload the page."** The page stayed open
while the extension was updated. Use **Reload page**; the extension does not
replace the old inspector itself.

**"Extension was reloaded".** Close and reopen DevTools.

**My view does not update.** Select the component and hover the property's
name: a dotted underline says Aurelia does not observe it or polls it, and
what to do (see [Names with a dotted underline](#names-with-a-dotted-underline)).
Without the mark, open the property's row in Reactivity: under Reacts here and
Goes to it lists everything a change leads to. For a getter, Comes from lists
what it reads down to the source, and says which of those Aurelia does not
observe.

**My app runs in an iframe and the panel finds nothing.** Expand the iframe's
frame row in the Components tree (see [Apps in iframes](#apps-in-iframes)). If
there is no frame row, the app in the iframe has not started yet, its iframe
has the same URL as another one or is an `about:blank` or `srcdoc` frame, or
the page was loaded before the extension was active: reload the page.

**"This component is no longer on the page."** The component left the page,
for example under an `if` that turned false. Use **Select parent** to go to
the nearest ancestor that is still there, or select a component on the page.
"Its parent is no longer on the page either." means no ancestor is left:
select a component on the page.

**"This component has nothing rendered to scroll to."** The component has no
element on the page right now. This happens for a template controller that
shows nothing, such as an `if` that is false or an empty `repeat`, and for a
containerless component that renders only text. Make it render something, or
select its parent and use **Scroll into view** there.

**"Could not reveal the component in Elements" or "Could not scroll the
component into view".** The page did not carry out the request; the text after
the colon says why. "DevTools hook not available" means the page is still
loading or the extension is not attached to it. Wait until the page has
loaded and try again, then reload the page if it still fails.

**"Several files are named <name>. Pick one:"** Open in editor found several
files with the component's name and cannot tell which one is meant. Pick one,
or turn on source maps in the build so the exact file is found.

**The picker stopped with "Picker stopped: page reloaded".** The page
navigated during picking. Start the picker again.

**Values update with a short delay.**
The component has no observed property, so it cannot be watched. Values
refresh every 500 ms while the inspector is visible.

**The Dependency injection section says "Not available for this build."** The DI data
of this build could not be read. The component still works in the other
sections.

**Store Jump to state is disabled.** The early page hook did not run on this
page. Reload the page with the extension active.

**The app starts a few seconds after the page loads.** The extension still
finds it and shows its components. If the page showed no Aurelia app for 3
seconds after loading, the early page hook stops waiting, so the Store says
"Time travel is off: this store does not keep past states." Everything else
works.

**Evaluate says "This page's Content Security Policy blocks Evaluate."** The
page's Content Security Policy stopped Evaluate and Log to console from
running the expression. On most pages with a strict policy (no
`'unsafe-eval'`) Evaluate still works, because DevTools runs it with eval
allowed. The rest of the extension does not need eval. Use the Console with
`$au0` instead.

**Timeline is empty.** Press Record and use the page. Check that the layers
you need are on and that the filter is empty.

**Class names look like `t` or `e` in Services, Messaging or Timeline.**
Production bundles minify class names. Inspect a development build for
readable names, or use `DI.createInterface` keys, which keep their name.

**The Console does not open after Log to console.** The extension presses
DevTools' "Show Console" shortcut (Ctrl+`). If you rebound it in DevTools'
settings, press Esc to show the Console drawer.

**"Could not open the component class in Sources".** The page could not hand
the component's class to DevTools, for example because the component was
removed in the meantime. Reload the page with DevTools open, select the
component again and use Open in Sources once more. Compiled code instead of
your file is a different case, see the next entry.

**"Could not open the template in Sources".** DevTools has not loaded the
template file named in the message. Reload the page with DevTools open and try
again.

**Open in Sources shows compiled code.** Open in Sources tries, in order: the
file on disk from Sources > Workspace (when the folder is connected), the
original file from the source map, then the compiled bundle line. The message
after opening tells you which one you got. "the script has no source map"
means the build ships no maps; "the source map could not be loaded" means
the script names a map that cannot be fetched or read; "DevTools has not loaded
the original file" means the map exists but DevTools did not load it. DevTools can only show your original
file when the app ships source maps. Turn them on in the app's build: Vite
`build: { sourcemap: true }`, webpack `devtool: 'source-map'`. Keep the
DevTools setting "JavaScript source maps" on (Settings > Preferences >
Sources). To edit the files on disk from Sources, also set up Automatic
Workspace Folders (localhost only, Chrome 135 or later) or add the folder in
Sources > Workspace. Minified production
builds without maps cannot be traced back to the original class.

**Open in editor says "Opened" or "Sent" but the editor shows nothing.** Open the
project in the editor. "Sent … to VS Code" only means Chrome took the link:
check that the editor is installed and that you allowed Chrome to open it. For JetBrains IDEs, "did not open the file" means the
IDE refused the request: search its Settings for "Allow unsigned requests"
and turn it on. "has no open-file service" means the IDE answered but serves
no files to the browser: install the "IDE Remote Control" plugin, or allow
Chrome to open the jetbrains:// link. With
several JetBrains IDEs running, pick the right one under **IDE** in the
settings. Check that the project
root in the settings is the folder your source paths start from (the one with
`src`). Without a saved root the folder from your dev server is used; the
Editor group in the settings shows which one.

**"Could not open the component class in your editor" or "Could not open the
template in your editor".** The text after the colon names the reason. "No
source map for …" and "Could not find this code in the page's scripts": turn
on source maps in the build and reload the page with DevTools open. "… is
outside the project folder …": correct the project root in the settings. "No
JetBrains IDE answers on port …" or "Your editor did not answer": start the
editor, or choose another one in the settings. When the message ends with "The
path is copied.", you can paste the path into the editor's open-file dialog.

**Open in editor opens the settings instead of the file.** No project root
is saved and the dev server publishes none. Type the folder in **Project
root**, or let your dev server serve
`/.well-known/appspecific/com.chrome.devtools.json` (Vite with
`vite-plugin-devtools-json`, Angular CLI 19 or later); the extension reads it
on `localhost`, `*.localhost`, `127.0.0.1` and `[::1]`.

**It broke after a Chrome update.** A bug in Chrome's DevTools can look like
an extension bug. In Chrome 140 to 142, for example, an Aurelia 1 app stopped
updating its views while DevTools was open, with or without the extension
([Discourse 6542](https://discourse.aurelia.io/t/6542); fixed in Chrome 143).
Turn the extension off in `chrome://extensions` and check whether the problem
stays. Update Chrome, then reload the extension in `chrome://extensions` and
reopen DevTools. If the problem is still there, report it with your Chrome
version (`chrome://version`).

**Something else is wrong.** Right-click inside the panel or pane, choose
**Inspect**, and check the console of that DevTools window for errors.

### Known limitations

- In the Services tab, only the selected container's count follows the text
  filter.
- The Store tab does not remember the selected store between sessions.
- Log changes to console and Pause when it changes work only on properties that already have an observer; the
  extension never creates one.
- The Reactivity section shows a getter's reads as of its last run. A plain
  attribute value (`label="Main Counter"`)
  creates no binding, so it reads "not bound".
- The Performance panel track misses the first app activation of a "Reload
  and record".
- In the Router tab, hooks of a lazy route are listed only after the route
  has loaded, and Open in Sources is unavailable until then.
- The Messaging tab reads the root event aggregator and the ones component
  containers already hold, never creating one, and shows router channels as
  a count only. Subscribe sites, and the callback
  inside a `subscribeOnce`, are known only for subscriptions made after
  DevTools attached, which is after the app started; reload the page or use
  **Reload and record** in the Timeline.
- Chrome gives extensions no way to switch to the Console panel; Log to
  console opens the Console drawer instead.
- Profiler waiting time runs from a hook returning its promise to the promise
  settling, so other work the page did meanwhile counts as waiting.
- On Aurelia 1 and Aurelia 2, Check for leaks can list a removed component
  with "No reason the extension can see" that nothing holds but Chrome has
  not freed yet; press **Start again** to confirm.
- The tabs other than Components show one frame's app at a time. Of two
  iframes with the same URL, only the first is listed. `about:blank` and
  `srcdoc` iframes are not listed: DevTools can only reach a frame by its URL.
- An app that starts more than 3 seconds after the page has loaded shows no
  "Subscribed at" for subscriptions made at startup and no time travel in the
  Store tab.
