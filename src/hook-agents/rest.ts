import type { Judgement } from '../hook/agent-tools';
import { first } from './answer';
import { HIDDEN } from '../shared/hide-secrets';
import type { ComponentNode, ComponentTreeSnapshot } from '../shared/types';
import { keysOf } from '../hook/natives';

const shown = (value: unknown) => (value === undefined ? 'undefined' : value);
const withoutIndex = ({ n, ...row }: { n: number }) => row;

const controllersIn = (nodes: ComponentNode[]): object[] =>
  nodes.flatMap(({ kind, componentId, name, condition, children }) =>
    kind === 'custom-element' ? [] : [...(kind === 'template-controller' ? [{ componentId, name, condition }] : []), ...controllersIn(children)]);

/** The bindings of one component as its template writes them, and the template controllers in it */
export const template: Judgement['template'] = (deps, id, { bindings }, secret) => ({
  bindings: first(bindings.map((binding) => ({
    binding: deps.parts.writtenBinding(binding),
    value: secret && deps.parts.namesSecret(`${binding.expression} ${binding.target}`, secret) ? HIDDEN : binding.type === 'listener' ? undefined : shown(binding.value),
  }))),
  controllers: first(controllersIn(deps.parts.lineOf((deps.tree() as ComponentTreeSnapshot).apps ?? [], id)?.at(-1)?.children ?? [])),
});

/** What a name in the template can resolve to, nearest frame first */
export const scope: Judgement['scope'] = (_deps, _id, { frames }) => ({
  frames: frames.map(({ rows, boundary, ...frame }) => ({ ...frame, names: Object.fromEntries(rows.map(({ name, value }) => [name, shown(value)])) })),
});

/** The validation controllers, all or those of one component */
export const forms: Judgement['forms'] = (deps, id, { controllers, more, orphans }, secret) => ({
  controllers: controllers.filter(({ componentId }) => !id || componentId === id).map((form) => ({
    ...form,
    fields: first(form.fields.map(withoutIndex)),
    errors: form.errors.map((error) => ({
      ...error,
      // a message can hold the value
      message: secret && deps.parts.namesSecret(error.property, secret) ? HIDDEN : error.message,
      value: secret && error.value && deps.parts.hidesPreview(error.property, error.value, secret) ? HIDDEN : error.value,
    })),
  })),
  more: more || undefined,
  withoutController: id ? undefined : first(orphans.map(withoutIndex)),
});

/** The keys without a text, nowhere or only in the current locale */
export const i18n: Judgement['i18n'] = (_deps, _id, { locale, chain, keys, matched }) => {
  const missing: object[] = [];
  const untranslated: object[] = [];
  for (const { key, ns, values } of keys) {
    const locales = keysOf(values);
    if (!locales.length) missing.push({ key, ns });
    else if (!(locale in values)) untranslated.push({ key, ns, locales });
  }
  return { locale, fallbacks: chain.filter((name) => name !== locale), missing: first(missing), untranslated: first(untranslated), truncated: matched > keys.length || undefined };
};
