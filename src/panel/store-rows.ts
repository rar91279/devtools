import type { PanelTimelineRow, StoreActionRecord } from '../shared/types';
import { stringifyHidden } from '../shared/hide-secrets';
import { actionLabel, actionPayload } from '../sidebar/store-format';

const DEFAULT_STORE = 'default';
/** What a store log holds beside the actions of the app */
const OWN_ENTRIES = ['@init', '@attached', '@import', '@edit'];

export const isOwnEntry = ({ action }: StoreActionRecord): boolean => OWN_ENTRIES.includes((action as { type?: string } | null)?.type ?? '');

export const storeRowId = (store: string, index: number): string => `store:${store}:${index}`;

export const storeOfRow = (row: PanelTimelineRow): string => String(row.detail?.store ?? DEFAULT_STORE);

/** The Timeline row of a store action. Hidden values leave it here, so neither its name nor its payload holds them */
export function storeRow({ store, index, t, action, cause }: StoreActionRecord, hide: RegExp | null): PanelTimelineRow {
  const shown: unknown = hide && action && typeof action === 'object' ? JSON.parse(stringifyHidden(action, hide)) : action;
  const payload = actionPayload(shown);
  return {
    id: storeRowId(store, index),
    seq: index,
    layer: 'store',
    t,
    title: actionLabel(shown),
    ...(payload !== undefined && { payload }),
    ...(store !== DEFAULT_STORE && { detail: { store } }),
    ...(cause?.rowId && { cause }),
  };
}
