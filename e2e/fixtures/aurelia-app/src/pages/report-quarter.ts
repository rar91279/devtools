import type { Params } from '@aurelia/router';

export class ReportQuarter {
  quarter = '';

  loading(params: Params) {
    this.quarter = params.quarter ?? '';
  }
}
