import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatDisplayPrice } from '../utils/currency';
import { usePreferencesStore } from '../stores/preferences-store';
import { ProductCard } from '../components/product/ProductCard';
import { VariantSelector } from '../components/product/VariantSelector';
import { QuantitySelector } from '../components/product/QuantitySelector';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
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

  it('converts USD and KHR accurately without floating point drift', () => {
    expect(formatDisplayPrice('15.50', 'USD', '4100.0000')).toBe('$15.50');
    expect(formatDisplayPrice('15.50', 'KHR', '4100.0000')).toBe('63,550 ៛');
    expect(formatDisplayPrice('2.00', 'KHR', '4100.0000')).toBe('8,200 ៛');
  });

  it('renders ProductCard with brand, name, sale badge, and switches between USD and KHR', () => {
    renderWithProviders(<ProductCard product={sampleProduct} />);

    expect(screen.getByText('COSRX')).toBeInTheDocument();
    expect(screen.getByText('Advanced Snail 96 Mucin Power Essence')).toBeInTheDocument();
    expect(screen.getByText('$15.50')).toBeInTheDocument();
    expect(screen.getByText('$18.00')).toBeInTheDocument(); // original price struck through

    // Switch currency to KHR
    act(() => {
      usePreferencesStore.getState().setCurrency('KHR');
    });
    expect(screen.getByText('63,550 ៛')).toBeInTheDocument();
  });

  it('supports switching language between English and Khmer', () => {
    usePreferencesStore.getState().setLanguage('km');
    renderWithProviders(<ProductCard product={sampleProduct} />);

    expect(screen.getByText('មានក្នុងស្តុក')).toBeInTheDocument();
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
});
