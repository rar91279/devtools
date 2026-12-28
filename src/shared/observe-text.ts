import type { Property } from './types';

const MODE_DIRECTIONS: Record<string, string> = {
  oneTime: 'set once from the parent',
  toView: 'parent → component',
  fromView: 'component → parent',
  twoWay: 'parent ⇄ component',
};

/** "twoWay: parent ⇄ component"; `element` names a DOM target instead of a component */
export function modeTitle(mode: string | null | undefined, target: 'component' | 'element' = 'component'): string {
  const direction = mode ? MODE_DIRECTIONS[mode] : undefined;
  if (!direction) return '';
  return `${mode}: ${target === 'element' ? direction.replace('component', 'element') : direction}`;
}

const CLASS_PREVIEW = /^[A-Za-z_$][\w$]* \{/;

/** Functions, DOM nodes, class instances and injected services are code, not view state: nobody expects them to update the view */
export function isCodeField({ name, type, value, observe }: Property, injected: readonly string[]): boolean {
  if (observe !== 'none') return false;
  if (type === 'function' || type === 'node') return true;
  return (type === 'object' && CLASS_PREVIEW.test(String(value))) || injected.includes(name);
}

const FROM_VIEW_TITLE = 'Written by the view (fromView); changing it in code updates nothing.';

/** The dotted underline of a name; a field only the view writes works as meant and has only the title */
export const markClass = (title: string | null): string => (title && title !== FROM_VIEW_TITLE ? 'not-observed' : '');

export const METHOD_READS = 'Reads inside a method called from the template are not observed.';
const fixOf = (version: number | null) => (version === 1 ? 'Bind it directly or make it @observable (or use BindingEngine.propertyObserver).' : 'Bind it directly, make it @observable, or @watch it.');

/** Why the view does not follow a property; null when Aurelia observes it; `fromView`: its only bindings write it from the view */
export function observeTitle(name: string, observe: Property['observe'], version: number | null, fromView = false): string | null {
  if (observe === 'none') return fromView ? FROM_VIEW_TITLE : `Not observed: changing ${name} does not update the view. ${fixOf(version)} ${METHOD_READS}`;
  if (observe === 'unread') return `Not read by this component's view: changing ${name} runs its change callback, if it has one, but updates nothing here.`;
  if (observe !== 'dirty') return null;
  return version === 1
    ? `Dirty-checked: Aurelia re-reads ${name} every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change.`
    : `Dirty-checked: Aurelia cannot observe ${name} (its getter is not configurable) and re-reads it on a timer.`;
}

/** Why a value has no Log changes and no Pause */
export const watchTitle = ({ name, watchReason }: Pick<Property, 'name' | 'watchReason'>): string | null => {
  if (!watchReason) return null;
  return watchReason === 'getter'
    ? `${name} is a getter that nothing observes. Its changes can be logged once a binding reads it.`
    : `Changes of ${name} cannot be logged: it is read-only, not enumerable or in a frozen object.`;
};

/** The same reason as what follows the name of the property; METHOD_READS stands once below all of them */
export const explainText = (observe: Property['observe'], version: number | null): string | null =>
  observeTitle('it', observe, version)
    ?.replace(` ${METHOD_READS}`, '')
    .replace(/^(.)([^:]*): (.)/, (_, first: string, rest: string, next: string) => `${first.toLowerCase()}${rest}. ${next.toUpperCase()}`) ?? null;
