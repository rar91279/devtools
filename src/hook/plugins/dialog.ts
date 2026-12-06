import type { PluginRegistration } from '../plugins';

const componentName = (dialog: any): string =>
  String(dialog?.controller?.definition?.name ?? dialog?.settings?.component?.name ?? 'anonymous');

// registered: IDialogService is registered but its singleton is not created yet, so no dialog can be open
export function dialogPlugin(found: any, registered = false): PluginRegistration | null {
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
      const rows = dialogs.map((dialog, order) => {
        const options = dialog?.settings?.options ?? {};
        return [componentName(dialog), options.modal ?? '', options.lock ?? '', order];
      });
      return { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Modal', 'Lock', 'Order'], rows } }] };
    },
  };
}
