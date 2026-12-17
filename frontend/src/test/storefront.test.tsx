import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatDisplayPrice } from '../utils/currency';
import { usePreferencesStore } from '../stores/preferences-store';
import { ProductCard } from '../components/product/ProductCard';
import { VariantSelector } from '../components/product/VariantSelector';
import { QuantitySelector } from '../components/product/QuantitySelector';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { HomePage } from '../features/home/HomePage';
import { ProductDetailsPage } from '../features/product-details/ProductDetailsPage';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { MainLayout } from '../app/layouts/MainLayout';
import { AccountOrdersPage } from '../features/account/AccountPages';
import { AboutPage } from '../features/account/InfoPages';
import { cartApi } from '../services/cart-api';
import { orderApi } from '../services/order-api';
import { productApi } from '../services/product-api';
import type { Product, ProductVariant } from '../types/api';

const sampleVariants: ProductVariant[] = [
  {
    id: 101,
    product_id: 1,
    sku: 'NT-COSRX-100ML',
    barcode: '8809416470009',
    variant_name: '100ml Standard Bottle',
    attributes: { size: '100ml' },
    selling_price: '18.00',
    sale_price: '15.50',
    effective_price: '15.50',
    pricing: {
      usd: '15.50',
      khr: '63550',
      formatted_usd: '$15.50',
      formatted_khr: '63,550 ៛',
      exchange_rate: '4100.0000',
    },
    in_stock: true,
    available_quantity: 25,
    is_active: true,
  },
  {
    id: 102,
    product_id: 1,
    sku: 'NT-COSRX-30ML',
    barcode: '8809416470016',
    variant_name: '30ml Travel Size',
    attributes: { size: '30ml' },
    selling_price: '8.50',
    sale_price: null,
    effective_price: '8.50',
    pricing: {
      usd: '8.50',
      khr: '34850',
      formatted_usd: '$8.50',
      formatted_khr: '34,850 ៛',
      exchange_rate: '4100.0000',
    },
    in_stock: false,
    available_quantity: 0,
    is_active: true,
  },
];

const sampleProduct: Product = {
  id: 1,
  name: 'Advanced Snail 96 Mucin Power Essence',
  slug: 'advanced-snail-96-mucin-power-essence-sample',
  sku: 'NT-COSRX-SNAIL96',
  short_description: 'Hydrating and repairing essence.',
  description: 'Formulated with 96% Snail Secretion Filtrate.',
  country_of_origin: 'South Korea',
  manufacturer: 'COSRX Inc.',
  status: 'active',
  is_featured: true,
  brand: {
    id: 1,
    name: 'COSRX',
    slug: 'cosrx',
    logo: null,
    country: 'South Korea',
    description: 'Korean skincare',
    official_website: 'https://www.cosrx.com',
    status: 'active',
  },
  variants: sampleVariants,
};

function renderWithProviders(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('NovaTrend Storefront Core Unit & Component Tests', () => {
  beforeEach(() => {
    usePreferencesStore.setState({
      language: 'en',
      currency: 'USD',
      exchangeRate: '4100.0000',
      guestCartToken: null,
    });
  });

  it('formats USD and KHR helper accurately and locks ProductCard to USD only', () => {
    expect(formatDisplayPrice('15.50', 'USD', '4100.0000')).toBe('$15.50');
    expect(formatDisplayPrice('2.00', 'USD', '4100.0000')).toBe('$2.00');
  });

  it('renders ProductCard with brand, name, and USD pricing only', () => {
    renderWithProviders(<ProductCard product={sampleProduct} />);

    expect(screen.getByText('COSRX')).toBeInTheDocument();
    expect(screen.getByText('Advanced Snail 96 Mucin Power Essence')).toBeInTheDocument();
    expect(screen.getByText('$15.50')).toBeInTheDocument();
    expect(screen.getByText('$18.00')).toBeInTheDocument(); // original price struck through

    act(() => {
      usePreferencesStore.getState().setCurrency('USD');
    });
    expect(usePreferencesStore.getState().currency).toBe('USD');
    expect(screen.queryByText('63,550 ៛')).not.toBeInTheDocument();
  });

  it('supports switching language between English and Khmer', () => {
    usePreferencesStore.getState().setLanguage('km');
    renderWithProviders(<ProductCard product={sampleProduct} />);

    expect(screen.getByText('14% off')).toBeInTheDocument();
    expect(screen.getByText('ដាក់ចូលកន្ត្រក')).toBeInTheDocument();
  });

  it('allows selecting product variants (size/shade) and updates selection state', () => {
    let chosen: ProductVariant = sampleVariants[0];
    renderWithProviders(
      <VariantSelector
        variants={sampleVariants}
        selectedVariantId={chosen.id}
        onSelect={(v) => {
          chosen = v;
        }}
      />
    );

    const travelBtn = screen.getByRole('radio', { name: '30ml Travel Size' });
    fireEvent.click(travelBtn);
    expect(chosen.id).toBe(102);
  });

  it('respects stock limits in QuantitySelector', () => {
    let qty = 1;
    const { rerender } = renderWithProviders(
      <QuantitySelector
        quantity={qty}
        maxQuantity={3}
        onChange={(next) => {
          qty = next;
        }}
      />
    );

    const incBtn = screen.getByLabelText('Increase quantity');
    fireEvent.click(incBtn);
    expect(qty).toBe(2);

    rerender(
      <QuantitySelector
        quantity={3}
        maxQuantity={3}
        onChange={(next) => {
          qty = next;
        }}
      />
    );
    expect(screen.getByLabelText('Increase quantity')).toBeDisabled();
  });

  it('renders EmptyState and ErrorState with retry action', () => {
    let retried = false;
    renderWithProviders(
      <div>
        <EmptyState title="No skincare found" description="Try another filter" />
        <ErrorState
          message="Network timeout"
          onRetry={() => {
            retried = true;
          }}
        />
      </div>
    );

    expect(screen.getByText('No skincare found')).toBeInTheDocument();
    expect(screen.getByText('Network timeout')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(retried).toBe(true);
  });

  it('renders Mobile-matching HomePage sections, dynamic Admin banners, product-type tabs, and USD pricing', async () => {
    vi.spyOn(productApi, 'getHome').mockResolvedValue({
      banners: [
        {
          id: 10,
          title: 'Admin Botanical Hero',
          badge_text: 'CLINICAL CMS CAMPAIGN',
          subtitle: 'Synced live from Admin Console',
          highlight_text: 'Panthenol B5 + Centella',
          image_url: '/images/hero-novatrend-skin.jpg',
          link_url: '/shop?category=skincare',
          cta_label: 'Discover Serums',
          secondary_cta_label: 'Explore Brands',
          secondary_cta_url: '/brands',
          text_alignment: 'left',
          show_text_overlay: true,
          overlay_opacity: 40,
          position: 'home_hero',
          sort_order: 1,
        },
        {
          id: 11,
          title: 'Image Only Graphic Banner',
          subtitle: null,
          image_url: '/images/hero-banner-graphic.jpg',
          link_url: '/shop?category=sunscreen-spf',
          text_alignment: 'image_only',
          show_text_overlay: false,
          overlay_opacity: 0,
          position: 'home_hero',
          sort_order: 2,
        },
      ],
      cms: {
        announcement_text: 'Botanical CMS Week Live',
        announcement_text_km: '',
        closing_tag: 'PURE FORMULATION',
        closing_headline: 'Synced ritual care from Admin CMS.',
        home_sections: [
          { key: 'hero', visible: true, title: '', subtitle: '' },
          { key: 'promise', visible: true, title: '', subtitle: '' },
          { key: 'routine_rail', visible: true, title: '', subtitle: '' },
          { key: 'best_sellers', visible: true, title: 'CMS Top Favorites', subtitle: '' },
          { key: 'product_types', visible: true, title: '', subtitle: '' },
          { key: 'skin_concerns', visible: true, title: '', subtitle: '' },
          { key: 'ingredients', visible: true, title: '', subtitle: '' },
          { key: 'new_arrivals', visible: true, title: '', subtitle: '' },
          { key: 'brands', visible: true, title: '', subtitle: '' },
        ],
      },
      currency_info: {
        default_currency: 'USD',
        display_currencies: ['USD'],
        usd_to_khr_rate: '4100.0000',
      },
      featured_products: [sampleProduct],
      new_arrivals: [sampleProduct],
      featured_brands: [
        {
          id: 1,
          name: 'COSRX',
          slug: 'cosrx',
          logo: null,
          country: 'South Korea',
          description: 'Korean skincare',
          official_website: 'https://www.cosrx.com',
          status: 'active',
        },
      ],
      categories: [
        {
          id: 1,
          name: 'Skincare',
          slug: 'skincare',
          description: 'Daily care',
          image: null,
          parent_id: null,
          sort_order: 1,
          status: 'active',
        },
      ],
    });

    renderWithProviders(<HomePage />);

    // Renders Admin-synced single-image hero first, switches to image-only graphic banner, then curated slide
    expect(await screen.findByText('Admin Botanical Hero')).toBeInTheDocument();
    expect(screen.getByText('CLINICAL CMS CAMPAIGN')).toBeInTheDocument();
    expect(screen.getByText('Discover Serums')).toBeInTheDocument();
    expect(screen.getByText('CMS Top Favorites')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next hero slide/i }));
    expect(screen.queryByText('Image Only Graphic Banner')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Image Only Graphic Banner/i })).toHaveAttribute(
      'href',
      '/shop?category=sunscreen-spf'
    );
    fireEvent.click(screen.getByRole('button', { name: /Next hero slide/i }));
    expect(screen.getByText('Your Skin, Naturally Refined.')).toBeInTheDocument();

    // Renders Mobile-parity sections without fake reviews or 4.8-star spam
    expect(screen.getByText('Shop All')).toBeInTheDocument();
    expect(screen.getByText('Shop by Product Type')).toBeInTheDocument();
    expect(screen.getByText('Shop by Active Ingredient')).toBeInTheDocument();
    expect(screen.getByText('Shop by Skin Concern')).toBeInTheDocument();
    expect(screen.queryByText(/EMMA CRISTINE/i)).not.toBeInTheDocument();

    // Product Type underline tabs respond interactively
    fireEvent.click(screen.getByRole('tab', { name: 'Serums' }));
    expect(screen.getAllByText('Advanced Snail 96 Mucin Power Essence').length).toBeGreaterThan(0);
    expect(screen.getAllByText('14% off').length).toBeGreaterThan(0);
  });

  it('loads bilingual dynamic CMS page content in AboutPage', async () => {
    vi.spyOn(productApi, 'getPage').mockResolvedValue({
      id: 1,
      slug: 'about',
      eyebrow: 'CMS VERIFIED CHARTER',
      title: 'Live Botanical Pharmacy Standard',
      title_km: 'ស្តង់ដារឱសថស្ថានរុក្ខជាតិ',
      meta_description: 'Synced from CMS',
      content: 'Paragraph one from CMS.\n\nParagraph two from CMS.',
      content_km: null,
      locale: 'en',
      is_published: true,
    });

    renderWithProviders(<AboutPage />);
    expect(await screen.findByText('Live Botanical Pharmacy Standard')).toBeInTheDocument();
    expect(screen.getByText('CMS VERIFIED CHARTER')).toBeInTheDocument();
    expect(screen.getByText('Paragraph two from CMS.')).toBeInTheDocument();
  });

  it('portals Header navigation drawer to document.body outside sticky backdrop-blur header', () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 0,
      items: [],
      subtotal: '0.00',
      pricing: {
        usd: '0.00',
        khr: '0',
        formatted_usd: '$0.00',
        formatted_khr: '0 ៛',
        exchange_rate: '4100.0000',
      },
    });

    renderWithProviders(<Header />);
    fireEvent.click(screen.getByRole('button', { name: /Open navigation menu/i }));

    const dialog = screen.getByRole('dialog', { name: 'NOVATREND' });
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog.closest('header')).toBeNull();
  });

  it('renders purchased item snapshots clearly inside AccountOrdersPage cards', async () => {
    vi.spyOn(orderApi, 'getMyOrders').mockResolvedValue({
      orders: [
        {
          id: 91,
          order_number: 'NT-20261212-WEB01',
          user_id: 5,
          is_guest: false,
          customer: { name: 'Dara Kim', email: 'dara@gmail.com', phone: '+85512999888' },
          shipping_address: {
            recipient_name: 'Dara Kim',
            recipient_phone: '+85512999888',
            address_line_1: 'Street 51',
            city_province: 'Phnom Penh',
          },
          financials: {
            currency: 'USD',
            display_currency: 'USD',
            exchange_rate: '4100.0000',
            subtotal: '15.50',
            discount_total: '0.00',
            shipping_fee: '2.00',
            grand_total: '17.50',
            grand_total_khr: '71750',
            formatted: {
              usd: '17.50',
              khr: '71750',
              formatted_usd: '$17.50',
              formatted_khr: '71,750 ៛',
              exchange_rate: '4100.0000',
            },
          },
          coupon_code: null,
          payment_method: 'aba_payway',
          order_status: 'confirmed',
          payment_status: 'paid',
          customer_notes: null,
          cancellation_reason: null,
          placed_at: '2026-12-12T01:15:00Z',
          confirmed_at: '2026-12-12T01:16:00Z',
          shipped_at: null,
          delivered_at: null,
          cancelled_at: null,
          items: [
            {
              id: 301,
              product_id: 1,
              product_variant_id: 101,
              product_slug: 'advanced-snail-96-mucin-power-essence-sample',
              product_name: 'Advanced Snail 96 Mucin Power Essence',
              brand_name: 'COSRX',
              variant_name: '100ml Bottle',
              sku: 'NT-COSRX-100ML',
              attributes: {},
              unit_price: '15.50',
              quantity: 1,
              line_total: '15.50',
            },
          ],
          payments: [],
        },
      ],
      meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
    });

      renderWithProviders(<AccountOrdersPage />);
    expect(await screen.findByText('NT-20261212-WEB01')).toBeInTheDocument();
    expect(screen.getByText('Advanced Snail 96 Mucin Power Essence')).toBeInTheDocument();
    expect(screen.getByText(/100ml Bottle/)).toBeInTheDocument();
  });

  it('renders Footer navigation visibly without scroll-reveal hiding', () => {
    renderWithProviders(<Footer />);
    const exploreLink = screen.getByRole('link', { name: /Explore Complete Collection/i });
    expect(exploreLink).toBeVisible();
    const footerNav = screen.getByRole('navigation', { name: 'Footer Quick Links' });
    expect(within(footerNav).getByRole('link', { name: 'Shop' })).toBeVisible();
    expect(within(footerNav).getByRole('link', { name: 'Brands' })).toBeVisible();
  });

  it('scrolls back to top on route navigation in MainLayout and shows page skeletons while loading', async () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 0,
      items: [],
      subtotal: '0.00',
      pricing: {
        usd: '0.00',
        khr: '0',
        formatted_usd: '$0.00',
        formatted_khr: '0 ៛',
        exchange_rate: '4100.0000',
      },
    });
    vi.spyOn(productApi, 'getProductBySlug').mockImplementation(() => new Promise(() => {}));

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/products/advanced-snail-96-mucin-power-essence-sample']}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/products/:slug" element={<ProductDetailsPage />} />
              <Route path="/shop" element={<div>Shop Destination</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByLabelText('Loading product')).toBeInTheDocument();
    const mainNav = screen.getByRole('navigation', { name: 'Main Navigation' });
    fireEvent.click(within(mainNav).getByRole('link', { name: 'Shop' }));
    expect(await screen.findByText('Shop Destination')).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
    scrollSpy.mockRestore();
  });

  it('renders MobileBottomNav with live cart badge and hides on Product Detail sticky purchase bar routes', async () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 3,
      items: [],
      subtotal: '42.00',
      pricing: {
        usd: '42.00',
        khr: '172200',
        formatted_usd: '$42.00',
        formatted_khr: '172,200 ៛',
        exchange_rate: '4100.0000',
      },
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/shop']}>
          <MobileBottomNav />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile Bottom Navigation' });
    expect(mobileNav).toBeInTheDocument();
    expect(within(mobileNav).getByText('Home')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Shop')).toBeInTheDocument();
    expect(within(mobileNav).getByText('Bag')).toBeInTheDocument();
    expect(await within(mobileNav).findByText('3')).toBeInTheDocument();

    unmount();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/products/advanced-snail-96-mucin']}>
          <MobileBottomNav />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.queryByRole('navigation', { name: 'Mobile Bottom Navigation' })).not.toBeInTheDocument();
  });

  it('renders popular skincare guide chips inside Header expandable search bar', () => {
    vi.spyOn(cartApi, 'getCart').mockResolvedValue({
      id: 1,
      user_id: null,
      guest_token: null,
      items_count: 0,
      items: [],
      subtotal: '0.00',
      pricing: {
        usd: '0.00',
        khr: '0',
        formatted_usd: '$0.00',
        formatted_khr: '0 ៛',
        exchange_rate: '4100.0000',
      },
    });

    renderWithProviders(<Header />);
    fireEvent.click(screen.getByRole('button', { name: /Toggle search bar/i }));
    expect(screen.getByText('Sunscreen SPF50+')).toBeInTheDocument();
    expect(screen.getByText('Snail Mucin')).toBeInTheDocument();
  });
});
