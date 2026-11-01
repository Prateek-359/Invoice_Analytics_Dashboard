# Invoice Analytics Dashboard

Full-stack invoice management and analytics: React + Vite, Express, MySQL.

**Features:** JWT login with roles, customers, invoices with line items, payments,
automatic invoice status (sent / partial / paid / overdue / void), search, filters,
pagination, and a dashboard with revenue, status and top-customer charts.

## Quick start

Requirements: Node.js 18+ and MySQL 8 (or MariaDB 10.5+).

```bash
# 1. Install everything (root + server + client)
npm run install:all

# 2. Create the database and tables
mysql -u root -p < database/schema.sql

# 3. Configure environment files
cp server/.env.example server/.env      # then edit DB_PASSWORD and JWT_SECRET
cp client/.env.example client/.env

# 4. Load demo data (WARNING: wipes all existing data)
npm run seed

# 5. Run API (http://localhost:5000) and web app (http://localhost:5173)
npm run dev
```

Generate a strong secret for `JWT_SECRET`:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## Demo logins (created by `npm run seed`)

| Role       | Email                   | Password       | Can do                                   |
|------------|-------------------------|----------------|------------------------------------------|
| admin      | admin@example.com       | admin123       | everything, incl. delete customers, add users |
| accountant | accountant@example.com  | accountant123  | create/edit customers, invoices, payments, void |
| viewer     | viewer@example.com      | viewer12345    | read-only                                |

Change or delete these before any real deployment.

## Creating more users

Registration is admin-only. Sign in as an admin, then:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Authorization: Bearer <admin token>" -H "Content-Type: application/json" \
  -d '{"name":"Asha","email":"asha@example.com","password":"longpassword","role":"accountant"}'
```

## Scripts

| Command             | What it does                              |
|---------------------|-------------------------------------------|
| `npm run dev`       | API + web app with auto-reload            |
| `npm run build`     | Production build of the web app (`client/dist`) |
| `npm start`         | Run the API only                          |
| `npm run seed`      | Reset DB and load demo data               |
| `npm test`          | Server unit tests                         |

## How it works

- **Statuses:** `paid` when payments cover the total; otherwise `overdue` if past the due date;
  otherwise `partial` if something is paid; otherwise `sent`. A server job (at startup, hourly,
  and on dashboard/invoice requests) moves unpaid past-due invoices to `overdue`.
- **Money** is computed in integer paise on the server, so totals are exact.
- **Void** is only allowed for unpaid invoices with no payments. Void invoices are excluded from all totals.

See `DEPLOYMENT.md` for production notes.
