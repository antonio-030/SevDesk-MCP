import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskVoucher extends SevDeskBaseObject {
  readonly objectName: 'Voucher';
  readonly voucherDate: string;
  readonly supplier: ModelReference | null;
  readonly supplierName: string | null;
  readonly description: string | null;
  readonly payDate: string | null;
  readonly status: string;
  readonly sumNet: string;
  readonly sumTax: string;
  readonly sumGross: string;
  readonly sumNetAccounting: string;
  readonly sumTaxAccounting: string;
  readonly sumGrossAccounting: string;
  readonly taxType: string;
  readonly creditDebit: string;
  readonly voucherType: string;
  readonly currency: string;
  readonly propertyForeignCurrencyDeadline: string | null;
  readonly propertyExchangeRate: string | null;
  readonly paidAmount: number | null;
  readonly enshrined: string | null;
  readonly document: ModelReference | null;
  readonly costCentre: ModelReference | null;
}

export interface VoucherPosition {
  readonly id: string;
  readonly objectName: 'VoucherPos';
  readonly accountingType: ModelReference;
  readonly estimatedAccountingType: ModelReference | null;
  readonly taxRate: string;
  readonly net: string | boolean;
  readonly sumNet: string;
  readonly sumGross: string;
  readonly comment: string | null;
}

export interface VoucherCreatePosition {
  readonly accountingType: { id: number; objectName: 'AccountingType' };
  readonly estimatedAccountingType?: { id: number; objectName: 'AccountingType' };
  readonly taxRate: number;
  readonly sum: number;
  readonly net: boolean;
  readonly comment?: string;
}

export interface VoucherCreateParams {
  readonly voucher: {
    readonly objectName: 'Voucher';
    readonly voucherDate: string;
    readonly supplier?: { id: number; objectName: 'Contact' } | null;
    readonly supplierName?: string | null;
    readonly description?: string;
    readonly status: number;
    readonly taxType: string;
    readonly creditDebit: string;
    readonly voucherType: string;
    readonly currency?: string;
    readonly mapAll: true;
  };
  readonly voucherPosSave: readonly VoucherCreatePosition[];
  readonly voucherPosDelete?: null;
}

export const VOUCHER_STATUS = {
  DRAFT: '50',
  UNPAID: '100',
  PAID: '1000',
} as const;

export const VOUCHER_CREDIT_DEBIT = {
  CREDIT: 'C',
  DEBIT: 'D',
} as const;
