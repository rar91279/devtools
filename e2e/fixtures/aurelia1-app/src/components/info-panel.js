import { PLATFORM } from 'aurelia-pal';

// Bundles help-text for the <require> in info-panel.html without making it global
PLATFORM.moduleName('components/help-text');

// Its slot has default content with a component; panels-page shows it once with it and once filled
export class InfoPanel {
  constructor() {
    this.title = 'Info';
    this.hint = 'Default help';
  }

  more() {
    this.hint += '!';
  }
}
