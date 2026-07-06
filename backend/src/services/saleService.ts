import { saleConfig } from '../config.js';
import { InMemoryStore } from '../store/inMemoryStore.js';
import { RedisStore } from '../store/redisStore.js';
import type { PurchaseResult, PurchaseStatus, SalePhase, SaleStatus } from '../types.js';
import { isValidUserId } from '../validation/userId.js';

export type SaleStore = RedisStore | InMemoryStore;

function parseTime(iso: string): number {
  return new Date(iso).getTime();
}

function getPhase(now: Date, start: string, end: string): SalePhase {
  const nowMs = now.getTime();
  const startMs = parseTime(start);
  const endMs = parseTime(end);

  if (nowMs < startMs) return 'upcoming';
  if (nowMs > endMs) return 'ended';
  return 'active';
}

export class SaleService {
  private totalStock = saleConfig.totalStock;
  private startTime = saleConfig.startTime;
  private endTime = saleConfig.endTime;

  constructor(private readonly store: SaleStore) {}

  async initialize(): Promise<void> {
    this.totalStock = saleConfig.totalStock;
    this.startTime = saleConfig.startTime;
    this.endTime = saleConfig.endTime;
    const startMs = parseTime(this.startTime);
    const endMs = parseTime(this.endTime);
    await this.store.initialize(this.totalStock, startMs, endMs);
  }

  async getStatus(now: Date = new Date()): Promise<SaleStatus> {
    const remainingStock = await this.store.getRemainingStock();
    return {
      phase: getPhase(now, this.startTime, this.endTime),
      productName: saleConfig.productName,
      totalStock: this.totalStock,
      remainingStock,
      startTime: this.startTime,
      endTime: this.endTime,
      serverTime: now.toISOString(),
    };
  }

  async attemptPurchase(userId: string, now: Date = new Date()): Promise<PurchaseResult> {
    const trimmed = userId.trim();
    if (!isValidUserId(trimmed)) {
      return { success: false, reason: 'invalid_user' };
    }

    const purchasedAt = now.toISOString();
    return this.store.attemptPurchase(trimmed, now.getTime(), purchasedAt);
  }

  async getPurchaseStatus(userId: string): Promise<PurchaseStatus> {
    const trimmed = userId.trim();
    if (!isValidUserId(trimmed)) {
      return { purchased: false };
    }
    return this.store.getPurchaseStatus(trimmed);
  }

  /** Test helper: reset inventory and purchase records */
  async resetForTest(stock: number, startMs: number, endMs: number): Promise<void> {
    this.totalStock = stock;
    this.startTime = new Date(startMs).toISOString();
    this.endTime = new Date(endMs).toISOString();
    await this.store.reset(stock, startMs, endMs);
  }
}

export function createStore(useInMemory: boolean, redisUrl: string): SaleStore {
  return useInMemory ? new InMemoryStore() : new RedisStore(redisUrl);
}
