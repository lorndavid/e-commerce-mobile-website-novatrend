# NovaTrend Skin — Android Mobile App (Flutter & Dart)

Native Android mobile storefront & staff companion app for **NovaTrend Skin**, consuming the exact same Laravel REST API (`/api/v1`) as the Web Storefront (`frontend/` on `:3002`) and Admin Dashboard (`admin/` on `:3001`).

## Features & Shared API Workflow
- **Same Editorial Storefront Design**: Deep botanical emerald (`#164A36` / `#134431`), condensed `NOVATREND SKIN` hero wordmark with left-facing studio hero banner, dual **USD / KHR** currency switching, and clean product cards.
- **Full Customer Flow**: Home collections, Search + Category/Brand/Sort filters, Product details with live FEFO stock & variant selection, Guest (`X-Cart-Token`) + Authenticated Cart sync, Wishlist, Saved Addresses, and Order Tracking timeline.
- **Native ABA PayWay Mobile Checkout (`abapay_khqr_deeplink`) + Full Official API Suite**:
  - **Website-Aligned Checkout + Compact Native KHQR Modal (`khqr_checkout_sheet.dart`)**: Mirrors the website's exact 3-step progress bar, responsive 7:5 layout, 25-province Cambodia dropdown, and 2 clean payment cards (**ABA KHQR** + separated **Cash on Delivery (COD)**). Opens a compact floating modal/bottom sheet with the official NBC Bakong KHQR card (responsive sizing with zero cut-off buttons), live pulsing **2.5s auto-verify** (`check-transaction-2`, supporting both USD and cross-currency KHR wallet scans in ABA Mobile UAT Sandbox) + animated **Payment Approved!** celebration, `Download QR` PNG export, `Copy KHQR`, `Verify Now`, `OPEN ABA MOBILE APP` (`abamobilebank://` deep link with store fallback), `Cancel Payment` (`close-transaction`), compact pinned totals bar, and the website-aligned **`Success`** receipt screen with `Download Receipt`.
  - **All 6 Official Server-Signed PayWay APIs** (keys kept strictly inside Laravel `backend/.env`):
    1. `purchase` (`abapay_khqr_deeplink` + Base64 `return_deeplink` `novatrend://payway-callback` + 15-min `lifetime`)
    2. `check-transaction-2` (live 3s polling + app-resume verification within 7-day window; official codes `0/2/3/4/7`)
    3. `transaction-detail` (on-demand past transaction history sheet in **Orders** & **Admin Hub**, rate-limited to `10 req/min`)
    4. `close-transaction` (**Cancel Payment** in checkout & **Close** in Admin Hub so stale QRs are rejected)
    5. `refund` (RSA 117-byte chunk-encrypted `merchant_auth` full/partial refund within 30 days from **Admin Hub**)
    6. `transaction-list-2` (3-day max outlet feed with status filters in **Admin Hub**, `50 req/min`) & `exchange-rate` (10-min cached live ABA Bank USD/KHR rate).
  - **`dart_payway: ^2.0.0` SDK Integration**: Uses `package:dart_payway` typed models, enums, status codes, and response adapters in `lib/services/payway_sdk_adapter.dart`. Following `dart_payway`'s own security guideline, live credentials (`PAYWAY_MERCHANT_ID`, `PAYWAY_API_KEY`, `PAYWAY_RSA_PUBLIC_KEY`) stay exclusively inside gitignored `backend/.env` and are never compiled into the APK or web build.
  - No WebView or web JS modal is used in mobile checkout (the React web storefront `frontend/` keeps its official web hosted plugin flow).
- **Live Sync with Web Admin + Mobile Staff Hub**:
  - Any product, category, brand, price, or stock batch created in the Web Admin Dashboard (`http://localhost:3001`) immediately appears in the Android app.
  - Logging in with a staff account (e.g., `admin@novatrend.local`) unlocks the built-in **Admin Console Hub** (5s live KPI sync, 1-tap `Sync ABA`, order status transitions, and **Create Product** directly from Android).

## Running on Android

1. Make sure the backend Docker stack is running from the repo root:
   ```powershell
   docker compose up -d
   ```
2. Run on an **Android Emulator** (uses `http://10.0.2.2:8080/api/v1` by default):
   ```powershell
   cd mobile
   flutter pub get
   flutter run
   ```
3. Run on a **Physical Android Phone**:
   - **Option A (USB ADB Reverse)**:
     ```powershell
     adb reverse tcp:8080 tcp:8080
     flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8080
     ```
   - **Option B (Same Wi-Fi LAN)**:
     ```powershell
     flutter run --dart-define=API_BASE_URL=http://<YOUR_PC_LAN_IP>:8080
     ```
   - You can also switch or test the API server URL live inside the app at **Account → Connected REST API Server** (calls `GET /api/v1/health`).

## Running Analyzer & Tests
```powershell
cd mobile
flutter pub get
flutter analyze --no-fatal-infos
flutter test
flutter build apk --debug
flutter build web
```
