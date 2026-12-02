import { DI } from 'aurelia';
import { SidebarDebugHost } from './sidebar-debug-host';

export const IDebugHost = DI.createInterface<SidebarDebugHost>('IDebugHost', (x) => x.aliasTo(SidebarDebugHost));
