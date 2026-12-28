import Aurelia from 'aurelia';

import './tokens.css';
import './sidebar-app.css';
import { PropertyList } from './components/property-list';
import { PluginContent } from './components/plugin-content';
import { StateNotice } from './components/state-notice';
import { InspectorView } from './components/inspector-view';
import { SearchRow } from './components/search-row';
import { FlowSteps } from './components/flow-steps';
import { ComponentSearch } from './components/component-search';
import { SettingsPage } from './components/settings-page';
import { HighlightSource } from './components/highlight-source';
import { TreeView } from './components/tree-view';
import { NavAction } from './components/nav-action';
import { CauseText } from './components/cause-text';
import { SidebarApp } from './sidebar-app';

new Aurelia().register(PropertyList, PluginContent, StateNotice, InspectorView, SearchRow, FlowSteps, ComponentSearch, SettingsPage, HighlightSource, TreeView, NavAction, CauseText).app(SidebarApp).start();
