import type { ForceInfo, ForceResult } from '../shared/types';
import { isArray, ownDesc } from './natives';

type Obj = any;

// On the binding, not in a map: a map would hold the binding, and through its target the controller
const FORCED = Symbol.for('au-devtools:forced-branch');
export const FORCED_REJECTION = 'Forced by Aurelia DevTools';

interface Saved {
  own: PropertyDescriptor | undefined;
  choice: number;
}

export interface ForceBranchesDeps {
  /** Active or cached controllers only: what the inspector can show */
  getController(id: string): Obj | null;
  /** Any controller still alive and not held out by a leak check */
  getStoredController(id: string): Obj | null;
  bindingOf(controller: Obj, key: string): Obj | null;
  preview(value: unknown): string;
}

const isV1 = (c: Obj) => !!c?.behavior;
const kindOf = (c: Obj): ForceInfo['kind'] | null => {
  if (isV1(c)) return c.behavior.liftsContent && c.behavior.attributeName === 'if' ? 'if' : null;
  const name = c?.vmKind === 'customAttribute' && c.definition?.isTemplateController ? c.definition.name : null;
  return name === 'if' || name === 'switch' || name === 'promise' ? name : null;
};
const keyOf = (c: Obj) => (isV1(c) ? 'condition' : 'value');
const casesOf = (c: Obj): Obj[] => (c.viewModel?.view?.children ?? []).filter((child: Obj) => child.definition?.name === 'case' || child.definition?.name === 'default-case');

function rejected(): Promise<never> {
  const promise = Promise.reject(new Error(FORCED_REJECTION));
  promise.catch(() => {});
  return promise;
}

const NOT_A_BRANCH = { error: 'Only if, switch and promise branches can be forced.' };
const PROMISES = [() => new Promise(() => {}), () => Promise.resolve(undefined), rejected];

export function createForceBranches({ getController, getStoredController, bindingOf, preview }: ForceBranchesDeps) {
  const forced = new Set<string>();

  function choices(controller: Obj, kind: ForceInfo['kind']): string[] {
    if (kind === 'if') return ['Show', 'Hide'];
    if (kind === 'promise') return ['Pending', 'Resolved', 'Rejected'];
    return casesOf(controller).map((c) => {
      if (c.definition.name === 'default-case') return 'default';
      const value = c.viewModel.value;
      return value === null || typeof value !== 'object' ? String(value) : preview(value);
    });
  }

  function valueFor(controller: Obj, kind: ForceInfo['kind'], choice: number): { value: unknown } | null {
    if (kind === 'if') return choice === 0 || choice === 1 ? { value: choice === 0 } : null;
    if (kind === 'promise') return PROMISES[choice] ? { value: PROMISES[choice]() } : null;
    const target = casesOf(controller)[choice];
    if (!target) return null;
    if (target.definition.name === 'default-case') return { value: {} };
    const value = target.viewModel.value;
    return { value: isArray(value) ? value[0] : value };
  }

  function info(controller: Obj): ForceInfo | undefined {
    const kind = kindOf(controller);
    if (!kind) return undefined;
    const saved: Saved | undefined = bindingOf(controller, keyOf(controller))?.[FORCED];
    return { kind, choices: choices(controller, kind), forced: saved ? saved.choice : null };
  }

  /** choice: an index, or with byName one of the words in choices */
  function force(id: string, choice: number | string, byName?: boolean): ForceResult & { choices?: string[] } {
    const controller = getController(id);
    if (!controller) return { error: 'This component is no longer on the page.' };
    const kind = kindOf(controller);
    if (!kind) return NOT_A_BRANCH;
    const words = choices(controller, kind);
    const index = byName ? words.indexOf(String(choice)) : Number(choice);
    // the words of a switch come from the page, so they stay out of the text
    if (index < 0) return { error: `Unknown choice. ${kind === 'switch' ? 'See choices' : `Use ${words.join(', ')}`}.`, choices: words };
    const binding = bindingOf(controller, keyOf(controller));
    if (!binding) return { error: 'This branch has no binding, so it could not be restored. It is not forced.' };
    const next = valueFor(controller, kind, index);
    if (!next) return { error: `No choice ${choice} for ${kind}.` };
    if (!binding[FORCED]) {
      binding[FORCED] = { own: ownDesc(binding, 'updateTarget'), choice: index } satisfies Saved;
      // The app's own writes wait until Restore
      binding.updateTarget = () => {};
    }
    binding[FORCED].choice = index;
    forced.add(id);
    controller.viewModel[keyOf(controller)] = next.value;
    return { ok: true, force: info(controller)! };
  }

  function restoreController(controller: Obj): void {
    const binding = bindingOf(controller, keyOf(controller));
    const saved: Saved | undefined = binding?.[FORCED];
    if (!saved) return;
    delete binding[FORCED];
    if (saved.own) Object.defineProperty(binding, 'updateTarget', saved.own);
    else delete binding.updateTarget;
    if (isV1(controller)) binding.call('Binding:source');
    else binding.handleChange();
  }

  function restore(id: string): ForceResult {
    forced.delete(id);
    const controller = getStoredController(id);
    if (!controller) return { error: 'This component is no longer on the page.' };
    restoreController(controller);
    const force = info(controller);
    return force ? { ok: true, force } : NOT_A_BRANCH;
  }

  function restoreAll(): void {
    for (const id of [...forced]) {
      try {
        restore(id);
      } catch {}
    }
  }

  return { info, force, restore, restoreAll, forcedIds: () => forced };
}
