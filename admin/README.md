# NovaTrend — Enterprise Operations & Inventory Admin Console (`admin/`)

Enterprise SaaS Administration Dashboard for **NovaTrend Cambodia**, connected to the Laravel 12 Modular Monolith REST API (`/api/v1/admin/*`).

---

## 1. Role-Based Access Control (RBAC)

The dashboard enforces strict staff-only authentication and permission-filtered navigation & route guards for:
- **Super Admin** (`admin@novatrend.local`): Full access across all modules, settings, staff roles, and audit logs.
- **Manager** (`manager@novatrend.local`): Catalog, inventory, batches, purchase receipts, orders, payments, shipments, customers, coupons, and reports.
- **Order Staff** (`orders@novatrend.local`): Orders, payment verification, shipments, and customer lookup.
- **Inventory Staff** (`inventory@novatrend.local`): Products (read-only), inventory overview, FEFO batches, stock movements, manual adjustments, suppliers, and purchase receipts.

Customer accounts (`user_type: 'customer'`) are rejected at login and by route guards.

---

## 2. Technology Stack
- **React 19** + **TypeScript (strict mode)**
- **Vite 6** + **Tailwind CSS v4**
- **React Router v7** (with `React.lazy` code-split routes)
- **TanStack Query v5** + **Zustand v5**
- **React Hook Form** + **Zod**
- **Recharts** (Sales & revenue area/bar charts)
- **Lucide React** icons
- **Vitest** + **React Testing Library**

---

## 3. Commands

```bash
cd admin
cp .env.example .env
npm install
npm run dev      # Starts on http://localhost:3001
npm run typecheck
npm test
npm run build
```
