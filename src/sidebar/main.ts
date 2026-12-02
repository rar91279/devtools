import Aurelia from 'aurelia';

import './tokens.css';
import './sidebar-app.css';
import { PropertyList } from './components/property-list';
import { StateNotice } from './components/state-notice';
import { SidebarApp } from './sidebar-app';

new Aurelia().register(PropertyList, StateNotice).app(SidebarApp).start();
