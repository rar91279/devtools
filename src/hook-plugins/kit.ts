import type { AppRecord } from '../hook/apps';
import type { registeredInstance } from '../hook/di';
import type { listen } from '../hook/listen';
import type { callerStack } from '../hook/origins';
import type { elementLabel } from '../hook/overlay';
import type { i18nService } from '../hook/plugins/i18n';
import type { isValidationController } from '../hook/plugins/validation';
import type { viewsOf, walkRendered, walkV1Controllers } from '../hook/tree';
import type { resultOf, valueText } from '../hook/updates';
import type { componentName, eventAggregatorOf, v1Instance, v1Records, v1Roots } from '../hook/v1';
import type { createPatches } from '../hook/vm-hooks';
import type { namesSecret, previewHolds } from '../shared/hide-secrets';

export const v2Roots = (records: AppRecord[]): any[] => records.filter((record) => record.version === 2).map((record) => record.aurelia?.root?.controller).filter(Boolean);

/** The hook's own helpers, handed over by pluginKit() so they are not bundled twice */
export interface PluginKit {
  appRecords: () => AppRecord[];
  getInstanceId: (controller: any) => string;
  listen: typeof listen;
  record: (label: string, row: unknown) => void;
  callerStack: typeof callerStack;
  componentName: typeof componentName;
  createPatches: typeof createPatches;
  elementLabel: typeof elementLabel;
  eventAggregatorOf: typeof eventAggregatorOf;
  i18nService: typeof i18nService;
  isValidationController: typeof isValidationController;
  namesSecret: typeof namesSecret;
  previewHolds: typeof previewHolds;
  registeredInstance: typeof registeredInstance;
  /** Missing in the hook of an older build */
  resultOf?: typeof resultOf;
  v1Instance: typeof v1Instance;
  v1Records: typeof v1Records;
  v1Roots: typeof v1Roots;
  /** Missing in the hook of an older build */
  valueText?: typeof valueText;
  viewsOf: typeof viewsOf;
  walkRendered: typeof walkRendered;
  walkV1Controllers: typeof walkV1Controllers;
}
