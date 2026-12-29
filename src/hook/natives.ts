export const isArray = Array.isArray;
export const getProto = Object.getPrototypeOf;
export const ownDesc = Object.getOwnPropertyDescriptor;
/** A value and its prototypes, nearest first, without Object.prototype */
export function* levelsOf(value: any): Generator<any> {
  for (; value && value !== Object.prototype; value = getProto(value)) yield value;
}
export const isObject = (value: unknown): value is Record<PropertyKey, any> => value !== null && (typeof value === 'object' || typeof value === 'function');
export const CE = 'au:resource:custom-element';
/** Aurelia 2: the controller of the custom element hosted on a node */
export const hostedV2 = (node: any): any => node?.$au?.[CE];
/** Aurelia 2: a key of $au that can hold a custom attribute; the custom element has such a key too */
export const isAttributeKey = (key: string): boolean => key.includes('custom-attribute') || key.startsWith('au:resource:');
/** What the page evaluates an expression against */
export const viewModelOf = (controller: any): any => controller?.viewModel || controller?.instance || controller?.bindingContext;
export const sizeOf = (list: any): number => list?.size ?? list?.length ?? 0;
export const isFunction = (value: unknown): value is ((...args: any[]) => any) & Record<PropertyKey, any> => typeof value === 'function';
export const isString = (value: unknown): value is string => typeof value === 'string';
export const METADATA: symbol = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');
