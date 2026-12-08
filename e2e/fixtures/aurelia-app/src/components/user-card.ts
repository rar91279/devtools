import { bindable } from 'aurelia';

export class UserCard {
  @bindable name = '';
  @bindable email = '';
  @bindable role = 'user';

  get initials() {
    return this.name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase();
  }

  get isAdmin() {
    return this.role === 'admin';
  }

  get displayName() {
    return this.name;
  }

  set displayName(value: string) {
    this.name = value;
  }

  readonly #contact = { email: '', role: '' };

  get contact() {
    this.#contact.email = this.email;
    this.#contact.role = this.role;
    return this.#contact;
  }

  set contact(value: { email: string; role: string }) {
    this.email = value.email;
    this.role = value.role;
  }
}
