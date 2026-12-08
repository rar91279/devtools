import { computedFrom } from 'aurelia-framework';

export class UserCard {
  static $resource = { bindables: ['name', 'email', 'role'] };

  constructor() {
    this.name = '';
    this.email = '';
    this.role = 'user';
  }

  get initials() {
    return this.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  }

  get isAdmin() {
    return this.role === 'admin';
  }

  get displayName() {
    return this.name;
  }

  set displayName(value) {
    this.name = value;
  }
}
computedFrom('name')(UserCard.prototype, 'initials', Object.getOwnPropertyDescriptor(UserCard.prototype, 'initials'));
computedFrom('role')(UserCard.prototype, 'isAdmin', Object.getOwnPropertyDescriptor(UserCard.prototype, 'isAdmin'));
