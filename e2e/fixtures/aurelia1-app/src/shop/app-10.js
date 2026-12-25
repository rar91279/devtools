import { inlineView, NewInstance } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';
import { ValidationController, ValidationRules } from 'aurelia-validation';
import { element } from './element';

const SignUp = element('sign-up', `
  <label>Name <input class="name" value.bind="name & validate"></label>
  <label>Email <input class="email" value.bind="email & validate"></label>
  <button type="button" class="save" click.trigger="save()">Save</button>
  <p class="saved" if.bind="saved">Saved</p>`,
class SignUp {
  static inject = [NewInstance.of(ValidationController)];

  constructor(validation) {
    this.validation = validation;
    this.name = 'Ann';
    this.email = '';
    this.saved = false;
  }

  created() {
    ValidationRules.ensure('name').required().ensure('email').required().on(this);
  }

  async save() {
    this.saved = (await this.validation.validate()).valid;
  }
});

export const elements = [SignUp];
export const plugins = { addTo: (use) => use.plugin(PLATFORM.moduleName('aurelia-validation')) };

export class App {
  title = 'Newsletter';
}
inlineView(`<template>
  <h1>\${title}</h1>
  <sign-up></sign-up>
</template>`)(App);
