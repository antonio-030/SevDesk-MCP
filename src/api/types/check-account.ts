import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskCheckAccount extends SevDeskBaseObject {
  readonly objectName: 'CheckAccount';
  readonly name: string;
  readonly type: string;
  readonly importType: string | null;
  readonly currency: string;
  readonly defaultAccount: string;
  readonly status: string;
  readonly bankServer: string | null;
  readonly autoMapTransactions: string | null;
}

export interface SevDeskCheckAccountTransaction extends SevDeskBaseObject {
  readonly objectName: 'CheckAccountTransaction';
  readonly valueDate: string;
  readonly entryDate: string | null;
  readonly paymtPurpose: string | null;
  readonly amount: string;
  readonly payeePayerName: string | null;
  readonly checkAccount: ModelReference;
  readonly status: string;
  readonly enshrined: string | null;
  readonly sourceTransaction: ModelReference | null;
  readonly targetTransaction: ModelReference | null;
}
