import type { DefinitionInfo, WatchInfo } from '../shared/types';
import { v1Aliases, v1ComponentType } from './v1';
import { isArray } from './natives';
import { classNameOf } from './resources';

type Controller = any;

const METADATA: symbol = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');

function resourceName(dependency: any): string {
  if (typeof dependency?.$au?.name === 'string') return dependency.$au.name;
  const metadata = dependency?.[METADATA];
  for (const key in metadata ?? {}) {
    if (key.startsWith('au:resource:') && typeof metadata[key]?.name === 'string') return metadata[key].name;
  }
  return typeof dependency === 'function' && dependency.name ? dependency.name : typeof dependency;
}

const V1_RESOURCE_MAPS = ['elements', 'attributes', 'valueConverters', 'bindingBehaviors'] as const;

// aurelia-templating gives each view its own ViewResources under the global ones; its own entries are the <require>s, plus the component itself for a routed or root view
function v1Dependencies(controller: Controller): string[] | null {
  const resources = controller.view?.resources;
  if (!resources) return null;
  if (!resources.parent) return [];
  return V1_RESOURCE_MAPS.flatMap((field) => {
    const map = resources[field] ?? {};
    const own = new Map<unknown, string>();
    for (const name in map) {
      const entry = map[name];
      if (entry === controller.behavior || own.has(entry)) continue;
      const canonical = entry?.elementName ?? entry?.attributeName ?? name;
      own.set(entry, name === canonical || v1Aliases(entry).includes(name) ? canonical : `${name} (${canonical})`);
    }
    return [...own.values()];
  });
}

const shadowMode = (uses: boolean, options: { mode?: string } | null | undefined): DefinitionInfo['shadow'] =>
  uses ? (options?.mode === 'closed' ? 'closed' : 'open') : 'none';

const watchInfo = ({ expression, callback }: { expression: unknown; callback: unknown }): WatchInfo => ({
  expression: typeof expression === 'function' ? 'function' : String(expression),
  callback: typeof callback === 'function' ? callback.name || null : String(callback),
  callbackIsMember: typeof callback !== 'function',
});

// Public definition fields only: Aurelia 2 CustomElementDefinition/CustomAttributeDefinition, Aurelia 1 HtmlBehaviorResource
export function definitionInfo(controller: Controller): DefinitionInfo | null {
  const behavior = controller?.behavior;
  if (behavior) {
    const isElement = !!behavior.elementName;
    const Type = v1ComponentType(controller);
    return {
      name: String(behavior.elementName ?? behavior.attributeName ?? ''),
      aliases: isElement ? null : v1Aliases(behavior),
      containerless: isElement ? !!behavior.containerless : null,
      shadow: isElement ? shadowMode(!!behavior.usesShadowDOM, behavior.shadowDOMOptions) : null,
      // view.slots holds the emulated light-DOM slots; the compiler swaps those for anchors, so only native <slot>s remain in the template
      hasSlots: isElement && controller.view ? !!controller.view.viewFactory?.template?.querySelector?.('slot') : null,
      capture: null,
      dependencies: isElement ? v1Dependencies(controller) : null,
      watches: null,
      hasType: Type !== null,
      className: classNameOf(Type),
    };
  }
  const definition = controller?.definition;
  if (!definition) return null;
  const isElement = controller.vmKind === 'customElement';
  let root = controller;
  while (root.parent) root = root.parent;
  return {
    name: String(definition.name ?? ''),
    aliases: isArray(definition.aliases) ? definition.aliases.map(String) : null,
    containerless: isElement ? !!definition.containerless : null,
    shadow: isElement ? shadowMode(!!definition.shadowOptions, definition.shadowOptions) : null,
    hasSlots: isElement ? !!definition.hasSlots : null,
    capture: isElement ? !!definition.capture : null,
    dependencies: isArray(definition.dependencies) ? definition.dependencies.map(resourceName) : null,
    watches: isArray(definition.watches) ? definition.watches.map(watchInfo) : null,
    hasType: typeof definition.Type === 'function',
    className: classNameOf(definition.Type),
    // Aurelia.hydrate() keeps ssrScope on the root and on every element that adopted server HTML
    ...(isElement && root.ssrScope && { ssr: controller.ssrScope ? 'adopted' : 'client' }),
  };
}
