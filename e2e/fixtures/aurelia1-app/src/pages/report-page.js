import { PLATFORM } from 'aurelia-pal';

export class ReportPage {
  constructor() {
    this.heading = 'Reports';
  }

  configureRouter(config) {
    config.map([
      { route: '', name: 'summary', moduleId: PLATFORM.moduleName('pages/report-summary', 'reports'), title: 'Summary' },
      { route: ':quarter', name: 'quarter', moduleId: PLATFORM.moduleName('pages/report-quarter', 'reports'), title: 'Quarter' },
    ]);
  }
}
