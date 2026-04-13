import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskContactAddress extends SevDeskBaseObject {
  readonly objectName: 'ContactAddress';
  readonly contact: ModelReference;
  readonly street: string | null;
  readonly zip: string | null;
  readonly city: string | null;
  readonly country: ModelReference | null;
  readonly category: ModelReference | null;
  readonly name: string | null;
  readonly name2: string | null;
  readonly name3: string | null;
  readonly name4: string | null;
}

/** SevDesk contact address category IDs */
export const CONTACT_ADDRESS_CATEGORIES = {
  INVOICE: 47,
  DELIVERY: 48,
  POSTAL: 49,
  PICKUP: 50,
} as const;
