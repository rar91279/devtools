import Aurelia from 'aurelia';

import './tokens.css';
import './sidebar-app.css';
import { PropertyList } from './components/property-list';
import { StateNotice } from './components/state-notice';
import { InspectorView } from './components/inspector-view';
import { ComponentSearch } from './components/component-search';
import { SettingsPopover } from './components/settings-popover';
import { SidebarApp } from './sidebar-app';

new Aurelia().register(PropertyList, StateNotice, InspectorView, ComponentSearch, SettingsPopover).app(SidebarApp).start();
