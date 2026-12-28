import type { PanelTimelineRow, StoreActionRecord } from '../shared/types';
import { stringifyHidden } from '../shared/hide-secrets';
import { actionLabel, actionPayload } from '../sidebar/store-format';

const DEFAULT_STORE = 'default';
/** What a store log holds beside the actions of the app */
const OWN_ENTRIES = ['@init', '@attached', '@import', '@edit'];

export const isOwnEntry = ({ action }: StoreActionRecord): boolean => OWN_ENTRIES.includes((action as { type?: string } | null)?.type ?? '');

/** With the time, since a store counts from the start again when its app starts again without a reload */
export const storeRowId = ({ store, index, t }: StoreActionRecord): string => `store:${store}:${index}:${t}`;

export const storeOfRow = (row: PanelTimelineRow): string => String(row.detail?.store ?? DEFAULT_STORE);

/** The Timeline row of a store action. Hidden values leave it here, so neither its name nor its payload holds them */
export function storeRow(record: StoreActionRecord, hide: RegExp | null): PanelTimelineRow {
  const { store, index, t, action, cause } = record;
  const shown: unknown = hide && action && typeof action === 'object' ? JSON.parse(stringifyHidden(action, hide)) : action;
  const payload = actionPayload(shown);
  return {
    id: storeRowId(record),
    seq: index,
    layer: 'store',
    t,
    title: actionLabel(shown),
    ...(payload !== undefined && { payload }),
    ...(store !== DEFAULT_STORE && { detail: { store } }),
    ...(cause?.rowId && { cause }),
  };
}
