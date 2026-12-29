import { registeredInstance } from '@/hook/di';
import { elementLabel } from '@/hook/overlay';
import { i18nService } from '@/hook/plugins/i18n';
import { isValidationController } from '@/hook/plugins/validation';
import { viewsOf, walkRendered, walkV1Controllers } from '@/hook/tree';
import { resultOf, valueText } from '@/hook/updates';
import { componentName, eventAggregatorOf, v1Instance, v1Records, v1Roots } from '@/hook/v1';
import { createPatches } from '@/hook/vm-hooks';
import { namesSecret, previewHolds } from '@/shared/hide-secrets';

/** The helpers of the hook's pluginKit() that hold no state; a test adds the records, ids and listeners of its page */
export const KIT_HELPERS = { componentName, createPatches, elementLabel, eventAggregatorOf, i18nService, isValidationController, namesSecret, previewHolds, registeredInstance, resultOf, v1Instance, v1Records, v1Roots, valueText, viewsOf, walkRendered, walkV1Controllers };
