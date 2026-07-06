import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { InMemoryStore } from '../src/store/inMemoryStore.js';
import { SaleService } from '../src/services/saleService.js';

describe('InMemoryStore', () => {
  let store: InMemoryStore;

  beforeEach(async () => {
    store = new InMemoryStore();
    await store.connect();
  });

  afterEach(async () => {
    await store.disconnect();
  });

  it('decrements inventory atomically', async () => {
    const now = Date.now();
    await store.initialize(2, now - 1000, now + 60_000);

    const first = await store.attemptPurchase('user-1', now, new Date(now).toISOString());
    const second = await store.attemptPurchase('user-2', now, new Date(now).toISOString());
    const third = await store.attemptPurchase('user-3', now, new Date(now).toISOString());

    expect(first).toEqual({ success: true, orderId: 'FS-000001' });
    expect(second).toEqual({ success: true, orderId: 'FS-000002' });
    expect(third).toEqual({ success: false, reason: 'sold_out' });
    expect(await store.getRemainingStock()).toBe(0);
  });

  it('rejects duplicate purchases from the same user', async () => {
    const now = Date.now();
    await store.initialize(10, now - 1000, now + 60_000);

    const first = await store.attemptPurchase('user-1', now, new Date(now).toISOString());
    const duplicate = await store.attemptPurchase('user-1', now, new Date(now).toISOString());

    expect(first.success).toBe(true);
    expect(duplicate).toEqual({ success: false, reason: 'already_purchased' });
    expect(await store.getRemainingStock()).toBe(9);
  });

  it('rejects purchases outside the sale window', async () => {
    const start = Date.now() + 60_000;
    const end = start + 60_000;
    await store.initialize(10, start, end);

    const tooEarly = await store.attemptPurchase('user-1', start - 1, new Date(start - 1).toISOString());
    const tooLate = await store.attemptPurchase('user-1', end + 1, new Date(end + 1).toISOString());

    expect(tooEarly).toEqual({ success: false, reason: 'sale_not_started' });
    expect(tooLate).toEqual({ success: false, reason: 'sale_ended' });
  });
});

describe('SaleService', () => {
  let service: SaleService;

  beforeEach(async () => {
    const store = new InMemoryStore();
    await store.connect();
    service = new SaleService(store);
  });

  it('reports sale phase correctly', async () => {
    const now = Date.now();
    await service.resetForTest(5, now - 1000, now + 60_000);

    const status = await service.getStatus(new Date(now));
    expect(status.phase).toBe('active');
    expect(status.remainingStock).toBe(5);
  });

  it('rejects empty user ids', async () => {
    const now = Date.now();
    await service.resetForTest(5, now - 1000, now + 60_000);

    const result = await service.attemptPurchase('   ', new Date(now));
    expect(result).toEqual({ success: false, reason: 'invalid_user' });
  });

  it('rejects numbers-only user ids', async () => {
    const now = Date.now();
    await service.resetForTest(5, now - 1000, now + 60_000);

    const result = await service.attemptPurchase('111', new Date(now));
    expect(result).toEqual({ success: false, reason: 'invalid_user' });
  });

  it('assigns sequential reference numbers', async () => {
    const now = Date.now();
    await service.resetForTest(5, now - 1000, now + 60_000);

    const first = await service.attemptPurchase('user-a', new Date(now));
    const second = await service.attemptPurchase('user-b', new Date(now));

    expect(first).toEqual({ success: true, orderId: 'FS-000001' });
    expect(second).toEqual({ success: true, orderId: 'FS-000002' });
  });
});

describe('concurrent purchases', () => {
  it('never oversells under concurrent load', async () => {
    const store = new InMemoryStore();
    await store.connect();

    const stock = 50;
    const concurrency = 500;
    const now = Date.now();
    await store.initialize(stock, now - 1000, now + 60_000);

    const attempts = Array.from({ length: concurrency }, (_, i) =>
      store.attemptPurchase(`user-${i}`, now, new Date(now).toISOString()),
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.success);

    expect(successes).toHaveLength(stock);
    expect(await store.getRemainingStock()).toBe(0);
    expect(await store.getPurchasedCount()).toBe(stock);
  });

  it('allows only one purchase per user under concurrent duplicate attempts', async () => {
    const store = new InMemoryStore();
    await store.connect();

    const now = Date.now();
    await store.initialize(100, now - 1000, now + 60_000);

    const attempts = Array.from({ length: 100 }, () =>
      store.attemptPurchase('same-user', now, new Date(now).toISOString()),
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.success);
    const duplicates = results.filter((r) => !r.success && r.reason === 'already_purchased');

    expect(successes).toHaveLength(1);
    expect(duplicates.length).toBe(99);
    expect(await store.getRemainingStock()).toBe(99);
  });
});
