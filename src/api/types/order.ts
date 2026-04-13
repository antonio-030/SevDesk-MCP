import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskOrder extends SevDeskBaseObject {
  readonly objectName: 'Order';
  readonly orderNumber: string;
  readonly contact: ModelReference | null;
  readonly orderDate: string;
  readonly header: string | null;
  readonly headText: string | null;
  readonly footText: string | null;
  readonly timeToPay: string | null;
  readonly addressName: string | null;
  readonly addressStreet: string | null;
  readonly addressZip: string | null;
  readonly addressCity: string | null;
  readonly addressCountry: ModelReference | null;
  readonly deliveryDate: string | null;
  readonly status: string;
  readonly taxRate: string;
  readonly taxText: string;
  readonly taxType: string;
  readonly sendDate: string | null;
  readonly orderType: string;
  readonly currency: string;
  readonly sumNet: string;
  readonly sumTax: string;
  readonly sumGross: string;
  readonly sumDiscounts: string;
  readonly showNet: string;
  readonly sendType: string | null;
  readonly origin: ModelReference | null;
  readonly version: string;
}

/**
 * SevDesk order statuses.
 * Values depend on orderType (AN=Angebot, AB=Auftragsbestaetigung, LI=Lieferschein).
 */
export const ORDER_STATUS = {
  DRAFT: '100',
  DELIVERED: '200',
  ACCEPTED: '500',
  PARTIALLY_CALCULATED: '750',
  CALCULATED: '1000',
} as const;

/** SevDesk order types */
export const ORDER_TYPES = {
  OFFER: 'AN',
  ORDER_CONFIRMATION: 'AB',
  DELIVERY_NOTE: 'LI',
} as const;
