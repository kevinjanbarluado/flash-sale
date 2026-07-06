import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { SaleService } from './services/saleService.js';

interface PurchaseBody {
  userId: string;
}

export async function buildApp(saleService: SaleService) {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });

  app.get('/health', async () => ({ ok: true }));

  app.get('/api/sale/status', async () => saleService.getStatus());

  app.post<{ Body: PurchaseBody }>('/api/sale/purchase', async (request, reply) => {
    const { userId } = request.body ?? {};
    if (!userId || typeof userId !== 'string') {
      return reply.status(400).send({ error: 'userId is required' });
    }

    const result = await saleService.attemptPurchase(userId);
    if (result.success) {
      return reply.status(201).send(result);
    }

    const statusCode =
      result.reason === 'invalid_user'
        ? 400
        : result.reason === 'already_purchased'
          ? 409
          : 403;

    return reply.status(statusCode).send(result);
  });

  app.get<{ Querystring: { userId?: string } }>('/api/sale/purchase-status', async (request, reply) => {
    const { userId } = request.query;
    if (!userId) {
      return reply.status(400).send({ error: 'userId query parameter is required' });
    }

    return saleService.getPurchaseStatus(userId);
  });

  return app;
}
