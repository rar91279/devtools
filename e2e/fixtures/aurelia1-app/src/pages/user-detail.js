export class UserDetail {
  constructor() {
    this.id = '';
  }

  canActivate() {
    return true;
  }

  // users/fail is the route whose navigation errors
  activate(params) {
    if (params.id === 'fail') throw new Error('User fail could not be loaded');
    this.id = params.id ?? '';
  }
}
