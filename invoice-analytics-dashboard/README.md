# Invoice Analytics Dashboard

A full-stack invoice management and analytics dashboard built with React, Node.js, Express.js, and MySQL.

## Features

- User authentication with JWT and bcrypt
- Customer management
- Invoice creation with multiple line items
- Full and partial payment tracking
- Automatic invoice status calculation
- Dashboard KPIs for revenue, outstanding dues, overdue invoices, and collection rate
- Charts for revenue trends, invoice status, and top customers
- MySQL schema and seed data included

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Router, Recharts, Axios |
| Backend | Node.js, Express.js |
| Database | MySQL |
| Auth | JWT, bcrypt |
| Security | Helmet, CORS, express-validator |

## Folder Structure

```text
invoice-analytics-dashboard/
  client/       React frontend
  server/       Express REST API
  database/     MySQL schema and seed data
  DEPLOYMENT.md Deployment guide
```

## Local Setup

### 1. Create the MySQL database

Open MySQL and run:

```sql
SOURCE database/schema.sql;
SOURCE database/seed.sql;
```

Or copy and run the SQL files manually.

### 2. Configure backend environment

Copy the example file:

```bash
cp server/.env.example server/.env
```

Update the values:

```text
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=invoice_dashboard
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
PORT=5000
```

### 3. Configure frontend environment

Copy the example file:

```bash
cp client/.env.example client/.env
```

Use this value for local development:

```text
VITE_API_BASE_URL=http://localhost:5000/api
```

### 4. Install dependencies

```bash
npm run install:all
```

### 5. Run the app

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

Backend:

```text
http://localhost:5000
```

## Demo Login

After running `database/seed.sql`, use:

```text
Email: admin@example.com
Password: admin123
```

## Main API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Login user |
| GET | `/api/customers` | List customers |
| POST | `/api/customers` | Create customer |
| GET | `/api/invoices` | List invoices |
| POST | `/api/invoices` | Create invoice |
| GET | `/api/invoices/:id` | Get invoice details |
| POST | `/api/payments` | Record payment |
| GET | `/api/analytics/summary` | Dashboard summary |
| GET | `/api/analytics/revenue-trend` | Monthly revenue trend |
| GET | `/api/analytics/top-customers` | Top customers |

## Interview Talking Points

- MySQL is used because invoice data is relational.
- Invoice items are separated from invoices because one invoice can have many items.
- Payments are separated from invoices because one invoice can have multiple payments.
- Outstanding balance is calculated as invoice total minus total paid.
- Transactions are used when creating invoices and recording payments.
- JWT protects private API routes.
- bcrypt stores passwords securely as hashes.
- Dashboard KPIs are calculated using SQL aggregation.

