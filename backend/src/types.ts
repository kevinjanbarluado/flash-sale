export interface SaleConfig {
  productName: string;
  totalStock: number;
  startTime: string;
  endTime: string;
}

export type SalePhase = 'upcoming' | 'active' | 'ended';

export interface SaleStatus {
  phase: SalePhase;
  productName: string;
  totalStock: number;
  remainingStock: number;
  startTime: string;
  endTime: string;
  serverTime: string;
}

export type PurchaseResult =
  | { success: true; orderId: string }
  | { success: false; reason: 'sale_not_started' | 'sale_ended' | 'sold_out' | 'already_purchased' | 'invalid_user' };

export interface PurchaseStatus {
  purchased: boolean;
  orderId?: string;
  purchasedAt?: string;
}
