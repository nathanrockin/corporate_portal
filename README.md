# Index Exchange · Corporate Portal (React + PostgreSQL)

Production-style reference implementation of the Corporate Portal:
a React single-page application backed by a Node / Express REST API and a PostgreSQL 15+ database.

## Repository layout

```
Corporate_Portal_React/
├── database/
│   ├── 01_schema.sql        -- DDL · 22 tables, enums, views, triggers
│   └── 02_seed.sql          -- Sample data for Alpha Logistics tenant
│
├── backend/                 -- Node 18+, Express 4, pg
│   ├── package.json
│   ├── .env.example
│   ├── db.js                -- pg Pool, schema search_path
│   ├── auth.js              -- JWT sign / requireAuth / requireRole
│   └── server.js            -- All REST endpoints (auth, dashboard, tx, fx, wps, bills, bulk, users)
│
└── frontend/                -- React 18 + Vite 5 + Chart.js
    ├── package.json
    ├── vite.config.js       -- /api proxy to :4000
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx          -- React-Router routes + Protected layout
        ├── api.js           -- fetch wrapper, token storage, formatters
        ├── AuthContext.jsx
        ├── styles.css
        ├── components/
        │   ├── Layout.jsx   -- Sidebar + Topbar + <Outlet/>
        │   ├── Modal.jsx    -- Reusable modal + <Badge/>
        │   └── Toast.jsx    -- Toast context/provider
        └── pages/
            ├── Login.jsx
            ├── Dashboard.jsx    (01 · Dashboard & Reports)
            ├── Onboarding.jsx   (02 · Corporate Onboarding & KYC)
            ├── Users.jsx        (03 · User Creation & Role-Based Access)
            ├── Remittance.jsx   (04 · Remittance Initiation)
            ├── Bills.jsx        (05 · Bill Payments)
            ├── Bulk.jsx         (06 · Bulk Transaction Upload)
            ├── FX.jsx           (07 · Bulk Currency Buy & Sell)
            └── WPS.jsx          (08 · WPS & Salary Management)
```

## Prerequisites

| Tool       | Version |
|------------|---------|
| PostgreSQL | 15+     |
| Node.js    | 18+     |
| npm        | 9+      |

---

## 1 · Database setup

```bash
# Create the database (adjust user / host as needed)
psql -U postgres -c "CREATE DATABASE ix_corp_portal;"

# Apply schema + seed
psql -U postgres -d ix_corp_portal -f database/01_schema.sql
psql -U postgres -d ix_corp_portal -f database/02_seed.sql
```

Quick verification:
```sql
SET search_path = ix_corp;
SELECT COUNT(*) FROM users;          -- 7
SELECT COUNT(*) FROM transactions;   -- 10
SELECT * FROM v_fx_latest;
```

### Default demo tenant

| Corporate                        | Code            |
|----------------------------------|-----------------|
| Alpha Logistics Middle East LLC  | `IX-CORP-00421` |

### Demo users (all password `demo-access`)

| Login      | Role    |
|------------|---------|
| nathan.g   | Maker   |
| aisha.m    | Checker |
| rajesh.m   | Admin   |
| fatima.h   | Maker (Payroll) |
| layla.i    | Checker (Payroll) |
| james.o    | Viewer (Locked) |
| david.c    | Viewer (Pending) |

> In non-production (`NODE_ENV!=='production'`), the backend also accepts the literal
> password `demo-access` so you can sign in even if the bcrypt hash drifts.

---

## 2 · Backend (API)

```bash
cd backend
cp .env.example .env           # then edit DB credentials + JWT secret
npm install
npm run dev                    # http://localhost:4000
```

Health check:
```bash
curl http://localhost:4000/api/health
```

### Available endpoints (summary)

```
POST   /api/auth/login                        -- { login, password, role? } → { token, user }
GET    /api/auth/me

GET    /api/corporate                         -- corporate + accounts + signatories
GET    /api/kyc                               -- docs + upload status
POST   /api/kyc/upload                        -- { docTypeId, fileName, sizeBytes }

GET    /api/users
POST   /api/users                             -- { login, full_name, email, role, ... }
GET    /api/roles

GET    /api/beneficiaries
POST   /api/beneficiaries

GET    /api/transactions?status=
POST   /api/transactions
POST   /api/transactions/:id/approve          -- Checker|Admin
POST   /api/transactions/:id/reject           -- Checker|Admin
GET    /api/transactions/:id/audit

GET    /api/dashboard                         -- KPIs + 7-day trend + 30-day corridor mix + FX

GET    /api/billers
GET    /api/bills/pending
POST   /api/bills/pay                         -- { bill_ids: [uuid] }

GET    /api/bulk/batches
POST   /api/bulk/batches                      -- create new batch record

GET    /api/fx/rates                          -- latest-per-pair (view)
GET    /api/fx/deals
POST   /api/fx/deals

GET    /api/wps/employer
GET    /api/wps/employees
GET    /api/wps/runs
POST   /api/wps/runs/:id/release              -- Checker|Admin

GET    /api/corridors
GET    /api/notifications
```

All endpoints (except `/login` and `/health`) require `Authorization: Bearer <token>`.

---

## 3 · Frontend (React)

```bash
cd frontend
npm install
npm run dev                    # http://localhost:5173
```

Vite dev server proxies `/api` → `http://localhost:4000`, so you can run the two
servers independently and still call `fetch('/api/...')` from the SPA.

Production build:
```bash
npm run build                  # emits frontend/dist
npm run preview                # serve dist locally
```

---

## Architecture fit with Index Exchange's target state

This portal sits behind **Azure API Management** as a *Corp Remit / Web Portal* client channel
in the Phase-02 modernisation target architecture. The endpoints map cleanly onto the planned
AKS microservices:

| Backend route prefix    | Target AKS service      |
|-------------------------|-------------------------|
| `/api/corporate`, `/api/kyc`, `/api/users` | Customer & KYC + Admin & IAM |
| `/api/transactions`, `/api/bulk`           | Remittance Engine            |
| `/api/fx`                                  | FX Service                   |
| `/api/bills`                               | Cashier & Branch             |
| `/api/wps`                                 | Remittance Engine · WPS flow |
| `/api/dashboard`                           | Reporting Service            |

The single PostgreSQL schema (`ix_corp`) can be split along the same seams into the
**5 domain-isolated databases** called out in the target design, by moving each table group into
its own schema / managed instance.

---

## Security notes (PoC level)

- Passwords hashed with **bcrypt** (cost 10) in `users.password_hash`
- JWT signed with HS256; rotate `JWT_SECRET` before any non-dev use
- `requireAuth` + `requireRole` guards every non-public route
- Parameterised queries throughout — no string concatenation
- CORS is locked to `CORS_ORIGIN` (defaults to `http://localhost:5173`)

Hardening still to do before production:
- Replace demo password override behind `NODE_ENV`
- Add refresh tokens + token revocation list (use `user_sessions`)
- Add rate limiting, request validation (zod/joi), audit middleware
- Move JWT secret + DB creds into **Azure Key Vault**, not `.env`
- Encrypt PII columns (Emirates ID, IBAN) with `pgcrypto` column-level keys
