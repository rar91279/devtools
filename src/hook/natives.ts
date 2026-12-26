export const isArray = Array.isArray;
export const getProto = Object.getPrototypeOf;
export const ownDesc = Object.getOwnPropertyDescriptor;
export const isObject = (value: unknown): value is Record<PropertyKey, any> => value !== null && (typeof value === 'object' || typeof value === 'function');
/** Aurelia 2: the controller of the custom element hosted on a node */
export const hostedV2 = (node: any): any => node?.$au?.['au:resource:custom-element'];
export const sizeOf = (list: any): number => list?.size ?? list?.length ?? 0;
export const isFunction = (value: unknown): value is ((...args: any[]) => any) & Record<PropertyKey, any> => typeof value === 'function';
export const isString = (value: unknown): value is string => typeof value === 'string';
export const METADATA: symbol = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');
