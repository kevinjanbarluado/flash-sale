import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app.js';
import { InMemoryStore } from '../src/store/inMemoryStore.js';
import { SaleService } from '../src/services/saleService.js';
import type { FastifyInstance } from 'fastify';

describe('API integration', () => {
  let app: FastifyInstance;
  let saleService: SaleService;

  beforeAll(async () => {
    const store = new InMemoryStore();
    await store.connect();
    saleService = new SaleService(store);

    const now = Date.now();
    await saleService.resetForTest(3, now - 1000, now + 60_000);

    app = await buildApp(saleService);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/sale/status returns sale information', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/sale/status' });
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.phase).toBe('active');
    expect(body.totalStock).toBe(3);
    expect(body.remainingStock).toBe(3);
  });

  it('POST /api/sale/purchase completes a purchase', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/sale/purchase',
      payload: { userId: 'api-user-1' },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.success).toBe(true);
    expect(body.orderId).toMatch(/^FS-\d{6}$/);
  });

  it('POST /api/sale/purchase rejects duplicate user', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/sale/purchase',
      payload: { userId: 'api-user-dup' },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/sale/purchase',
      payload: { userId: 'api-user-dup' },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().reason).toBe('already_purchased');
  });

  it('GET /api/sale/purchase-status reflects purchase state', async () => {
    const userId = 'api-user-status';
    await app.inject({
      method: 'POST',
      url: '/api/sale/purchase',
      payload: { userId },
    });

    const response = await app.inject({
      method: 'GET',
      url: `/api/sale/purchase-status?userId=${encodeURIComponent(userId)}`,
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.purchased).toBe(true);
    expect(body.orderId).toBeTruthy();
  });

  it('returns 400 when userId is missing', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/sale/purchase',
      payload: {},
    });

    expect(response.statusCode).toBe(400);
  });
});
