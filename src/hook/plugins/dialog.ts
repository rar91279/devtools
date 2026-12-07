import type { PluginRegistration } from '../plugins';
import { componentName as controllerName } from '../v1';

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
  if (!service || !Array.isArray(service.controllers)) return null;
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
        return { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Lock', 'Order'], rows } }] };
      }
      const rows = dialogs.map((dialog, order) => {
        const options = dialog?.settings?.options ?? {};
        return [componentName(dialog), options.modal ?? '', options.lock ?? '', order];
      });
      return { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Modal', 'Lock', 'Order'], rows } }] };
    },
  };
}
