export const isArray = Array.isArray;
export const getProto = Object.getPrototypeOf;
export const ownDesc = Object.getOwnPropertyDescriptor;
export const isObject = (value: unknown): value is Record<PropertyKey, any> => value !== null && (typeof value === 'object' || typeof value === 'function');
export const sizeOf = (list: any): number => list?.size ?? list?.length ?? 0;
