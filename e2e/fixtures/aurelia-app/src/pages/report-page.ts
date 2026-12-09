import { ReportQuarter } from './report-quarter';

export class ReportPage {
  static routes = [{ path: ':quarter', component: ReportQuarter, title: 'Quarter' }];

  heading = 'Reports';
}
