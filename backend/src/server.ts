import './loadEnv.js';
import { serverConfig } from './config.js';
import { buildApp } from './app.js';
import { createStore, SaleService } from './services/saleService.js';

async function main() {
  const store = createStore(serverConfig.useInMemoryStore, serverConfig.redisUrl);

  try {
    await store.connect();
  } catch (error) {
    if (!serverConfig.useInMemoryStore) {
      console.error('Failed to connect to Redis. Start Redis with `docker compose up -d flash-sale-redis` or set USE_IN_MEMORY_STORE=true');
      process.exit(1);
    }
    throw error;
  }

  const saleService = new SaleService(store);
  await saleService.initialize();

  const app = await buildApp(saleService);

  try {
    await app.listen({ port: serverConfig.port, host: '0.0.0.0' });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

main();
