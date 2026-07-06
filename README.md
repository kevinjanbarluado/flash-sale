# Flash Sale System

**Assessment submission by Kevin Jan Barluado**

A take-home project: a flash sale for one limited-edition product where thousands of users might hit "Buy" at once. The hard parts are not overselling stock, enforcing one item per user, and staying up under load.

**Stack:** Node.js (Fastify) · React · Redis · Docker Compose

---

## What I built

- Configurable sale window (start / end time)
- Limited stock with atomic inventory control
- One purchase per user, enforced under concurrency
- User identifier validation (names/emails only — no numbers-only, UUIDs, or script-like input)
- REST API + simple React UI
- Unit, integration, and stress tests

No traditional database — Redis holds inventory and purchase records. For local dev without Docker, there's an in-memory fallback with the same rules.

Successful purchases get a **reference number** (e.g. `FS-000004`) — not a UUID. Sequential refs are common for limited drops: easy to read and generated atomically via Redis `INCR` inside the purchase script. Random codes (e.g. `FS-7K3M9P`) would hide sales volume; UUIDs are usually kept internal. Sequential felt right for a flash sale demo.

Stored in Redis per user:
- `flash-sale:purchased-users:orders` — reference number
- `flash-sale:purchased-users:timestamps` — purchase time

---

## Architecture

```mermaid
flowchart TB
  subgraph clients [Clients]
    Browser[Browser]
    ST[Stress Test]
  end

  subgraph docker [Docker Compose — flash-sale]
    Nginx[flash-sale-frontend :8080]
    API[flash-sale-backend :3001]
    Redis[(flash-sale-redis)]
  end

  Browser --> Nginx
  Nginx -->|proxy /api| API
  ST --> API
  API -->|Lua script| Redis
```

**Purchase flow:** Browser → Nginx → Fastify → Redis Lua script (check window → reject duplicate → decrement stock → record user). All in one atomic step so race conditions can't oversell.

| Piece | Why |
|-------|-----|
| **Redis + Lua** | Single atomic operation for the whole purchase — the core concurrency fix |
| **Stateless API** | Scale horizontally; all state lives in Redis |
| **Nginx + React** | Static UI with API proxied on the same origin |
| **Docker Compose** | Full stack in one command |
| **In-memory fallback** | Dev without Redis (`USE_IN_MEMORY_STORE=true`) |

**If I had more time:** put a message queue in front of Redis for even higher peak throughput. The Lua script would stay the same — only the entry path would change.

---

## API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/sale/status` | Sale phase, stock, timing |
| `POST` | `/api/sale/purchase` | Attempt purchase `{ "userId": "..." }` — returns `orderId` like `FS-000004` |
| `GET` | `/api/sale/purchase-status?userId=` | Check if user got an item |
| `GET` | `/health` | Health check |

### User identifier rules

Both purchase and order lookup use a `userId` string — in the UI, users enter a **username or email**. Validators run on the frontend and backend.

**Accepted:** 3–128 characters using letters, numbers, and common username/email characters (`.`, `@`, `-`, `_`, `+`) — e.g. `patrick`, `user@email.com`, `api-user-1`.

**Rejected:**

| Rule | Example |
|------|---------|
| Fewer than 3 characters | `a`, `ab` |
| Numbers only | `111`, `1234567890` |
| UUIDs | `550e8400-e29b-41d4-a716-446655440000` |
| Script / HTML injection | `<script>…</script>`, `javascript:…`, `<`, `>` |
| Other invalid characters | spaces, slashes, semicolons |
| Empty or over 128 characters | `   ` |

Invalid purchase attempts return `{ "success": false, "reason": "invalid_user" }`.

---

## Run it

**Docker (recommended):**

```bash
cp .env.example .env   # optional
npm run install:all
npm run docker:up
```

- UI → http://localhost:8080  
- API → http://localhost:3001  

```bash
npm run docker:down    # stop
npm run docker:logs    # logs
```

**Local dev:**

```bash
npm run install:all
docker compose up -d flash-sale-redis    # or USE_IN_MEMORY_STORE=true in .env
npm run dev
```

- UI → http://localhost:5173  
- API → http://localhost:3001  

### Config (`.env`)

| Variable | Default | Notes |
|----------|---------|-------|
| `PORT` | `3001` | API port |
| `REDIS_URL` | `redis://localhost:6379` | Use `redis://flash-sale-redis:6379` inside Docker |
| `USE_IN_MEMORY_STORE` | `false` | `true` = no Redis needed |
| `TOTAL_STOCK` | `100` | Units available (`.env.example` uses `10` for a quick local demo) |
| `PRODUCT_NAME` | `Limited Edition Sneaker` | Display name |
| `SALE_START_TIME` / `SALE_END_TIME` | auto | ISO 8601; if omitted, sale starts ~1 min ago and ends 24 h later |

---

## Tests

```bash
npm test                  # unit + integration (21 tests)
npm run stress-test       # 2000 users, 100 stock — no overselling
```

Live API stress test (server running):

```bash
npm run stress-test --prefix backend -- api
```

Expected: successes = stock, remaining = 0, no duplicate users. Exits with `✓ PASS`.

---

## Project layout

```
flash-sale/                  # repo root
├── backend/                 # flash-sale-backend
├── frontend/                # flash-sale-frontend
└── docker-compose.yml       # flash-sale-redis, flash-sale-backend, flash-sale-frontend
```

Docker containers: `flash-sale-redis`, `flash-sale-backend`, `flash-sale-frontend`

---

Built by **Kevin Jan Barluado** as a technical assessment submission.
