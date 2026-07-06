import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = resolve(backendRoot, '..');

for (const envPath of [resolve(projectRoot, '.env'), resolve(backendRoot, '.env')]) {
  if (existsSync(envPath)) {
    config({ path: envPath });
  }
}
