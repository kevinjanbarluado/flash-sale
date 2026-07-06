export interface SaleStatus {
  phase: 'upcoming' | 'active' | 'ended';
  productName: string;
  totalStock: number;
  remainingStock: number;
  startTime: string;
  endTime: string;
  serverTime: string;
}

export type PurchaseResult =
  | { success: true; orderId: string }
  | { success: false; reason: string };

export interface PurchaseStatus {
  purchased: boolean;
  orderId?: string;
  purchasedAt?: string;
}

const API_BASE = '';

export async function fetchSaleStatus(): Promise<SaleStatus> {
  const res = await fetch(`${API_BASE}/api/sale/status`);
  if (!res.ok) throw new Error('Failed to fetch sale status');
  return res.json();
}

export async function attemptPurchase(userId: string): Promise<PurchaseResult> {
  const res = await fetch(`${API_BASE}/api/sale/purchase`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  return res.json();
}

export async function fetchPurchaseStatus(userId: string): Promise<PurchaseStatus> {
  const res = await fetch(`${API_BASE}/api/sale/purchase-status?userId=${encodeURIComponent(userId)}`);
  if (!res.ok) throw new Error('Failed to fetch purchase status');
  return res.json();
}
