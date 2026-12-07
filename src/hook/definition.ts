import type { DefinitionInfo } from '../shared/types';
import { v1ComponentType } from './v1';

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

const shadowMode = (uses: boolean, options: { mode?: string } | null | undefined): DefinitionInfo['shadow'] =>
  uses ? (options?.mode === 'closed' ? 'closed' : 'open') : 'none';

// Public definition fields only: Aurelia 2 CustomElementDefinition/CustomAttributeDefinition, Aurelia 1 HtmlBehaviorResource
export function definitionInfo(controller: Controller): DefinitionInfo | null {
  const behavior = controller?.behavior;
  if (behavior) {
    const isElement = !!behavior.elementName;
    return {
      name: String(behavior.elementName ?? behavior.attributeName ?? ''),
      aliases: null,
      containerless: isElement ? !!behavior.containerless : null,
      shadow: isElement ? shadowMode(!!behavior.usesShadowDOM, behavior.shadowDOMOptions) : null,
      hasSlots: null,
      capture: null,
      dependencies: null,
      watches: null,
      hasType: v1ComponentType(controller) !== null,
    };
  }
  const definition = controller?.definition;
  if (!definition) return null;
  const isElement = controller.vmKind === 'customElement';
  return {
    name: String(definition.name ?? ''),
    aliases: Array.isArray(definition.aliases) ? definition.aliases.map(String) : null,
    containerless: isElement ? !!definition.containerless : null,
    shadow: isElement ? shadowMode(!!definition.shadowOptions, definition.shadowOptions) : null,
    hasSlots: isElement ? !!definition.hasSlots : null,
    capture: isElement ? !!definition.capture : null,
    dependencies: Array.isArray(definition.dependencies) ? definition.dependencies.map(resourceName) : null,
    watches: Array.isArray(definition.watches) ? definition.watches.length : null,
    hasType: typeof definition.Type === 'function',
  };
}
