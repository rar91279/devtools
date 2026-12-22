import { I18nConfiguration } from '@aurelia/i18n';
import { ValidationHtmlConfiguration } from '@aurelia/validation-html';
import { DialogConfigurationStandard } from '@aurelia/dialog';
import { FixtureDialog } from './components/fixture-dialog';

const resources = {
  en: { translation: { forms: { title: 'Forms', name: 'Name', subtitle: 'Fill it in' } } },
  de: { translation: { forms: { title: 'Formulare', name: 'Name' } } },
};

export const PluginsConfiguration = [
  I18nConfiguration.customize((options) => {
    options.initOptions = { lng: 'en', fallbackLng: 'en', supportedLngs: ['en', 'de'], resources };
  }),
  ValidationHtmlConfiguration,
  DialogConfigurationStandard,
  FixtureDialog,
];

/** A third-party style plugin that uses only the page API: it registers now and again when the hook says it is ready */
export function registerFixturePlugin() {
  const cart = { items: 2 };
  let record: ((row: { title: string; detail?: Record<string, unknown> }) => void) | null = null;
  const register = () =>
    window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
      detail: {
        id: 'cart',
        label: 'Cart',
        version: '1.2.0',
        api: 2,
        panel: () => ({ sections: [{ title: 'Cart', rows: [{ label: 'Items', value: cart.items, edit: 'items' }] }], actions: [{ id: 'add', label: 'Add item' }] }),
        onAction: (actionId: string) => {
          if (actionId !== 'add') return;
          cart.items++;
          record?.({ title: 'Item added', detail: { items: cart.items } });
        },
        onEdit: (editId: string, value: unknown) => {
          if (!Number.isInteger(value) || (value as number) < 0) throw new Error('Items must be a whole number');
          if (editId === 'items') cart.items = value as number;
        },
        timeline: (next: typeof record) => {
          record = next;
        },
      },
    }));
  register();
  window.addEventListener('aurelia-devtools-ready', register);
}
