import { customElement, newInstanceForScope, resolve } from 'aurelia';
import { IValidationRules } from '@aurelia/validation';
import { IValidationController, ValidationHtmlConfiguration } from '@aurelia/validation-html';

@customElement({
  name: 'sign-up',
  template: `
    <label>Name <input class="name" value.bind="name & validate"></label>
    <label>Email <input class="email" value.bind="email & validate"></label>
    <button type="button" class="save" click.trigger="save()">Save</button>
    <p class="saved" if.bind="saved">Saved</p>`,
})
export class SignUp {
  name = 'Ann';
  email = '';
  saved = false;
  private readonly validation = resolve(newInstanceForScope(IValidationController));

  constructor() {
    resolve(IValidationRules).on(this).ensure('name').required().ensure('email').required();
  }

  async save() {
    this.saved = (await this.validation.validate()).valid;
  }
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <sign-up></sign-up>`,
  dependencies: [SignUp],
})
export class NewsletterApp {
  title = 'Newsletter';
}

export const plugins = [ValidationHtmlConfiguration];

export { NewsletterApp as App };
