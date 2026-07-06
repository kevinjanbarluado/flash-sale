import '../src/loadEnv.js';
import { InMemoryStore } from '../src/store/inMemoryStore.js';

const STOCK = Number.parseInt(process.env.STRESS_STOCK ?? '100', 10);
const USERS = Number.parseInt(process.env.STRESS_USERS ?? '2000', 10);
const CONCURRENCY = Number.parseInt(process.env.STRESS_CONCURRENCY ?? '200', 10);
const API_URL = process.env.API_URL ?? 'http://localhost:3001';

async function runInMemoryStressTest(): Promise<void> {
  console.log('\n=== In-Memory Store Stress Test ===');
  console.log(`Stock: ${STOCK}, Unique users: ${USERS}, Concurrency batch: ${CONCURRENCY}`);

  const store = new InMemoryStore();
  await store.connect();

  const now = Date.now();
  await store.initialize(STOCK, now - 1000, now + 3_600_000);

  const start = performance.now();
  const results: Array<{ success: boolean; reason?: string }> = [];

  for (let offset = 0; offset < USERS; offset += CONCURRENCY) {
    const batch = Array.from({ length: Math.min(CONCURRENCY, USERS - offset) }, (_, i) => {
      const userIndex = offset + i;
      return store.attemptPurchase(
        `stress-user-${userIndex}`,
        now,
        new Date(now).toISOString(),
      );
    });
    const batchResults = await Promise.all(batch);
    results.push(...batchResults);
  }

  const elapsed = performance.now() - start;
  const successes = results.filter((r) => r.success).length;
  const soldOut = results.filter((r) => !r.success && r.reason === 'sold_out').length;
  const remaining = await store.getRemainingStock();
  const purchased = await store.getPurchasedCount();

  console.log(`Completed in ${elapsed.toFixed(0)}ms`);
  console.log(`Successful purchases: ${successes}`);
  console.log(`Rejected (sold out): ${soldOut}`);
  console.log(`Remaining stock: ${remaining}`);
  console.log(`Recorded purchasers: ${purchased}`);

  const passed = successes === STOCK && remaining === 0 && purchased === STOCK;
  console.log(passed ? '\n✓ PASS: No overselling detected' : '\n✗ FAIL: Overselling or inventory mismatch');

  if (!passed) {
    process.exit(1);
  }
}

async function runApiStressTest(): Promise<void> {
  console.log('\n=== API Stress Test ===');
  console.log(`Target: ${API_URL}`);
  console.log(`Concurrent requests: ${USERS}`);

  const statusResponse = await fetch(`${API_URL}/api/sale/status`);
  if (!statusResponse.ok) {
    console.error('API is not reachable. Start the server first.');
    process.exit(1);
  }

  const status = (await statusResponse.json()) as { totalStock: number; remainingStock: number };
  console.log(`Server stock: ${status.remainingStock}/${status.totalStock}`);

  const start = performance.now();
  const attempts = Array.from({ length: USERS }, (_, i) =>
    fetch(`${API_URL}/api/sale/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: `api-stress-${i}` }),
    }).then(async (res) => ({ status: res.status, body: await res.json() })),
  );

  const results = await Promise.all(attempts);
  const elapsed = performance.now() - start;

  const successes = results.filter((r) => r.status === 201).length;
  const soldOut = results.filter((r) => r.body?.reason === 'sold_out').length;

  const finalStatus = await (await fetch(`${API_URL}/api/sale/status`)).json() as {
    remainingStock: number;
    totalStock: number;
  };

  console.log(`Completed in ${elapsed.toFixed(0)}ms`);
  console.log(`HTTP 201 successes: ${successes}`);
  console.log(`Sold out rejections: ${soldOut}`);
  console.log(`Final remaining stock: ${finalStatus.remainingStock}`);

  const maxSold = status.totalStock - finalStatus.remainingStock;
  const passed = successes === maxSold && finalStatus.remainingStock >= 0;

  console.log(passed ? '\n✓ PASS: API stress test completed without overselling' : '\n✗ FAIL: Inventory mismatch');
  if (!passed) {
    process.exit(1);
  }
}

const mode = process.argv[2] ?? 'memory';

if (mode === 'api') {
  await runApiStressTest();
} else {
  await runInMemoryStressTest();
}
