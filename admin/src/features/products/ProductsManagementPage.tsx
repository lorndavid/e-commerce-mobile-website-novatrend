import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, ShieldAlert } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Overlays';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
import { Pagination } from '../../components/tables/Pagination';
import { EmptyState, ErrorState, TableSkeleton } from '../../components/feedback/FeedbackComponents';
import {
  productApi,
  type CreateOrUpdateProductPayload,
} from '../../services/product-api';
import { brandApi } from '../../services/brand-api';
import { categoryApi } from '../../services/category-api';
import { extractApiError } from '../../services/api-client';
import { useAdminCurrency } from '../../hooks/useAdminCurrency';
import { usePermissions } from '../../hooks/usePermissions';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { Product } from '../../types/admin';

interface EditableVariantRow {
  id?: number;
  sku: string;
  barcode: string;
  variant_name: string;
  cost_price: string;
  selling_price: string;
  sale_price: string;
  low_stock_threshold: number;
  is_active: boolean;
}

export function ProductsManagementPage() {
  const { formatMoney } = useAdminCurrency();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission('products.manage');
  const pushToast = useAdminToastStore((s) => s.pushToast);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [brandId, setBrandId] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [countryOfOrigin, setCountryOfOrigin] = useState('South Korea');
  const [manufacturer, setManufacturer] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'draft'>('active');
  const [isFeatured, setIsFeatured] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');

  // Beauty fields
  const [skinTypesText, setSkinTypesText] = useState('dry, normal, sensitive');
  const [skinConcernsText, setSkinConcernsText] = useState('dryness, dullness');
  const [benefitsText, setBenefitsText] = useState('Deep hydration, Barrier repair');
  const [ingredients, setIngredients] = useState('');
  const [howToUse, setHowToUse] = useState('');
  const [precautions, setPrecautions] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  // Variants
  const [variants, setVariants] = useState<EditableVariantRow[]>([
    {
      sku: '',
      barcode: '',
      variant_name: '50ml Standard',
      cost_price: '8.00',
      selling_price: '16.00',
      sale_price: '',
      low_stock_threshold: 5,
      is_active: true,
    },
  ]);

  const { data: brandsData } = useQuery({
    queryKey: ['admin-brands-all'],
    queryFn: () => brandApi.getBrands(),
  });
  const brands = brandsData?.brands ?? [];

  const { data: categoriesData } = useQuery({
    queryKey: ['admin-categories-all'],
    queryFn: () => categoryApi.getCategories(),
  });
  const categories = categoriesData?.categories ?? [];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-products', { search, categoryFilter, brandFilter, statusFilter, page }],
    queryFn: () =>
      productApi.getProducts({
        search: search || undefined,
        category: categoryFilter || undefined,
        brand: brandFilter || undefined,
        status: statusFilter || undefined,
        page,
        per_page: 15,
      }),
  });

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setSlug('');
    setBrandId(brands[0]?.id ?? 1);
    setCategoryId(categories[0]?.id ?? 1);
    setCountryOfOrigin('South Korea');
    setManufacturer('');
    setStatus('active');
    setIsFeatured(false);
    setShortDescription('');
    setDescription('');
    setSkinTypesText('dry, normal, sensitive');
    setSkinConcernsText('dryness');
    setBenefitsText('Hydration');
    setIngredients('');
    setHowToUse('');
    setPrecautions('');
    setImageUrl('');
    setVariants([
      {
        sku: `NT-SKU-${Date.now().toString().slice(-5)}`,
        barcode: '',
        variant_name: '50ml Standard',
        cost_price: '9.00',
        selling_price: '18.00',
        sale_price: '',
        low_stock_threshold: 5,
        is_active: true,
      },
    ]);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setSlug(product.slug);
    setBrandId(product.brand?.id ?? brands[0]?.id ?? 1);
    setCategoryId(product.category?.id ?? categories[0]?.id ?? 1);
    setCountryOfOrigin(product.country_of_origin);
    setManufacturer(product.manufacturer ?? '');
    setStatus(product.status);
    setIsFeatured(product.is_featured);
    setShortDescription(product.short_description ?? '');
    setDescription(product.description ?? '');
    setSkinTypesText((product.details?.skin_types ?? []).join(', '));
    setSkinConcernsText((product.details?.skin_concerns ?? []).join(', '));
    setBenefitsText((product.details?.benefits ?? []).join(', '));
    setIngredients(product.details?.ingredients ?? '');
    setHowToUse(product.details?.how_to_use ?? '');
    setPrecautions(product.details?.precautions ?? '');
    setImageUrl(product.images?.[0]?.url ?? '');
    setVariants(
      (product.variants ?? []).map((v) => ({
        id: v.id,
        sku: v.sku,
        barcode: v.barcode ?? '',
        variant_name: v.variant_name,
        cost_price: v.cost_price ?? '0.00',
        selling_price: v.selling_price,
        sale_price: v.sale_price ?? '',
        low_stock_threshold: v.low_stock_threshold ?? 5,
        is_active: v.is_active,
      }))
    );
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: CreateOrUpdateProductPayload = {
        brand_id: Number(brandId),
        category_id: Number(categoryId),
        name: name.trim(),
        slug: slug.trim() || undefined,
        country_of_origin: countryOfOrigin.trim(),
        manufacturer: manufacturer.trim() || undefined,
        status,
        is_featured: isFeatured,
        short_description: shortDescription.trim() || undefined,
        description: description.trim() || undefined,
        details: {
          skin_types: skinTypesText
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          skin_concerns: skinConcernsText
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          benefits: benefitsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          ingredients: ingredients.trim() || undefined,
          how_to_use: howToUse.trim() || undefined,
          precautions: precautions.trim() || undefined,
          product_origin: countryOfOrigin.trim(),
        },
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku.trim(),
          barcode: v.barcode.trim() || undefined,
          variant_name: v.variant_name.trim(),
          cost_price: v.cost_price,
          selling_price: v.selling_price,
          sale_price: v.sale_price.trim() ? v.sale_price.trim() : null,
          low_stock_threshold: Number(v.low_stock_threshold) || 5,
          is_active: v.is_active,
        })),
      };

      if (!editingProduct && imageUrl.trim()) {
        payload.images = [{ path: imageUrl.trim(), alt_text: name.trim(), is_primary: true }];
      }

      if (editingProduct) {
        return productApi.updateProduct(editingProduct.id, payload);
      }
      return productApi.createProduct(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingProduct ? 'Product updated' : 'Product created',
      });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Unable to save product',
        description: extractApiError(err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => productApi.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      pushToast({ type: 'info', title: 'Product archived' });
    },
    onError: (err) => {
      pushToast({
        type: 'error',
        title: 'Delete failed',
        description: extractApiError(err),
      });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const products = data?.products ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product & Variant Catalog"
        subtitle="Manage international skincare & cosmetics products, beauty details, and size/shade variant pricing."
        actions={
          canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-2 bg-[#164A36] px-4 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          )
        }
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E8E3] bg-white p-4 sm:grid-cols-4">
        <TextInput
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search product name or SKU..."
          aria-label="Search products"
        />
        <SelectInput
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          value={brandFilter}
          onChange={(e) => {
            setBrandFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by brand"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="draft">Draft</option>
        </SelectInput>
      </div>

      {/* Products Data Table */}
      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : products.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Create a new product or clear active catalog filters."
        />
      ) : (
        <div className="border border-[#E5E8E3] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5E8E3] bg-[#F0F2EE] text-[11px] font-semibold uppercase text-[#666E67]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Variants</th>
                  <th className="px-4 py-3">Price Range</th>
                  <th className="px-4 py-3">Available Stock (FEFO)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E8E3]">
                {products.map((product) => {
                  const totalAvailable = (product.variants ?? []).reduce(
                    (acc, v) => acc + (v.available_quantity ?? 0),
                    0
                  );
                  const prices = (product.variants ?? []).map((v) =>
                    Number(v.effective_price)
                  );
                  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
                  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

                  return (
                    <tr key={product.id} className="hover:bg-[#F7F8F6]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171A17]">{product.name}</p>
                        <p className="text-[11px] text-[#666E67]">
                          Origin: {product.country_of_origin}
                          {product.is_featured ? ' • Featured' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#171A17]">
                        {product.brand?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-[#666E67]">
                        {product.category?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-[#171A17]">
                          {product.variants.length} variant(s)
                        </span>
                        <p className="text-[11px] font-mono text-[#929892]">
                          {product.variants.map((v) => v.variant_name).join(', ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#171A17]">
                        {minPrice === maxPrice
                          ? formatMoney(minPrice.toFixed(2))
                          : `${formatMoney(minPrice.toFixed(2))} – ${formatMoney(
                              maxPrice.toFixed(2)
                            )}`}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            totalAvailable > 5
                              ? 'text-[#164A36]'
                              : totalAvailable > 0
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }`}
                        >
                          {totalAvailable} units
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={product.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-[#171A17] hover:border-[#164A36]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteMutation.mutate(product.id)}
                              aria-label={`Archive ${product.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center border border-[#E5E8E3] bg-white text-red-700 hover:border-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#929892]">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            total={data?.meta?.total}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create / Edit Product Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Create New Beauty Product'}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Inventory Governance Notice */}
          <div className="flex items-start gap-2.5 border border-[#164A36]/25 bg-[#F0F2EE] p-3.5 text-xs">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
            <p className="text-[#171A17]">
              <strong>Inventory Governance:</strong> Product & variant forms manage catalog metadata and pricing only. Stock quantities cannot be edited directly here—all inventory changes must be recorded through{' '}
              <Link to="/admin/purchases" className="font-semibold text-[#164A36] underline">
                Purchase Receipts
              </Link>{' '}
              or{' '}
              <Link to="/admin/inventory/batches" className="font-semibold text-[#164A36] underline">
                Audited Batch Adjustments
              </Link>
              .
            </p>
          </div>

          {/* General Product Section */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FormField label="Product Name" htmlFor="prod-name" required>
                <TextInput
                  id="prod-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Advanced Snail 96 Mucin Power Essence"
                />
              </FormField>
            </div>
            <FormField label="Status" htmlFor="prod-status" required>
              <SelectInput
                id="prod-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'active' | 'inactive' | 'draft')
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="draft">Draft</option>
              </SelectInput>
            </FormField>

            <FormField label="Brand" htmlFor="prod-brand" required>
              <SelectInput
                id="prod-brand"
                value={brandId}
                onChange={(e) => setBrandId(Number(e.target.value))}
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Category" htmlFor="prod-category" required>
              <SelectInput
                id="prod-category"
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Country of Origin" htmlFor="prod-origin" required>
              <TextInput
                id="prod-origin"
                required
                value={countryOfOrigin}
                onChange={(e) => setCountryOfOrigin(e.target.value)}
              />
            </FormField>

            <FormField label="Manufacturer" htmlFor="prod-mfg">
              <TextInput
                id="prod-mfg"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
              />
            </FormField>

            <FormField label="Image URL (Optional)" htmlFor="prod-img">
              <TextInput
                id="prod-img"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
              />
            </FormField>

            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#171A17]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#164A36]"
                />
                <span>Featured Product</span>
              </label>
            </div>
          </div>

          <FormField label="Description" htmlFor="prod-desc">
            <TextareaInput
              id="prod-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          {/* Beauty Specific Section */}
          <div className="border-t border-[#E5E8E3] pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#164A36]">
              Beauty & Dermatological Specification
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                label="Skin Types (Comma separated)"
                htmlFor="prod-skintypes"
                hint="e.g. dry, oily, combination, sensitive, normal"
              >
                <TextInput
                  id="prod-skintypes"
                  value={skinTypesText}
                  onChange={(e) => setSkinTypesText(e.target.value)}
                />
              </FormField>
              <FormField
                label="Skin Concerns (Comma separated)"
                htmlFor="prod-concerns"
                hint="e.g. dryness, redness, sun_damage"
              >
                <TextInput
                  id="prod-concerns"
                  value={skinConcernsText}
                  onChange={(e) => setSkinConcernsText(e.target.value)}
                />
              </FormField>
              <FormField label="Key Benefits (Comma separated)" htmlFor="prod-benefits">
                <TextInput
                  id="prod-benefits"
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                />
              </FormField>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Full Ingredients" htmlFor="prod-ingredients">
                <TextareaInput
                  id="prod-ingredients"
                  rows={2}
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                />
              </FormField>
              <FormField label="How to Use" htmlFor="prod-how">
                <TextareaInput
                  id="prod-how"
                  rows={2}
                  value={howToUse}
                  onChange={(e) => setHowToUse(e.target.value)}
                />
              </FormField>
              <FormField label="Precautions" htmlFor="prod-precautions">
                <TextareaInput
                  id="prod-precautions"
                  rows={2}
                  value={precautions}
                  onChange={(e) => setPrecautions(e.target.value)}
                />
              </FormField>
            </div>
          </div>

          {/* Product Variants Editor (Sizes & Shades) */}
          <div className="border-t border-[#E5E8E3] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#164A36]">
                Product Variants (Separate Sizes, Shades & Pricing)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    {
                      sku: `NT-VAR-${Date.now().toString().slice(-4)}`,
                      barcode: '',
                      variant_name: 'New Size / Shade',
                      cost_price: '8.00',
                      selling_price: '16.00',
                      sale_price: '',
                      low_stock_threshold: 5,
                      is_active: true,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 border border-[#164A36] px-2.5 py-1 text-xs font-semibold text-[#164A36] hover:bg-[#164A36] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Variant</span>
              </button>
            </div>

            <div className="space-y-3">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 gap-2.5 border border-[#E5E8E3] bg-[#F7F8F6] p-3 sm:grid-cols-6"
                >
                  <FormField label="Variant Name (Size/Shade)" required>
                    <TextInput
                      required
                      value={v.variant_name}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].variant_name = e.target.value;
                        setVariants(copy);
                      }}
                    />
                  </FormField>
                  <FormField label="Unique SKU" required>
                    <TextInput
                      required
                      value={v.sku}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].sku = e.target.value;
                        setVariants(copy);
                      }}
                    />
                  </FormField>
                  <FormField label="Cost (USD)" required>
                    <TextInput
                      type="number"
                      step="0.01"
                      required
                      value={v.cost_price}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].cost_price = e.target.value;
                        setVariants(copy);
                      }}
                    />
                  </FormField>
                  <FormField label="Selling Price (USD)" required>
                    <TextInput
                      type="number"
                      step="0.01"
                      required
                      value={v.selling_price}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].selling_price = e.target.value;
                        setVariants(copy);
                      }}
                    />
                  </FormField>
                  <FormField label="Sale Price (USD)">
                    <TextInput
                      type="number"
                      step="0.01"
                      value={v.sale_price}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].sale_price = e.target.value;
                        setVariants(copy);
                      }}
                    />
                  </FormField>
                  <div className="flex items-end justify-between gap-2">
                    <FormField label="Low Stock Alert">
                      <TextInput
                        type="number"
                        value={v.low_stock_threshold}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].low_stock_threshold = Number(e.target.value);
                          setVariants(copy);
                        }}
                      />
                    </FormField>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove variant row"
                        className="mb-1 inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E8E3] bg-white text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E5E8E3] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="border border-[#E5E8E3] bg-white px-4 py-2 text-xs font-semibold uppercase"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="bg-[#164A36] px-6 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#103D2D] disabled:opacity-60"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
