import { resolve } from 'aurelia';
import { ICurrentRoute } from '@aurelia/router';
import { pluginsOn } from '../plugins-switch';

// Resolving ICurrentRoute makes the router keep it updated, so the hook reads the header from it
export class NavBar {
  readonly route = resolve(ICurrentRoute);
  readonly pluginsOn = pluginsOn;
}
