import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout, RequirePermission } from '../layouts/AdminLayout';
import { TableSkeleton } from '../../components/feedback/FeedbackComponents';

const AdminLoginPage = lazy(() =>
  import('../../features/authentication/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  }))
);
const DashboardOverviewPage = lazy(() =>
  import('../../features/dashboard/DashboardOverviewPage').then((m) => ({
    default: m.DashboardOverviewPage,
  }))
);
const ProductsManagementPage = lazy(() =>
  import('../../features/products/ProductsManagementPage').then((m) => ({
    default: m.ProductsManagementPage,
  }))
);
const CategoriesManagementPage = lazy(() =>
  import('../../features/categories/CategoriesManagementPage').then((m) => ({
    default: m.CategoriesManagementPage,
  }))
);
const BrandsManagementPage = lazy(() =>
  import('../../features/brands/BrandsManagementPage').then((m) => ({
    default: m.BrandsManagementPage,
  }))
);
const BannersManagementPage = lazy(() =>
  import('../../features/banners/BannersManagementPage').then((m) => ({
    default: m.BannersManagementPage,
  }))
);
const OrdersManagementPage = lazy(() =>
  import('../../features/orders/OrdersManagementPage').then((m) => ({
    default: m.OrdersManagementPage,
  }))
);
const InventoryOverviewPage = lazy(() =>
  import('../../features/inventory/InventoryOverviewPage').then((m) => ({
    default: m.InventoryOverviewPage,
  }))
);
const BatchesExpiryPage = lazy(() =>
  import('../../features/batches/BatchesAndMovementsPages').then((m) => ({
    default: m.BatchesExpiryPage,
  }))
);
const StockMovementsPage = lazy(() =>
  import('../../features/batches/BatchesAndMovementsPages').then((m) => ({
    default: m.StockMovementsPage,
  }))
);
const SuppliersManagementPage = lazy(() =>
  import('../../features/suppliers/SuppliersManagementPage').then((m) => ({
    default: m.SuppliersManagementPage,
  }))
);
const PurchaseReceiptsPage = lazy(() =>
  import('../../features/purchases/PurchaseReceiptsPage').then((m) => ({
    default: m.PurchaseReceiptsPage,
  }))
);
const CustomersManagementPage = lazy(() =>
  import('../../features/customers/CustomersManagementPage').then((m) => ({
    default: m.CustomersManagementPage,
  }))
);
const PaymentsManagementPage = lazy(() =>
  import('../../features/payments/PaymentsManagementPage').then((m) => ({
    default: m.PaymentsManagementPage,
  }))
);
const DeliveryShipmentsPage = lazy(() =>
  import('../../features/delivery/DeliveryShipmentsPage').then((m) => ({
    default: m.DeliveryShipmentsPage,
  }))
);
const PromotionsCouponsPage = lazy(() =>
  import('../../features/promotions/PromotionsCouponsPage').then((m) => ({
    default: m.PromotionsCouponsPage,
  }))
);
const SalesReportPage = lazy(() =>
  import('../../features/reports/ReportsPages').then((m) => ({
    default: m.SalesReportPage,
  }))
);
const InventoryReportPage = lazy(() =>
  import('../../features/reports/ReportsPages').then((m) => ({
    default: m.InventoryReportPage,
  }))
);
const ProductReportPage = lazy(() =>
  import('../../features/reports/ReportsPages').then((m) => ({
    default: m.ProductReportPage,
  }))
);
const StaffRolesPage = lazy(() =>
  import('../../features/staff/StaffRolesPage').then((m) => ({
    default: m.StaffRolesPage,
  }))
);
const SettingsPage = lazy(() =>
  import('../../features/settings/SettingsAndAuditPages').then((m) => ({
    default: m.SettingsPage,
  }))
);
const ActivityLogsPage = lazy(() =>
  import('../../features/settings/SettingsAndAuditPages').then((m) => ({
    default: m.ActivityLogsPage,
  }))
);

export function AdminRouter() {
  return (
    <Suspense fallback={<div className="p-6"><TableSkeleton rows={6} /></div>}>
      <Routes>
        <Route path="/admin/login" element={<AdminLoginPage />} />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />

          <Route
            path="dashboard"
            element={
              <RequirePermission permissions={['dashboard.view']}>
                <DashboardOverviewPage />
              </RequirePermission>
            }
          />

          <Route
            path="products"
            element={
              <RequirePermission permissions={['products.view', 'products.manage']}>
                <ProductsManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="categories"
            element={
              <RequirePermission permissions={['categories.manage']}>
                <CategoriesManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="brands"
            element={
              <RequirePermission permissions={['brands.manage']}>
                <BrandsManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="banners"
            element={
              <RequirePermission permissions={['banners.manage']}>
                <BannersManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="orders"
            element={
              <RequirePermission permissions={['orders.view', 'orders.manage']}>
                <OrdersManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="inventory"
            element={
              <RequirePermission permissions={['inventory.view', 'inventory.adjust']}>
                <InventoryOverviewPage />
              </RequirePermission>
            }
          />

          <Route
            path="inventory/batches"
            element={
              <RequirePermission permissions={['inventory.view', 'inventory.adjust']}>
                <BatchesExpiryPage />
              </RequirePermission>
            }
          />

          <Route
            path="inventory/movements"
            element={
              <RequirePermission permissions={['inventory.view', 'inventory.adjust']}>
                <StockMovementsPage />
              </RequirePermission>
            }
          />

          <Route
            path="suppliers"
            element={
              <RequirePermission permissions={['suppliers.manage']}>
                <SuppliersManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="purchases"
            element={
              <RequirePermission
                permissions={['purchase_receipts.manage', 'purchase_receipts.confirm']}
              >
                <PurchaseReceiptsPage />
              </RequirePermission>
            }
          />

          <Route
            path="customers"
            element={
              <RequirePermission permissions={['customers.view', 'customers.manage']}>
                <CustomersManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="payments"
            element={
              <RequirePermission permissions={['payments.view', 'payments.verify']}>
                <PaymentsManagementPage />
              </RequirePermission>
            }
          />

          <Route
            path="delivery"
            element={
              <RequirePermission
                permissions={['shipments.manage', 'delivery_providers.manage']}
              >
                <DeliveryShipmentsPage />
              </RequirePermission>
            }
          />

          <Route
            path="promotions"
            element={
              <RequirePermission permissions={['coupons.manage']}>
                <PromotionsCouponsPage />
              </RequirePermission>
            }
          />

          <Route
            path="reports/sales"
            element={
              <RequirePermission permissions={['reports.view']}>
                <SalesReportPage />
              </RequirePermission>
            }
          />

          <Route
            path="reports/inventory"
            element={
              <RequirePermission permissions={['reports.view']}>
                <InventoryReportPage />
              </RequirePermission>
            }
          />

          <Route
            path="reports/products"
            element={
              <RequirePermission permissions={['reports.view']}>
                <ProductReportPage />
              </RequirePermission>
            }
          />

          <Route
            path="staff"
            element={
              <RequirePermission permissions={['staff.manage']}>
                <StaffRolesPage />
              </RequirePermission>
            }
          />

          <Route
            path="settings"
            element={
              <RequirePermission permissions={['settings.manage']}>
                <SettingsPage />
              </RequirePermission>
            }
          />

          <Route
            path="telegram"
            element={
              <RequirePermission permissions={['settings.manage']}>
                <SettingsPage defaultSection="telegram" />
              </RequirePermission>
            }
          />

          <Route
            path="activity-logs"
            element={
              <RequirePermission permissions={['settings.manage']}>
                <ActivityLogsPage />
              </RequirePermission>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
