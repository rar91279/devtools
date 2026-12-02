import Aurelia from 'aurelia';

import './tokens.css';
import './sidebar-app.css';
import { PropertyList } from './components/property-list';
import { StateNotice } from './components/state-notice';
import { InspectorView } from './components/inspector-view';
import { SidebarApp } from './sidebar-app';

new Aurelia().register(PropertyList, StateNotice, InspectorView).app(SidebarApp).start();
