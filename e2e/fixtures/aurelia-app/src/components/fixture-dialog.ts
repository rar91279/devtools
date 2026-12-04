import { resolve } from 'aurelia';
import { IDialogController } from '@aurelia/dialog';

export class FixtureDialog {
  private readonly dialog = resolve(IDialogController);

  close() {
    void this.dialog.ok();
  }
}
