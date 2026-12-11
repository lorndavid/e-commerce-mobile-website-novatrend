import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, ShieldAlert, Package } from 'lucide-react';
import { PageHeader } from '../../app/layouts/AdminLayout';
import { Button } from '../../components/ui/Button';
import { ActionMenu } from '../../components/ui/ActionMenu';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/Overlays';
import { DataTable, type DataColumn } from '../../components/tables/DataTable';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
} from '../../components/forms/FormControls';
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

type ProductTab = 'basics' | 'formulation' | 'variants';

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
  const [activeTab, setActiveTab] = useState<ProductTab>('basics');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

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
  const [initialImageUrl, setInitialImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');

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
    setActiveTab('basics');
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
    setInitialImageUrl('');
    setImageFile(null);
    setImagePreviewUrl('');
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
    setActiveTab('basics');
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
    const primaryUrl =
      product.images?.find((img) => img.is_primary)?.url ?? product.images?.[0]?.url ?? '';
    setImageUrl(primaryUrl);
    setInitialImageUrl(primaryUrl);
    setImageFile(null);
    setImagePreviewUrl(primaryUrl);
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

      if (imageFile) {
        payload.image_files = [imageFile];
        if (editingProduct) {
          payload.replace_images = true;
        }
      } else if (
        imageUrl.trim() &&
        (!editingProduct || imageUrl.trim() !== initialImageUrl.trim())
      ) {
        payload.images = [{ path: imageUrl.trim(), alt_text: name.trim(), is_primary: true }];
        if (editingProduct) {
          payload.replace_images = true;
        }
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
      setDeleteTarget(null);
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

  const getProductSummary = (product: Product) => {
    const totalAvailable = (product.variants ?? []).reduce(
      (acc, v) => acc + (v.available_quantity ?? 0),
      0
    );
    const prices = (product.variants ?? []).map((v) => Number(v.effective_price));
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
    const priceLabel =
      minPrice === maxPrice
        ? formatMoney(minPrice.toFixed(2))
        : `${formatMoney(minPrice.toFixed(2))} – ${formatMoney(maxPrice.toFixed(2))}`;
    const primaryImage =
      product.images?.find((img) => img.is_primary)?.url ?? product.images?.[0]?.url;

    return { totalAvailable, priceLabel, primaryImage };
  };

  const columns: DataColumn<Product>[] = [
    {
      key: 'product',
      header: 'Product',
      render: (product) => {
        const { primaryImage } = getProductSummary(product);
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
              {primaryImage ? (
                <img
                  src={primaryImage}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Package className="h-4 w-4 text-[#858B85]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-[#111111]">{product.name}</p>
              <p className="text-[11px] text-[#606760]">
                {product.country_of_origin}
                {product.is_featured ? ' • Featured' : ''}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'brand',
      header: 'Brand',
      render: (product) => product.brand?.name ?? '—',
    },
    {
      key: 'category',
      header: 'Category',
      render: (product) => (
        <span className="text-[#606760]">{product.category?.name ?? '—'}</span>
      ),
    },
    {
      key: 'variants',
      header: 'Variants',
      render: (product) => (
        <div>
          <span className="font-medium text-[#111111]">
            {product.variants.length} variant(s)
          </span>
          <p className="max-w-[180px] truncate font-mono text-[11px] text-[#858B85]">
            {product.variants.map((v) => v.variant_name).join(', ')}
          </p>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (product) => {
        const { priceLabel } = getProductSummary(product);
        return <span className="tabular-nums font-medium text-[#111111]">{priceLabel}</span>;
      },
    },
    {
      key: 'stock',
      header: 'Stock (FEFO)',
      render: (product) => {
        const { totalAvailable } = getProductSummary(product);
        return (
          <StatusBadge
            status={
              totalAvailable === 0
                ? 'out_of_stock'
                : totalAvailable <= 5
                ? 'low_stock'
                : 'in_stock'
            }
            label={`${totalAvailable} units`}
          />
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (product) => <StatusBadge status={product.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (product) =>
        canManage ? (
          <ActionMenu
            label={`Actions for ${product.name}`}
            items={[
              {
                label: 'Edit Product',
                icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                onClick: () => openEditModal(product),
              },
              {
                label: 'Archive Product',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                tone: 'danger',
                onClick: () => setDeleteTarget(product),
              },
            ]}
          />
        ) : (
          <span className="text-[11px] text-[#858B85]">Read-only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        subtitle="Manage international skincare & cosmetics catalog, formulation metadata, and variant pricing."
        actions={
          canManage && (
            <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
              Add Product
            </Button>
          )
        }
      />

      {/* Toolbar Filters */}
      <div className="grid grid-cols-1 gap-3 border border-[#E5E9E5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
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

      <DataTable
        data={products}
        columns={columns}
        keyExtractor={(p) => p.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiError(error)}
        onRetry={() => refetch()}
        emptyTitle="No products found"
        emptyDescription="Create a new product or clear active catalog filters."
        pagination={{
          currentPage: data?.meta?.current_page ?? 1,
          lastPage: data?.meta?.last_page ?? 1,
          total: data?.meta?.total,
          onPageChange: setPage,
        }}
        mobileCardRender={(product) => {
          const { totalAvailable, priceLabel, primaryImage } = getProductSummary(product);
          return (
            <div className="space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
                    {primaryImage ? (
                      <img src={primaryImage} alt={product.name} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-4 w-4 text-[#858B85]" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-[#111111]">{product.name}</p>
                    <p className="text-[11px] text-[#606760]">
                      {product.brand?.name ?? '—'} • {product.category?.name ?? '—'}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <ActionMenu
                    items={[
                      {
                        label: 'Edit Product',
                        icon: <Edit3 className="h-3.5 w-3.5 text-[#164A36]" />,
                        onClick: () => openEditModal(product),
                      },
                      {
                        label: 'Archive Product',
                        icon: <Trash2 className="h-3.5 w-3.5" />,
                        tone: 'danger',
                        onClick: () => setDeleteTarget(product),
                      },
                    ]}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9E5] pt-2.5">
                <span className="tabular-nums font-medium text-[#111111]">{priceLabel}</span>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={totalAvailable === 0 ? 'out_of_stock' : totalAvailable <= 5 ? 'low_stock' : 'in_stock'}
                    label={`${totalAvailable} units`}
                  />
                  <StatusBadge status={product.status} />
                </div>
              </div>
            </div>
          );
        }}
      />

      {/* Organized Multi-Tab Product Form Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Create Beauty Product'}
        subtitle="Manage catalog metadata, formulation specification, and variant pricing."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Inventory Governance Notice */}
          <div className="flex items-start gap-2.5 border border-[#164A36]/20 bg-[#F1F6F3] p-3.5 text-xs">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
            <p className="text-[#111111]">
              <strong>Inventory Governance:</strong> Stock quantities cannot be edited directly here—record stock through{' '}
              <Link to="/admin/purchases" className="font-medium text-[#164A36] underline">
                Purchase Receipts
              </Link>{' '}
              or{' '}
              <Link to="/admin/inventory/batches" className="font-medium text-[#164A36] underline">
                Batch Adjustments
              </Link>
              .
            </p>
          </div>

          {/* Section Tabs */}
          <div className="flex border-b border-[#E5E9E5] text-xs font-medium">
            {[
              { id: 'basics', label: '1. General & Media' },
              { id: 'formulation', label: '2. Formulation Details' },
              { id: 'variants', label: `3. Variants & Pricing (${variants.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ProductTab)}
                className={`border-b-2 px-4 py-2.5 transition-colors ${
                  activeTab === tab.id
                    ? 'border-[#164A36] text-[#164A36]'
                    : 'border-transparent text-[#606760] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'basics' && (
            <div className="space-y-4">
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

                <div className="sm:col-span-2 space-y-2">
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <FormField label="Primary Image URL" htmlFor="prod-img">
                        <TextInput
                          id="prod-img"
                          value={imageUrl}
                          onChange={(e) => {
                            setImageUrl(e.target.value);
                            if (!imageFile) {
                              setImagePreviewUrl(e.target.value);
                            }
                          }}
                          placeholder="https://... (or upload image below)"
                        />
                      </FormField>
                    </div>
                    {(imagePreviewUrl || imageUrl) && (
                      <div className="h-10 w-10 shrink-0 overflow-hidden border border-[#E5E9E5] bg-[#F7F8F7]">
                        <img
                          src={imagePreviewUrl || imageUrl}
                          alt="Preview"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#606760]">
                    <label
                      htmlFor="prod-img-file"
                      className="cursor-pointer border border-[#D4DBD4] bg-[#F7F8F7] px-2.5 py-1 font-medium text-[#111111] transition-colors hover:border-[#164A36]"
                    >
                      {imageFile ? `Selected: ${imageFile.name}` : 'Upload Image File (JPG/PNG/WebP)'}
                    </label>
                    <input
                      id="prod-img-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setImageFile(file);
                        if (file) {
                          setImagePreviewUrl(URL.createObjectURL(file));
                        } else {
                          setImagePreviewUrl(imageUrl);
                        }
                      }}
                    />
                    {imageFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setImageFile(null);
                          setImagePreviewUrl(imageUrl);
                        }}
                        className="text-red-700 hover:underline"
                      >
                        Clear upload
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <FormField label="Description" htmlFor="prod-desc">
                <TextareaInput
                  id="prod-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </FormField>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#164A36]"
                />
                <span>Highlight as Featured Product on Storefront</span>
              </label>
            </div>
          )}

          {activeTab === 'formulation' && (
            <div className="space-y-4">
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField label="Full Ingredients" htmlFor="prod-ingredients">
                  <TextareaInput
                    id="prod-ingredients"
                    rows={4}
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                  />
                </FormField>
                <FormField label="How to Use" htmlFor="prod-how">
                  <TextareaInput
                    id="prod-how"
                    rows={4}
                    value={howToUse}
                    onChange={(e) => setHowToUse(e.target.value)}
                  />
                </FormField>
                <FormField label="Precautions" htmlFor="prod-precautions">
                  <TextareaInput
                    id="prod-precautions"
                    rows={4}
                    value={precautions}
                    onChange={(e) => setPrecautions(e.target.value)}
                  />
                </FormField>
              </div>
            </div>
          )}

          {activeTab === 'variants' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#606760]">
                  Define separate SKU, size/shade label, and USD pricing per variant.
                </p>
                <Button
                  size="sm"
                  variant="soft"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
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
                >
                  Add Variant
                </Button>
              </div>

              <div className="space-y-3">
                {variants.map((v, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-2 gap-3 border border-[#E5E9E5] bg-[#F7F8F7] p-3.5 sm:grid-cols-6"
                  >
                    <FormField label="Variant Name" required>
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
                    <FormField label="SKU" required>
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
                    <FormField label="Selling ($)" required>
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
                    <FormField label="Sale ($)">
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
                      <FormField label="Threshold">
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
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#E5E9E5] bg-white text-red-700 hover:border-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[#E5E9E5] pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Product'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Archive Product"
        description={`Are you sure you want to archive "${deleteTarget?.name ?? ''}"? Existing order snapshots remain preserved.`}
        confirmLabel="Archive Product"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
