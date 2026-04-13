import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskInvoice extends SevDeskBaseObject {
  readonly objectName: 'Invoice';
  readonly invoiceNumber: string;
  readonly contact: ModelReference | null;
  readonly invoiceDate: string;
  readonly header: string | null;
  readonly headText: string | null;
  readonly footText: string | null;
  readonly timeToPay: string | null;
  readonly discountTime: string | null;
  readonly discount: string | null;
  readonly addressName: string | null;
  readonly addressStreet: string | null;
  readonly addressZip: string | null;
  readonly addressCity: string | null;
  readonly addressCountry: ModelReference | null;
  readonly payDate: string | null;
  readonly deliveryDate: string | null;
  readonly deliveryDateUntil: string | null;
  readonly status: string;
  readonly smallSettlement: string | null;
  readonly taxRate: string;
  readonly taxText: string;
  readonly taxType: string;
  readonly sendDate: string | null;
  readonly invoiceType: string;
  readonly currency: string;
  readonly sumNet: string;
  readonly sumTax: string;
  readonly sumGross: string;
  readonly sumDiscounts: string;
  readonly sumNetForeignCurrency: string;
  readonly sumTaxForeignCurrency: string;
  readonly sumGrossForeignCurrency: string;
  readonly sumDiscountsForeignCurrency: string;
  readonly paidAmount: number | null;
  readonly customerInternalNote: string | null;
  readonly showNet: string;
  readonly enshrined: string | null;
  readonly sendType: string | null;
  readonly origin: ModelReference | null;
  readonly accountIntervall: string | null;
  readonly accountNextInvoice: string | null;
  readonly reminderTotal: string | null;
  readonly reminderDebit: string | null;
  readonly reminderDeadline: string | null;
  readonly reminderCharge: string | null;
}

export interface InvoicePosition {
  readonly id: string;
  readonly objectName: 'InvoicePos';
  readonly name: string;
  readonly quantity: string;
  readonly price: string;
  readonly priceNet: string;
  readonly priceTax: string;
  readonly priceGross: string;
  readonly unity: ModelReference;
  readonly taxRate: string;
  readonly discount: string | null;
  readonly text: string | null;
  readonly positionNumber: string | null;
}

export interface InvoiceCreatePosition {
  readonly name: string;
  readonly quantity: number;
  readonly price: number;
  readonly unity: { id: number; objectName: 'Unity' };
  readonly taxRate: number;
  readonly text?: string;
  readonly discount?: number;
  readonly positionNumber?: number;
}

export interface InvoiceCreateParams {
  readonly invoice: {
    readonly objectName: 'Invoice';
    readonly contact: { id: number; objectName: 'Contact' };
    readonly invoiceDate: string;
    readonly header?: string;
    readonly headText?: string;
    readonly footText?: string;
    readonly timeToPay?: number;
    readonly discount?: number;
    readonly discountTime?: number;
    readonly deliveryDate?: string;
    readonly deliveryDateUntil?: string;
    readonly status?: number;
    readonly smallSettlement?: boolean;
    readonly taxRate: number;
    readonly taxText: string;
    readonly taxType: string;
    readonly currency: string;
    readonly showNet?: boolean;
    readonly invoiceType: string;
    readonly mapAll: true;
  };
  readonly invoicePosSave: readonly InvoiceCreatePosition[];
  readonly invoicePosDelete?: null;
  readonly discountSave?: readonly unknown[];
  readonly discountDelete?: null;
}

/** SevDesk invoice statuses */
export const INVOICE_STATUS = {
  DRAFT: '100',
  OPEN: '200',
  PAYED: '1000',
  /** partially paid (custom/internal) */
} as const;

/** Common unity IDs in SevDesk */
export const UNITY = {
  PIECE: 1,
  HOUR: 9,
  FLAT_RATE: 11,
  SQUARE_METER: 4,
  KILOGRAM: 7,
  LITER: 10,
} as const;
