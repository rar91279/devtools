import type { Params } from '@aurelia/router';

export class UserDetail {
  id = '';

  canLoad() {
    return true;
  }

  // users/fail is the e2e route whose navigation errors: @aurelia/router cancels unknown paths instead
  loading(params: Params) {
    if (params.id === 'fail') throw new Error('User fail could not be loaded');
    this.id = params.id ?? '';
  }
}
