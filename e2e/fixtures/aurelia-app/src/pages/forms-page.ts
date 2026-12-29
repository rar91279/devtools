import { newInstanceForScope, observable, resolve } from 'aurelia';
import { I18N } from '@aurelia/i18n';
import { IValidationRules } from '@aurelia/validation';
import { IValidationController } from '@aurelia/validation-html';
import { IDialogService } from '@aurelia/dialog';
import { FixtureDialog } from '../components/fixture-dialog';

// Only routed with ?plugins, which registers i18n, validation and dialog
export class FormsPage {
  @observable name = '';
  readonly validation = resolve(newInstanceForScope(IValidationController));
  private readonly i18n = resolve(I18N);
  private readonly dialogs = resolve(IDialogService);

  constructor() {
    resolve(IValidationRules).on(this).ensure('name').required();
  }

  setLocale(locale: string) {
    void this.i18n.setLocale(locale);
  }

  openDialog() {
    void this.dialogs.open({ component: () => FixtureDialog });
  }

  async submit() {
    await this.validation.validate();
  }
}
