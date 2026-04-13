/**
 * ReceiptGuidance returns information about valid booking accounts (Buchungskonten)
 * for expenses and revenues. Essential for creating vouchers with the correct
 * accounting type.
 */
export interface SevDeskAccountingType {
  readonly id: string;
  readonly objectName: string;
  readonly name: string;
  readonly accountNumber: string;
  readonly type: string;
}

export interface ReceiptGuidanceResult {
  readonly accountingType: SevDeskAccountingType;
  readonly taxRate: string;
  readonly taxText: string;
}
