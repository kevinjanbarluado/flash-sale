import type { SaleConfig } from './types.js';

function envInt(name: string, fallback: number): number {
  const value = process.env[name];
  if (value === undefined) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function defaultStartTime(): string {
  const start = new Date();
  start.setSeconds(start.getSeconds() - 60);
  return start.toISOString();
}

function defaultEndTime(): string {
  const end = new Date();
  end.setHours(end.getHours() + 24);
  return end.toISOString();
}

export const saleConfig: SaleConfig = {
  productName: process.env.PRODUCT_NAME ?? 'Limited Edition Sneaker',
  totalStock: envInt('TOTAL_STOCK', 100),
  startTime: process.env.SALE_START_TIME ?? defaultStartTime(),
  endTime: process.env.SALE_END_TIME ?? defaultEndTime(),
};

export const serverConfig = {
  port: envInt('PORT', 3001),
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  useInMemoryStore: process.env.USE_IN_MEMORY_STORE === 'true',
};
