import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { AccountLayout } from '../layouts/AccountLayout';
import { Container } from '../../components/common/Container';

const HomePage = lazy(() =>
  import('../../features/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const ShopPage = lazy(() =>
  import('../../features/catalog/ShopPage').then((m) => ({ default: m.ShopPage }))
);
const BrandsDirectoryPage = lazy(() =>
  import('../../features/brands/BrandsDirectoryPage').then((m) => ({
    default: m.BrandsDirectoryPage,
  }))
);
const BrandDetailPage = lazy(() =>
  import('../../features/brands/BrandDetailPage').then((m) => ({
    default: m.BrandDetailPage,
  }))
);
const ProductDetailsPage = lazy(() =>
  import('../../features/product-details/ProductDetailsPage').then((m) => ({
    default: m.ProductDetailsPage,
  }))
);
const WishlistPage = lazy(() =>
  import('../../features/wishlist/WishlistPage').then((m) => ({
    default: m.WishlistPage,
  }))
);
const CartPage = lazy(() =>
  import('../../features/cart/CartPage').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('../../features/checkout/CheckoutPage').then((m) => ({
    default: m.CheckoutPage,
  }))
);
const OrderSuccessPage = lazy(() =>
  import('../../features/checkout/OrderSuccessPage').then((m) => ({
    default: m.OrderSuccessPage,
  }))
);
const OrderTrackingPage = lazy(() =>
  import('../../features/orders/OrderTrackingPage').then((m) => ({
    default: m.OrderTrackingPage,
  }))
);
const LoginPage = lazy(() =>
  import('../../features/authentication/LoginPage').then((m) => ({
    default: m.LoginPage,
  }))
);
const RegisterPage = lazy(() =>
  import('../../features/authentication/RegisterPage').then((m) => ({
    default: m.RegisterPage,
  }))
);
const ForgotPasswordPage = lazy(() =>
  import('../../features/authentication/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const AccountOverviewPage = lazy(() =>
  import('../../features/account/AccountPages').then((m) => ({
    default: m.AccountOverviewPage,
  }))
);
const AccountProfilePage = lazy(() =>
  import('../../features/account/AccountPages').then((m) => ({
    default: m.AccountProfilePage,
  }))
);
const AccountOrdersPage = lazy(() =>
  import('../../features/account/AccountPages').then((m) => ({
    default: m.AccountOrdersPage,
  }))
);
const AccountOrderDetailPage = lazy(() =>
  import('../../features/account/AccountPages').then((m) => ({
    default: m.AccountOrderDetailPage,
  }))
);
const AccountAddressesPage = lazy(() =>
  import('../../features/account/AccountPages').then((m) => ({
    default: m.AccountAddressesPage,
  }))
);
const AboutPage = lazy(() =>
  import('../../features/account/InfoPages').then((m) => ({
    default: m.AboutPage,
  }))
);
const ContactPage = lazy(() =>
  import('../../features/account/InfoPages').then((m) => ({
    default: m.ContactPage,
  }))
);
const PolicyPage = lazy(() =>
  import('../../features/account/InfoPages').then((m) => ({
    default: m.PolicyPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <Container className="py-12">
      <div className="h-64 animate-pulse border border-[#E7EAE7] bg-[#FAFBFA]" />
    </Container>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/brands" element={<BrandsDirectoryPage />} />
          <Route path="/brands/:slug" element={<BrandDetailPage />} />
          <Route path="/products/:slug" element={<ProductDetailsPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-success/:orderNumber" element={<OrderSuccessPage />} />
          <Route path="/track-order" element={<OrderTrackingPage />} />

          {/* Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Protected Customer Account */}
          <Route path="/my-account" element={<AccountLayout />}>
            <Route index element={<AccountOverviewPage />} />
            <Route path="profile" element={<AccountProfilePage />} />
            <Route path="orders" element={<AccountOrdersPage />} />
            <Route path="orders/:orderNumber" element={<AccountOrderDetailPage />} />
            <Route path="addresses" element={<AccountAddressesPage />} />
          </Route>

          {/* Information & Policy Pages */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/policies/shipping" element={<PolicyPage type="shipping" />} />
          <Route path="/policies/returns" element={<PolicyPage type="returns" />} />
          <Route path="/policies/privacy" element={<PolicyPage type="privacy" />} />
          <Route path="/policies/terms" element={<PolicyPage type="terms" />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
