import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskCreditNote extends SevDeskBaseObject {
  readonly objectName: 'CreditNote';
  readonly creditNoteNumber: string;
  readonly contact: ModelReference | null;
  readonly creditNoteDate: string;
  readonly header: string | null;
  readonly headText: string | null;
  readonly footText: string | null;
  readonly timeToPay: string | null;
  readonly addressName: string | null;
  readonly addressStreet: string | null;
  readonly addressZip: string | null;
  readonly addressCity: string | null;
  readonly addressCountry: ModelReference | null;
  readonly status: string;
  readonly taxRate: string;
  readonly taxText: string;
  readonly taxType: string;
  readonly sendDate: string | null;
  readonly currency: string;
  readonly sumNet: string;
  readonly sumTax: string;
  readonly sumGross: string;
  readonly sumDiscounts: string;
  readonly paidAmount: number | null;
  readonly showNet: string;
  readonly sendType: string | null;
  readonly bookingCategory: string | null;
}

export const CREDIT_NOTE_STATUS = {
  DRAFT: '100',
  OPEN: '200',
  PAID: '1000',
} as const;
