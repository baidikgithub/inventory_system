# StockKeeper: Inventory & Purchase Management

Product, supplier, stock receipt/issue and purchase-order tracking for a small business.
Stock can never go negative, every movement is logged, lists support search and filtering,
and the dashboard shows low-stock alerts.

| Layer    | Stack                                                       |
|----------|-------------------------------------------------------------|
| Client   | Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 |
| Server   | Python 3.13 · FastAPI · SQLAlchemy 2 · Pydantic 2            |
| Database | PostgreSQL 17 (Docker) via `DATABASE_URL`; SQLite also supported |
| Tests    | pytest + FastAPI TestClient (35 tests)                       |

## Folder structure

```
inventory_system/
├── server/                         # Python API
│   ├── app/
│   │   ├── main.py                 # FastAPI app factory, CORS, error handlers
│   │   ├── core/
│   │   │   ├── config.py           # settings from env / .env
│   │   │   ├── database.py         # engine, session, unit_of_work() transaction helper
│   │   │   └── exceptions.py       # domain errors → {"error": {code, message, details}}
│   │   ├── models/                 # SQLAlchemy tables (normalized schema)
│   │   ├── schemas/                # Pydantic request/response models (validation)
│   │   ├── services/               # business logic; stock_service.apply_movement is the only
│   │   │                           #   code path that changes stock
│   │   └── api/
│   │       ├── deps.py             # DB session + pagination dependencies
│   │       ├── router.py           # mounts everything under /api
│   │       └── routes/             # thin HTTP layer per resource
│   ├── scripts/seed.py             # sample data
│   ├── tests/                      # pytest suite
│   └── requirements.txt
│
└── client/                         # Next.js app
    ├── app/                        # routes: / (dashboard), /products, /stock,
    │                               #   /purchase-orders, /transactions, /suppliers, /categories
    ├── components/
    │   ├── ui/                     # Modal, Field, Badge, Alert, Pagination, …
    │   ├── layout/Sidebar.tsx
    │   └── <feature>/              # one folder per screen: view + forms
    └── lib/
        ├── api.ts                  # typed API client + ApiError
        ├── types.ts                # mirrors server schemas
        ├── hooks.ts                # useApi, useSubmit, useDebounced
        ├── lookups.ts              # dropdown data
        └── format.ts
```

## Running it

### 1. Server (http://localhost:8000, docs at /docs)

```powershell
cd server
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m scripts.seed --reset     # sample data
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Run the tests with `.venv\Scripts\python -m pytest`.

> **Windows Application Control note:** if importing SQLAlchemy fails with
> `DLL load failed ... An Application Control policy has blocked this file`, reinstall it without its
> optional C extensions (it then uses its pure-Python implementation):
> ```powershell
> $env:DISABLE_SQLALCHEMY_CEXT = "1"
> .venv\Scripts\python -m pip install --force-reinstall --no-deps --no-binary sqlalchemy SQLAlchemy
> ```

### Database: PostgreSQL in Docker

`server/.env` points `DATABASE_URL` at PostgreSQL 17 running in the Docker container
`inventory-postgres` (localhost:5432 only, data kept in the `inventory-pgdata` volume).
The password is in `server/.env`.

```powershell
docker start inventory-postgres        # after a reboot, if Docker Desktop did not start it
docker exec -it inventory-postgres psql -U inventory_user -d inventory   # SQL shell
```

The driver is `pg8000` (pure Python), because Windows Application Control blocks psycopg's compiled
driver. To go back to SQLite, swap the commented `DATABASE_URL` lines in `server/.env`.
Tests always use an in-memory SQLite database and do not touch PostgreSQL.

### 2. Client (http://localhost:3000)

```powershell
cd client
npm.cmd install
npm.cmd run dev
```

### 3. Both at once

After the one-time setup above, run `.\dev.cmd` from the project root. It opens the API and the client
in two windows. Then open http://localhost:3000.

### How the client talks to the server

```
Browser ──/api/*──▶ Next.js :3000 ──rewrite──▶ FastAPI :8000/api/*
```

The browser only calls `/api/...` on the Next.js origin. `next.config.ts` proxies those requests to
FastAPI, so there are no CORS issues and no API URL is built into the client bundle.

- If the server runs somewhere else, set `API_PROXY_TARGET=http://host:port` in `client/.env.local`.
  It is read when `next dev`/`next build` starts.
- To skip the proxy and call the API directly, set `NEXT_PUBLIC_API_URL=http://host:port/api`.
  The server's `CORS_ORIGINS` must then include the client's origin.
- If the server is down, the UI shows "Cannot reach the inventory server" with the command to start it.
(`npm.cmd` / `npx.cmd` avoid PowerShell's script execution policy; plain `npm` works too if your policy allows it.)

## Database design (3NF)

```
categories ──< products >── suppliers ──< purchase_orders ──< purchase_order_items >── products
                  │                                │
                  └──────< stock_transactions >────┘   (also → suppliers)
```

| Table                  | Key columns / constraints |
|------------------------|---------------------------|
| `categories`           | `name` UNIQUE |
| `suppliers`            | `name` UNIQUE, `is_active` |
| `products`             | `sku` UNIQUE, FK category / preferred supplier, `reorder_level`, `quantity_on_hand` **CHECK ≥ 0** |
| `stock_transactions`   | append-only ledger: `type` (RECEIPT/ISSUE/ADJUSTMENT), signed `quantity` (CHECK ≠ 0), `balance_after` (CHECK ≥ 0), optional supplier / PO / reference / note |
| `purchase_orders`      | `po_number` UNIQUE, supplier FK, `status` (ORDERED/RECEIVED/CANCELLED), dates |
| `purchase_order_items` | UNIQUE(po, product), `quantity` CHECK > 0, `unit_cost` CHECK ≥ 0 |

Derived values (PO totals, line totals, low-stock flags, stock value) are computed, not stored.
`products.quantity_on_hand` is a deliberate running balance. It is always updated in the same DB
transaction as its ledger row, so reads are fast and the ledger can always reconcile it.
Foreign keys use `RESTRICT`: anything with history cannot be deleted. Deactivate it instead.

## How negative stock is prevented

1. **Validation:** receipt/issue quantities must be > 0; adjustments ≠ 0 and need a reason.
2. **Atomic conditional update:** `UPDATE products SET qty = qty + :delta WHERE id = :id AND qty + :delta >= 0 RETURNING qty`.
   If no row matches, the API returns **409 `insufficient_stock`** with the available and requested amounts.
   Concurrent requests are serialized by the database row lock (verified: 20 parallel issues against
   5 units → exactly 5 succeed).
3. **DB CHECK constraint** `quantity_on_hand >= 0` as a last line of defence.

Receiving a purchase order updates every line plus the PO status in **one transaction**.
If any line fails, nothing is received (covered by `test_receive_po_rolls_back_all_lines_on_failure`).

## Sign in / sign up

Open the app and choose **Create one** on the sign-in screen to make the first account. Every page and
every API endpoint except `/api/auth/*` and `/api/health` requires a signed-in user.

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/signup` | `{name, email, password}`: creates the account and signs in |
| `POST /api/auth/signin` | `{email, password}`: signs in |
| `POST /api/auth/signout` | ends the session |
| `GET /api/auth/me` | the signed-in user (401 if not signed in) |

How it is secured:
- **Passwords** are hashed with scrypt (Python standard library; bcrypt/argon2 need compiled
  extensions that Windows Application Control blocks here). Rules: 8+ characters, a letter and a number.
- **Sessions** are random tokens in an `httpOnly`, `SameSite=Lax` cookie (`sk_session`, 7 days).
  JavaScript cannot read it, and other sites cannot send it with POST requests. Only the token's
  SHA-256 is stored (`user_sessions` table), so signing out revokes the session on the server.
- **Wrong email and wrong password give the same message** and take the same time, so nobody can find
  out which emails have accounts. After **5 failed attempts** an email is locked for 15 minutes (429).
- **The Next.js `proxy.ts`** sends visitors without a session cookie to `/signin?next=…`. The real
  check happens in FastAPI on every request; an expired session gets a 401 and the app returns to sign-in.
- `scripts.seed --reset` resets the inventory data but **keeps user accounts**.
- Over HTTPS (production), set `COOKIE_SECURE=true` in `server/.env`.

## API overview (prefix `/api`)

| Resource        | Endpoints |
|-----------------|-----------|
| Dashboard       | `GET /dashboard/summary` |
| Categories      | `GET/POST /categories`, `GET/PUT/DELETE /categories/{id}` |
| Suppliers       | `GET/POST /suppliers?q=&is_active=&page=`, `GET/PUT/DELETE /suppliers/{id}` |
| Products        | `GET/POST /products?q=&category_id=&supplier_id=&stock_status=low\|out\|in&is_active=&sort=&page=`, `GET/PUT/DELETE /products/{id}`, `GET /products/{id}/transactions` |
| Stock movements | `POST /stock/receipts`, `POST /stock/issues`, `POST /stock/adjustments` |
| History         | `GET /transactions?product_id=&type=&supplier_id=&date_from=&date_to=&q=&page=` |
| Purchase orders | `GET/POST /purchase-orders`, `GET/PUT/DELETE /purchase-orders/{id}`, `POST /purchase-orders/{id}/receive`, `POST /purchase-orders/{id}/cancel` |

Every error has the same shape:

```json
{ "error": { "code": "validation_error", "message": "Request validation failed",
             "details": [{ "field": "sku", "message": "String should have at least 1 character" }] } }
```

Codes: `validation_error` (422), `business_rule_violation` (422), `not_found` (404),
`conflict` / `insufficient_stock` / `integrity_error` (409). The client shows `details` next to the
matching form fields.
