import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskContact extends SevDeskBaseObject {
  readonly objectName: 'Contact';
  readonly customerNumber: string | null;
  readonly name: string | null;
  readonly surename: string;
  readonly familyname: string;
  readonly titel: string | null;
  readonly category: ModelReference | null;
  readonly description: string | null;
  readonly academicTitle: string | null;
  readonly gender: string | null;
  readonly name2: string;
  readonly birthday: string | null;
  readonly vatNumber: string | null;
  readonly bankAccount: string | null;
  readonly bankNumber: string | null;
  readonly defaultCashbackTime: string | null;
  readonly defaultCashbackPercent: string | null;
  readonly defaultTimeToPay: string | null;
  readonly taxNumber: string | null;
  readonly taxSet: ModelReference | null;
  readonly defaultDiscountAmount: string | null;
  readonly defaultDiscountPercentage: string | null;
  readonly buyerReference: string | null;
  readonly governmentAgency: string | null;
}

export interface ContactCreateParams {
  readonly category: { id: number; objectName: 'Category' };
  readonly surename?: string;
  readonly familyname?: string;
  readonly titel?: string;
  readonly description?: string;
  readonly academicTitle?: string;
  readonly gender?: string;
  readonly name2?: string;
  readonly birthday?: string;
  readonly vatNumber?: string;
  readonly bankAccount?: string;
  readonly bankNumber?: string;
  readonly defaultTimeToPay?: number;
  readonly taxNumber?: string;
  readonly buyerReference?: string;
  readonly governmentAgency?: string;
}

export interface ContactUpdateParams extends Partial<ContactCreateParams> {}

/** SevDesk contact categories */
export const CONTACT_CATEGORIES = {
  SUPPLIER: 2,
  CUSTOMER: 3,
  PARTNER: 4,
  PROSPECT: 28,
} as const;
