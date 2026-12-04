# NovaTrend — Cambodia B2C Beauty, Skincare & Cosmetics E-Commerce Backend

Production-grade **Modular Monolith** REST API built with **Laravel 12**, **PHP 8.3**, **MySQL 8.4 LTS**, **Redis 7.4**, and **Laravel Sanctum** for NovaTrend Cambodia.

Designed to power:
- **Customer Web Storefront** (`frontend/` — React)
- **Admin Operations Dashboard** (`admin/` — React)
- **Future Mobile Application** (Flutter & Dart)

---

## 1. Architecture & Repository Structure

```text
novatrend/
├── frontend/                   # Customer React Storefront
├── admin/                      # Admin React Dashboard
├── backend/                    # Laravel 12 Modular Monolith REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Middleware/     # ForceJsonResponse, EnsureAdminAccess, CheckPermission
│   │   │   └── Responses/      # Standardized ApiResponse JSON envelope
│   │   ├── Support/
│   │   │   └── Money/          # BCMath exact decimal MoneyCalculator (USD & KHR)
│   │   └── Modules/
│   │       ├── Authentication/ # Registration, Login, Sanctum tokens, RBAC Roles & Permissions
│   │       ├── Customers/      # Customer profiles, Addresses, Policies
│   │       ├── Catalog/        # Brands, Categories, Products, Beauty Details, Variants, Images, Banners
│   │       ├── Inventory/      # Purchase Receipts, Batches, FEFO Allocation, Stock Movements, Reservations
│   │       ├── Suppliers/      # International beauty supplier management
│   │       ├── Shopping/       # Guest (X-Cart-Token) & Authenticated Carts + Merge Strategy, Wishlists
│   │       ├── Orders/         # Transactional Checkout, Price Recalculation, Order Snapshots, Status Machine
│   │       ├── Payments/       # PaymentGatewayInterface, ABA PayWay, Bakong KHQR, Bank Transfer, COD, Webhooks
│   │       ├── Delivery/       # DeliveryProviderInterface, Shipments, Tracking Histories
│   │       ├── Promotions/     # Server-validated fixed & percentage Coupons, usage limits
│   │       ├── Reports/        # Dashboard, Sales, Inventory Valuation, and Product Performance Reports
│   │       ├── Notifications/  # After-commit Queued Order Notifications & Scheduled Expiry/Low-Stock Alerts
│   │       └── Settings/       # Configurable USD/KHR Exchange Rate, Shipping Fee, Audit Activity Logs, OpenAPI
│   ├── database/
│   │   ├── migrations/         # Complete MySQL 8.4 InnoDB utf8mb4 schema (31 tables)
│   │   └── seeders/            # RBAC roles/permissions & clearly marked development seed data
│   ├── routes/
│   │   ├── api.php             # /api/v1 REST endpoints
│   │   └── console.php         # Scheduled inventory & expiry checks (Asia/Phnom_Penh)
│   └── tests/Feature/          # Automated PHPUnit feature & concurrency tests
├── docker/
│   ├── php/                    # PHP 8.3-FPM Alpine + BCMath + Redis + GD + Composer 2
│   ├── nginx/                  # Nginx 1.27 Alpine reverse proxy
│   └── mysql/                  # MySQL 8.4 LTS utf8mb4 configuration
└── docker-compose.yml          # app, nginx, mysql, redis, queue, scheduler
```

---

## 2. Core Financial & Inventory Guarantees

1. **Zero Floating-Point Financial Math**:
   - All monetary values are stored in MySQL as `DECIMAL(12, 2)` (accounting currency: `USD`) and exchange rates as `DECIMAL(12, 4)` (`usd_to_khr_rate`, default `4100.0000`).
   - All server-side calculations use PHP `bcmath` via `App\Support\Money\MoneyCalculator`.
   - Checkout **never** trusts prices, discounts, or totals sent by the frontend.
2. **Batch-Level FEFO Inventory & Concurrency Safety**:
   - Stock is tracked per `ProductVariant` and `InventoryBatch` (`received_quantity`, `remaining_quantity`, `reserved_quantity`).
   - `available_quantity = remaining_quantity - reserved_quantity`.
   - **Draft** purchase receipts never increase stock; only **Confirmed** purchase receipts create/update active batches and record `purchase_receive` stock movements.
   - Checkout allocates stock using **FEFO (First Expired, First Out)** across active batches where `expiry_date > CURRENT_DATE`, using `SELECT ... FOR UPDATE` row-level locks inside a database transaction to prevent overselling under concurrent requests.
   - Every stock mutation writes an immutable entry to `stock_movements`.

---

## 3. Docker Development Setup

### Prerequisites
- Docker `24+` and Docker Compose `v2+`

### Start All Containers
```bash
cp backend/.env.example backend/.env
docker compose up -d --build
```

This starts 6 containers on the isolated `novatrend_internal` bridge network (neither MySQL nor Redis is exposed to the public host interface):
- `novatrend_nginx`: HTTP server listening on `http://localhost:8080`
- `novatrend_app`: PHP 8.3-FPM application container
- `novatrend_mysql`: MySQL 8.4 LTS with persistent volume `novatrend_mysql_data`
- `novatrend_redis`: Redis 7.4 Alpine with persistent volume `novatrend_redis_data`
- `novatrend_queue`: Laravel Queue worker (`php artisan queue:work redis`)
- `novatrend_scheduler`: Laravel Scheduler worker (`php artisan schedule:work`)

### Generate App Key, Run Migrations & Seed Data
```bash
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --force
docker compose exec app php artisan db:seed --force
docker compose exec app php artisan storage:link
```

---

## 4. Development Seed Data & RBAC Accounts

> **Disclaimer**: All seeded brands, products, variants, suppliers, and accounts are **development seed data only** and do not claim official brand authorization. Never use development credentials in production.

| Role | Email | Phone | Password | Permissions Scope |
|---|---|---|---|---|
| **Super Admin** | `admin@novatrend.local` | `+85512000001` | `DevPassword123!` | Full access to all modules, staff, and settings |
| **Manager** | `manager@novatrend.local` | `+85512000002` | `DevPassword123!` | Products, inventory, orders, customers, coupons, reports |
| **Order Staff** | `orders@novatrend.local` | `+85512000003` | `DevPassword123!` | Orders, payment verification, shipments |
| **Inventory Staff** | `inventory@novatrend.local` | `+85512000004` | `DevPassword123!` | Suppliers, purchase receipts, batches, stock adjustments |
| **Customer** | `customer@novatrend.local` | `+85512888999` | `DevPassword123!` | Storefront shopping, cart, wishlist, addresses, checkout |

---

## 5. REST API Reference (`/api/v1`)

Interactive OpenAPI 3.0 JSON specification is served live at:
- `GET http://localhost:8080/api/v1/docs`
- `GET http://localhost:8080/api/v1/health`

All responses follow the standardized envelope:
```json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": [],
  "meta": {}
}
```

### Key Endpoints
- **Public Catalog**:
  - `GET /api/v1/home`
  - `GET /api/v1/products` (filters: `search`, `category`, `brand`, `min_price`, `max_price`, `skin_type`, `skin_concern`, `is_featured`, `sort`, `per_page`)
  - `GET /api/v1/products/{slug}`
  - `GET /api/v1/categories`, `GET /api/v1/categories/{slug}`
  - `GET /api/v1/brands`, `GET /api/v1/brands/{slug}`
  - `GET /api/v1/banners`
- **Authentication**:
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/logout`
  - `POST /api/v1/auth/forgot-password`
  - `POST /api/v1/auth/reset-password`
  - `GET /api/v1/auth/me`
- **Shopping Cart & Wishlist**:
  - `GET /api/v1/cart`, `POST /api/v1/cart/items`, `PATCH /api/v1/cart/items/{id}`, `DELETE /api/v1/cart/items/{id}` (supports `X-Cart-Token` header for guests and auto-merges on login/register)
  - `GET /api/v1/wishlist`, `POST /api/v1/wishlist/items`, `DELETE /api/v1/wishlist/items/{id}`
- **Checkout, Orders & Addresses**:
  - `POST /api/v1/checkout` (supports `X-Idempotency-Key`)
  - `GET /api/v1/orders`
  - `GET /api/v1/orders/{orderNumber}`
  - `GET /api/v1/orders/{orderNumber}/tracking`
  - `POST /api/v1/orders/{orderNumber}/payment-proof` (stored on private disk)
  - `GET|POST|PATCH|DELETE /api/v1/addresses`
- **Admin Operations (`/api/v1/admin/*`)**:
  - `GET /api/v1/admin/dashboard` (includes live `pending_aba_payments_count`, `paid_aba_orders_count`, and `recent_paid_payments`)
  - CRUD: `/admin/products`, `/admin/categories`, `/admin/brands`, `/admin/customers`, `/admin/suppliers`, `/admin/coupons`, `/admin/delivery-providers`
  - Orders: `GET /admin/orders`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/status`
  - Inventory: `GET /admin/inventory/overview`, `GET /admin/inventory/batches`, `POST /admin/inventory/adjustments`, `GET /admin/inventory/movements`, `POST /admin/purchase-receipts`, `POST /admin/purchase-receipts/{id}/confirm`
  - Payments: `GET /admin/payments`, `POST /admin/payments/{id}/verify`, `POST /admin/payments/{id}/sync-payway` (queries ABA `check-transaction-2` live)
  - Shipments: `GET /admin/shipments`, `POST /admin/shipments`, `PATCH /admin/shipments/{id}/status`
  - Reports: `GET /admin/reports/sales`, `GET /admin/reports/inventory`, `GET /admin/reports/products`
  - Settings: `GET /admin/settings`, `PATCH /admin/settings`
- **Webhooks & Hosted Payment Endpoints**:
  - `POST /api/v1/payments/aba-payway/prepare` (returns sandbox Purchase URL, `tran_id`, and signed 24-field `form_fields` for `aba_merchant_request`)
  - `POST /api/v1/payments/aba-payway/verify` (calls PayWay `check-transaction-2` server-side and updates payment/order/audit log idempotently)
  - `POST /api/v1/webhooks/aba-payway` (verifies `X-PAYWAY-HMAC-SHA512` and checks `check-transaction-2` server-side)
  - `POST /api/v1/webhooks/bakong`
  - `POST /api/v1/webhooks/couriers/{provider}`

---

## 5B. ABA PayWay Hosted Checkout & Local Frontend/Backend Setup

1. **Backend Environment (`backend/.env.example` -> `backend/.env`)**:
   - Configure placeholders with your ABA sandbox credentials (never put `PAYWAY_MERCHANT_ID` or `PAYWAY_API_KEY` in `frontend/.env`, Vite variables, logs, or browser storage):
     ```dotenv
     PAYWAY_MERCHANT_ID=your_payway_sandbox_merchant_id
     PAYWAY_API_KEY=your_payway_sandbox_api_key
     PAYWAY_PURCHASE_URL=https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase
     PAYWAY_CHECK_TRANSACTION_URL=https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2
     PAYWAY_ENABLED_CURRENCIES=USD
     PAYWAY_ENABLE_PAYMENT_GATE=false
     FRONTEND_URL=http://localhost:3002
     ADMIN_URL=http://localhost:3001
     CORS_ALLOWED_ORIGINS=http://localhost:3002,http://localhost:3001
     SANCTUM_STATEFUL_DOMAINS=localhost,localhost:3001,localhost:3002,127.0.0.1,127.0.0.1:8080
     ```
2. **Frontend Environment (`frontend/.env.example` -> `frontend/.env`)**:
   - Point Vite to the Laravel API base URL (public origin only; zero secrets):
     ```dotenv
     VITE_API_BASE_URL=http://localhost:8080
     ```
3. **Database Migrations & Startup (Docker or Local Dev)**:
   - **Docker Compose (starts MySQL, Redis, Nginx `:8080`, PHP-FPM, Queue, Scheduler, Storefront `:3002`, Admin `:3001`)**:
     ```bash
     docker compose up -d --build
     docker compose exec app php artisan config:clear
     docker compose exec app php artisan migrate --force
     docker compose exec app php artisan db:seed --force
     ```
   - **Standalone Local Startup (if running Vite outside Docker)**:
     ```bash
     npm --prefix frontend install && npm --prefix frontend run dev -- --port 3002
     npm --prefix admin install && npm --prefix admin run dev -- --port 3001
     ```
   - Backend API: `http://localhost:8080/api/v1`
   - Customer Storefront: `http://localhost:3002` (Checkout: `http://localhost:3002/checkout`)
   - Admin Dashboard: `http://localhost:3001`

---

## 6. Running Automated Tests & Quality Checks

```bash
# Backend PHP formatting & PHPUnit feature tests (uses Http::fake(), never hits live Purchase)
docker compose exec -T app ./vendor/bin/pint --test
docker compose exec -T app php artisan test

# Storefront (frontend/) TypeScript, Vitest & production build
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build

# Admin Console (admin/) TypeScript, Vitest & production build
npm --prefix admin run typecheck
npm --prefix admin test
npm --prefix admin run build
```

The test suite verifies:
- Customer registration (email or phone), login, logout, unauthorized access, and staff RBAC permission boundaries.
- Catalog listing, search, skin type/concern/price filtering, product detail, and hidden inactive products.
- Draft vs. confirmed purchase receipts, FEFO batch allocation, expired batch exclusion, manual stock adjustments, and concurrent last-item checkout safety.
- Guest and authenticated checkout, server-side price recalculation, coupon validation, idempotency duplicate prevention, historical order snapshots, and reservation release on cancellation.
- ABA PayWay HMAC webhook verification, invalid signature rejection, amount mismatch rejection, idempotent duplicate callbacks, private payment proof upload, and shipment tracking history.

---

## 7. Production Deployment Checklist

1. Set `APP_ENV=production`, `APP_DEBUG=false`, and configure HTTPS (`APP_URL=https://api.novatrend.com.kh`).
2. Configure strict CORS origins in `CORS_ALLOWED_ORIGINS` and `SANCTUM_STATEFUL_DOMAINS` for the production customer and admin domains.
3. Inject real database, Redis, ABA PayWay (`ABA_PAYWAY_WEBHOOK_SECRET`), and Bakong KHQR (`BAKONG_KHQR_WEBHOOK_SECRET`) secrets via environment variables or secret manager.
4. Keep MySQL and Redis bound only to the internal Docker/VPC network (no public port mappings).
5. Run `php artisan config:cache`, `php artisan route:cache`, and `php artisan migrate --force` during deployment.
