import Aurelia from 'aurelia';

import './tokens.css';
import './sidebar-app.css';
import { PropertyList } from './components/property-list';
import { PluginContent } from './components/plugin-content';
import { StateNotice } from './components/state-notice';
import { InspectorView } from './components/inspector-view';
import { ComponentSearch } from './components/component-search';
import { SettingsPopover } from './components/settings-popover';
import { HighlightSource } from './components/highlight-source';
import { TreeView } from './components/tree-view';
import { ReactivityGraphView } from './components/reactivity-graph-view';
import { SidebarApp } from './sidebar-app';

new Aurelia().register(PropertyList, PluginContent, StateNotice, InspectorView, ComponentSearch, SettingsPopover, HighlightSource, TreeView, ReactivityGraphView).app(SidebarApp).start();
