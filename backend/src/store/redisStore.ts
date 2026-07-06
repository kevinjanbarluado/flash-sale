import { Redis } from 'ioredis';
import { PURCHASE_SCRIPT, REDIS_KEYS } from './keys.js';
import type { PurchaseResult, PurchaseStatus } from '../types.js';

export class RedisStore {
  private client: Redis;
  private purchaseSha: string | null = null;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
    this.purchaseSha = (await this.client.script('LOAD', PURCHASE_SCRIPT)) as string;
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }

  async initialize(inventory: number, startMs: number, endMs: number): Promise<void> {
    await this.client.set(REDIS_KEYS.inventory, inventory);
    await this.client.del(
      REDIS_KEYS.users,
      REDIS_KEYS.orders,
      REDIS_KEYS.timestamps,
      REDIS_KEYS.orderSeq,
    );
    await this.client.set('flash-sale:start-ms', startMs);
    await this.client.set('flash-sale:end-ms', endMs);
  }

  async getRemainingStock(): Promise<number> {
    const value = await this.client.get(REDIS_KEYS.inventory);
    return value ? Number.parseInt(value, 10) : 0;
  }

  async getPurchasedCount(): Promise<number> {
    return this.client.scard(REDIS_KEYS.users);
  }

  async attemptPurchase(
    userId: string,
    nowMs: number,
    purchasedAt: string,
  ): Promise<PurchaseResult> {
    const startMs = Number(await this.client.get('flash-sale:start-ms'));
    const endMs = Number(await this.client.get('flash-sale:end-ms'));

    const result = (await this.client.evalsha(
      this.purchaseSha!,
      3,
      REDIS_KEYS.inventory,
      REDIS_KEYS.users,
      REDIS_KEYS.orderSeq,
      userId,
      String(nowMs),
      String(startMs),
      String(endMs),
      purchasedAt,
    )) as [number, string];

    const [status, payload] = result;

    if (status === 1) {
      return { success: true, orderId: payload };
    }
    if (status === 0) {
      return { success: false, reason: 'sold_out' };
    }
    if (status === -1) {
      return { success: false, reason: 'already_purchased' };
    }

    return { success: false, reason: payload as 'sale_not_started' | 'sale_ended' };
  }

  async getPurchaseStatus(userId: string): Promise<PurchaseStatus> {
    const [isMember, orderId, purchasedAt] = await Promise.all([
      this.client.sismember(REDIS_KEYS.users, userId),
      this.client.hget(REDIS_KEYS.orders, userId),
      this.client.hget(REDIS_KEYS.timestamps, userId),
    ]);

    if (!isMember || !orderId) {
      return { purchased: false };
    }

    return {
      purchased: true,
      orderId,
      purchasedAt: purchasedAt ?? undefined,
    };
  }

  async reset(inventory: number, startMs: number, endMs: number): Promise<void> {
    await this.initialize(inventory, startMs, endMs);
  }

  get keys() {
    return REDIS_KEYS;
  }
}

export type SaleStore = RedisStore | import('./inMemoryStore.js').InMemoryStore;
