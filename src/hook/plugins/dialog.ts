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
  return {
    id: 'au:dialog',
    label: 'Dialogs',
    api: 2,
    order: 101,
    panel: () => {
      const dialogs: any[] = service.controllers;
      if (!dialogs.length) return { summary: 'No dialog is open.', sections: [] };
      const picks = choices();
      // aurelia-dialog 1 keeps lock on settings and has no modal
      const rows = dialogs.map((dialog) => {
        const o = version === 1 ? dialog?.settings : dialog?.settings?.options;
        return [componentName(dialog), [o?.modal && 'modal', o?.lock && 'locked'].filter(Boolean).join(', ')];
      });
      return {
        sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'State'], rows } }],
        actions: [{ id: 'close', label: 'Close dialog', ...(picks.length > 1 && { choices: picks, value: picks.at(-1) }) }],
      };
    },
    onAction: (_actionId, value) => {
      const dialog = value === undefined ? service.controllers.at(-1) : service.controllers[choices().indexOf(value)];
      if (!dialog) throw new Error('That dialog is already closed');
      void dialog.cancel();
    },
  };
}
