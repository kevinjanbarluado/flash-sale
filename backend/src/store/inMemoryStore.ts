import { Mutex } from './mutex.js';
import { REDIS_KEYS } from './keys.js';
import { formatReferenceNumber } from './referenceNumber.js';
import type { PurchaseResult, PurchaseStatus } from '../types.js';

interface OrderRecord {
  orderId: string;
  purchasedAt: string;
}

/**
 * In-memory store that mirrors Redis atomic semantics for local dev without Docker.
 * Uses a mutex to serialize purchase attempts (same guarantees as Redis Lua script).
 */
export class InMemoryStore {
  private inventory = 0;
  private users = new Set<string>();
  private orders = new Map<string, OrderRecord>();
  private startMs = 0;
  private endMs = 0;
  private orderSeq = 0;
  private readonly mutex = new Mutex();

  async connect(): Promise<void> {}

  async disconnect(): Promise<void> {}

  async initialize(inventory: number, startMs: number, endMs: number): Promise<void> {
    this.inventory = inventory;
    this.startMs = startMs;
    this.endMs = endMs;
    this.users.clear();
    this.orders.clear();
    this.orderSeq = 0;
  }

  async getRemainingStock(): Promise<number> {
    return this.inventory;
  }

  async getPurchasedCount(): Promise<number> {
    return this.users.size;
  }

  async attemptPurchase(
    userId: string,
    nowMs: number,
    purchasedAt: string,
  ): Promise<PurchaseResult> {
    return this.mutex.runExclusive(() => {
      if (nowMs < this.startMs) {
        return { success: false, reason: 'sale_not_started' };
      }
      if (nowMs > this.endMs) {
        return { success: false, reason: 'sale_ended' };
      }
      if (this.users.has(userId)) {
        return { success: false, reason: 'already_purchased' };
      }
      if (this.inventory <= 0) {
        return { success: false, reason: 'sold_out' };
      }

      this.orderSeq += 1;
      const orderId = formatReferenceNumber(this.orderSeq);

      this.inventory -= 1;
      this.users.add(userId);
      this.orders.set(userId, { orderId, purchasedAt });
      return { success: true, orderId };
    });
  }

  async getPurchaseStatus(userId: string): Promise<PurchaseStatus> {
    const record = this.orders.get(userId);
    if (!record) {
      return { purchased: false };
    }
    return {
      purchased: true,
      orderId: record.orderId,
      purchasedAt: record.purchasedAt,
    };
  }

  async reset(inventory: number, startMs: number, endMs: number): Promise<void> {
    await this.mutex.runExclusive(async () => {
      this.inventory = inventory;
      this.startMs = startMs;
      this.endMs = endMs;
      this.users.clear();
      this.orders.clear();
      this.orderSeq = 0;
    });
  }

  get keys() {
    return REDIS_KEYS;
  }
}
