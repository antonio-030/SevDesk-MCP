import type { ModelReference, SevDeskBaseObject } from './common.js';

export interface SevDeskPart extends SevDeskBaseObject {
  readonly objectName: 'Part';
  readonly name: string;
  readonly partNumber: string;
  readonly text: string | null;
  readonly category: ModelReference | null;
  readonly stock: string;
  readonly stockEnabled: string | null;
  readonly unity: ModelReference;
  readonly price: string | null;
  readonly priceNet: string | null;
  readonly priceGross: string | null;
  readonly taxRate: string;
  readonly status: string;
  readonly internalComment: string | null;
}
