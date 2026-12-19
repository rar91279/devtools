import type { PluginRegistration } from '../plugins';
import { componentName as controllerName } from '../v1';
import { isArray } from '../natives';

// v2 settings keep `component`; aurelia-dialog 2 keeps `viewModel`, a class or a module id
function componentName(dialog: any): string {
  const named = controllerName(dialog?.controller);
  if (named) return named;
  const type = dialog?.settings?.component ?? dialog?.settings?.viewModel;
  return String((typeof type === 'string' ? type : type?.name) || 'anonymous');
}

// registered: IDialogService is registered but its singleton is not created yet, so no dialog can be open
export function dialogPlugin(found: any, registered = false, version: 1 | 2 = 2): PluginRegistration | null {
  const service = found ?? (registered ? { controllers: [] } : undefined);
  if (!service || !isArray(service.controllers)) return null;
  const choices = (): string[] => service.controllers.map((dialog: any, order: number) => `${order}. ${componentName(dialog)}`);
  const closeAction = () => { const picks = choices(); return [{ id: 'close', label: 'Close dialog', choices: picks, value: picks.at(-1) }]; };
  return {
    id: 'au:dialog',
    label: 'Dialogs',
    api: 2,
    order: 101,
    panel: () => {
      const dialogs: any[] = service.controllers;
      if (!dialogs.length) return { sections: [{ title: 'Open dialogs', rows: [{ label: 'No open dialogs', value: '' }] }] };
      if (version === 1) {
        const rows = dialogs.map((dialog, order) => [componentName(dialog), dialog?.settings?.lock ?? '', order]);
        return { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Lock', 'Order'], rows } }], actions: closeAction() };
      }
      const rows = dialogs.map((dialog, order) => {
        const options = dialog?.settings?.options ?? {};
        return [componentName(dialog), options.modal ?? '', options.lock ?? '', order];
      });
      return { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Modal', 'Lock', 'Order'], rows } }], actions: closeAction() };
    },
    onAction: (_actionId, value) => {
      const dialog = service.controllers[choices().indexOf(value ?? '')];
      if (!dialog) throw new Error('That dialog is already closed');
      void dialog.cancel();
    },
  };
}
