import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskCommunicationWay extends SevDeskBaseObject {
  readonly objectName: 'CommunicationWay';
  readonly contact: ModelReference;
  readonly type: string;
  readonly value: string;
  readonly key: ModelReference | null;
  readonly main: string;
}

/** SevDesk communication way type values */
export const COMMUNICATION_WAY_TYPES = {
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
  WEB: 'WEB',
  MOBILE: 'MOBILE',
  FAX: 'FAX',
} as const;

/**
 * CommunicationWayKey IDs — these define the subcategory (e.g. "work email" vs "private email").
 * Common IDs (may vary by account):
 *  1 = Work, 2 = Private, 3 = Fax, 4 = Mobile, 5 = Other
 */
export const COMMUNICATION_WAY_KEYS = {
  WORK: 1,
  PRIVATE: 2,
  FAX: 3,
  MOBILE: 4,
  OTHER: 5,
} as const;
