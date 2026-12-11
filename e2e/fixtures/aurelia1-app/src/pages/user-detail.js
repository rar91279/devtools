export class UserDetail {
  constructor() {
    this.id = '';
    this.user = null;
  }

  canActivate() {
    return true;
  }

  // users/fail is the route whose navigation errors
  activate(params) {
    if (params.id === 'fail') throw new Error('User fail could not be loaded');
    this.id = params.id ?? '';
    return fetch(`/api/users/${this.id}`)
      .then((response) => response.json())
      .then((user) => {
        this.user = user;
        this.name = user.name;
      });
  }
}
