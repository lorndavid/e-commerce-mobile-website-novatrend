import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, ShieldAlert, Package, Star } from 'lucide-react';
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
import { cleanCatalogLabel } from '../../utils/catalog';
import type { Category, Product } from '../../types/admin';

interface EditableVariantRow {
  id?: number;
  sku: string;
  barcode: string;
  variant_name: string;
  size_or_shade: string;
  cost_price: string;
  selling_price: string;
  sale_price: string;
  low_stock_threshold: number;
  is_active: boolean;
}

const SKIN_TYPE_PRESETS = ['oily', 'dry', 'sensitive', 'acne-prone', 'combination', 'normal'] as const;
const SKIN_CONCERN_PRESETS = [
  'dryness',
  'acne',
  'oiliness',
  'pores',
  'redness',
  'sun_damage',
  'dullness',
  'dehydration',
  'fine_lines',
  'uneven_tone',
] as const;

type ProductTab = 'basics' | 'formulation' | 'variants';

function flattenCategories(cats: Category[]): Category[] {
  const flat: Category[] = [];
  const seen = new Set<number>();
  for (const c of cats) {
    if (!seen.has(c.id)) {
      seen.add(c.id);
      flat.push(c);
    }
    for (const child of c.children ?? []) {
      if (!seen.has(child.id)) {
        seen.add(child.id);
        flat.push(child);
      }
    }
  }
  return flat;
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
  const [activeTab, setActiveTab] = useState<ProductTab>('basics');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Basics & media states
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [productSku, setProductSku] = useState('');
  const [brandId, setBrandId] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [countryOfOrigin, setCountryOfOrigin] = useState('South Korea');
  const [manufacturer, setManufacturer] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'draft'>('active');
  const [isFeatured, setIsFeatured] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');

  // Multi-image gallery states
  const [imageUrl, setImageUrl] = useState('');
  const [extraImageUrls, setExtraImageUrls] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [removedImageIds, setRemovedImageIds] = useState<number[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [initialImageUrl, setInitialImageUrl] = useState('');

  // Formulation fields
  const [skinTypesText, setSkinTypesText] = useState('dry, normal, sensitive');
  const [skinConcernsText, setSkinConcernsText] = useState('dryness, dullness');
  const [benefitsText, setBenefitsText] = useState('Deep hydration, Barrier repair');
  const [ingredients, setIngredients] = useState('');
  const [howToUse, setHowToUse] = useState('');
  const [precautions, setPrecautions] = useState('');

  // Variants
  const [variants, setVariants] = useState<EditableVariantRow[]>([
    {
      sku: '',
      barcode: '',
      variant_name: '50ml Standard',
      size_or_shade: '50ml',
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
  const categories = useMemo(
    () => flattenCategories(categoriesData?.categories ?? []),
    [categoriesData?.categories]
  );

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

  const activeSkinTypesSet = useMemo(
    () =>
      new Set(
        skinTypesText
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      ),
    [skinTypesText]
  );

  const activeSkinConcernsSet = useMemo(
    () =>
      new Set(
        skinConcernsText
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      ),
    [skinConcernsText]
  );

  const toggleToken = (currentText: string, setter: (v: string) => void, token: string) => {
    const items = currentText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const exists = items.includes(token);
    const next = exists ? items.filter((i) => i !== token) : [...items, token];
    setter(next.join(', '));
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setActiveTab('basics');
    setName('');
    setSlug('');
    setProductSku('');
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
    setBenefitsText('Deep hydration');
    setIngredients('');
    setHowToUse('');
    setPrecautions('');
    setImageUrl('');
    setInitialImageUrl('');
    setExtraImageUrls([]);
    setNewGalleryUrl('');
    setRemovedImageIds([]);
    setImageFiles([]);
    setVariants([
      {
        sku: `NT-SKU-${Date.now().toString().slice(-5)}`,
        barcode: '',
        variant_name: '50ml Standard',
        size_or_shade: '50ml',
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
    setName(cleanCatalogLabel(product.name));
    setSlug(product.slug);
    setProductSku(product.sku ?? '');
    setBrandId(product.brand?.id ?? brands[0]?.id ?? 1);
    setCategoryId(product.category?.id ?? categories[0]?.id ?? 1);
    setCountryOfOrigin(product.country_of_origin);
    setManufacturer(product.manufacturer ?? '');
    setStatus(product.status);
    setIsFeatured(product.is_featured);
    setShortDescription(cleanCatalogLabel(product.short_description));
    setDescription(cleanCatalogLabel(product.description));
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
    setExtraImageUrls([]);
    setNewGalleryUrl('');
    setRemovedImageIds([]);
    setImageFiles([]);
    setVariants(
      (product.variants ?? []).map((v) => ({
        id: v.id,
        sku: v.sku,
        barcode: v.barcode ?? '',
        variant_name: v.variant_name,
        size_or_shade: String(v.attributes?.size ?? v.attributes?.shade ?? ''),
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
        sku: productSku.trim() || undefined,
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
          attributes: v.size_or_shade.trim() ? { size: v.size_or_shade.trim() } : undefined,
          cost_price: v.cost_price,
          selling_price: v.selling_price,
          sale_price: v.sale_price.trim() ? v.sale_price.trim() : null,
          low_stock_threshold: Number(v.low_stock_threshold) || 5,
          is_active: v.is_active,
        })),
        sync_variants: Boolean(editingProduct),
      };

      const imageObjects: { path: string; alt_text?: string; is_primary?: boolean; sort_order?: number }[] = [];
      if (imageUrl.trim() && (!editingProduct || imageUrl.trim() !== initialImageUrl.trim())) {
        imageObjects.push({
          path: imageUrl.trim(),
          alt_text: name.trim(),
          is_primary: true,
          sort_order: 1,
        });
      }
      extraImageUrls.forEach((url, idx) => {
        if (url.trim()) {
          imageObjects.push({
            path: url.trim(),
            alt_text: name.trim(),
            is_primary: imageObjects.length === 0 && !editingProduct && idx === 0,
            sort_order: idx + 2,
          });
        }
      });

      if (removedImageIds.length > 0) {
        payload.remove_image_ids = removedImageIds;
      }

      if (imageFiles.length > 0) {
        payload.image_files = imageFiles;
        if (editingProduct && imageUrl.trim() !== initialImageUrl.trim()) {
          payload.replace_images = true;
        }
      } else if (imageObjects.length > 0) {
        payload.images = imageObjects;
        if (editingProduct && imageUrl.trim() !== initialImageUrl.trim() && extraImageUrls.length === 0) {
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
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-products-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-products-po'] });
      setModalOpen(false);
      pushToast({
        type: 'success',
        title: editingProduct ? 'Product updated & synced' : 'Product created & synced',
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
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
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
                <img src={primaryImage} alt={cleanCatalogLabel(product.name)} className="h-full w-full object-cover" />
              ) : (
                <Package className="h-4 w-4 text-[#858B85]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-medium text-[#111111]">{cleanCatalogLabel(product.name)}</p>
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
      render: (product) => cleanCatalogLabel(product.brand?.name) || '—',
    },
    {
      key: 'category',
      header: 'Category',
      render: (product) => <span className="text-[#606760]">{product.category?.name ?? '—'}</span>,
    },
    {
      key: 'variants',
      header: 'Variants',
      render: (product) => (
        <div>
          <span className="font-medium text-[#111111]">{product.variants.length} variant(s)</span>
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

  const retainedExistingImages = (editingProduct?.images ?? []).filter(
    (img) => !removedImageIds.includes(img.id)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        subtitle="Manage skincare catalog, multi-photo galleries, skin-type targeting, and variants synced to Web & Mobile."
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
              {c.parent_id ? `↳ ${c.name}` : c.name}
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
                      <img src={primaryImage} alt={cleanCatalogLabel(product.name)} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-4 w-4 text-[#858B85]" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-[#111111]">{cleanCatalogLabel(product.name)}</p>
                    <p className="text-[11px] text-[#606760]">
                      {cleanCatalogLabel(product.brand?.name) || '—'} • {cleanCatalogLabel(product.category?.name) || '—'}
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

      {/* Multi-Tab Product Form Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Create Beauty Product'}
        subtitle="Manage catalog metadata, multi-image gallery, skin targeting, and synced variants."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-start gap-2.5 border border-[#164A36]/20 bg-[#F1F6F3] p-3.5 text-xs">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#164A36]" />
            <p className="text-[#111111]">
              <strong>Inventory Governance:</strong> Receive or adjust batch quantities through{' '}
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

          <div className="flex border-b border-[#E5E9E5] text-xs font-medium">
            {[
              { id: 'basics', label: '1. General & Multi-Media' },
              { id: 'formulation', label: '2. Skin Types & Formulation' },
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

                <FormField label="Slug (optional)" htmlFor="prod-slug">
                  <TextInput
                    id="prod-slug"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated-from-name"
                  />
                </FormField>

                <FormField label="Master SKU" htmlFor="prod-sku">
                  <TextInput
                    id="prod-sku"
                    value={productSku}
                    onChange={(e) => setProductSku(e.target.value)}
                    placeholder="NT-COSRX-SNAIL96"
                  />
                </FormField>

                <FormField label="Country of Origin" htmlFor="prod-origin" required>
                  <TextInput
                    id="prod-origin"
                    required
                    value={countryOfOrigin}
                    onChange={(e) => setCountryOfOrigin(e.target.value)}
                  />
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
                        {c.parent_id ? `↳ ${c.name}` : c.name}
                      </option>
                    ))}
                  </SelectInput>
                </FormField>

                <FormField label="Manufacturer" htmlFor="prod-mfg">
                  <TextInput
                    id="prod-mfg"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="Short Description (Shown on Storefront Hero / Subtitles)" htmlFor="prod-short">
                <TextInput
                  id="prod-short"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="96% snail mucin essence for luminous barrier repair..."
                />
              </FormField>

              {/* Multi-Image Gallery Section */}
              <div className="space-y-3 border border-[#E5E9E5] bg-[#F7F8F7] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#606760]">
                  Product Media Gallery
                </p>

                {retainedExistingImages.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {retainedExistingImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative h-16 w-16 overflow-hidden border border-[#E5E9E5] bg-white"
                      >
                        <img src={img.url} alt={img.alt_text ?? name} className="h-full w-full object-cover" />
                        {img.is_primary && (
                          <span className="absolute left-0 top-0 bg-[#164A36] p-0.5 text-white">
                            <Star className="h-2.5 w-2.5" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setRemovedImageIds((prev) => [...prev, img.id])}
                          title="Remove photo"
                          className="absolute bottom-0 right-0 bg-red-700 px-1 py-0.5 text-[9px] text-white"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <FormField label="Primary Image URL" htmlFor="prod-img">
                  <TextInput
                    id="prod-img"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... (sets/replaces primary image)"
                  />
                </FormField>

                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[200px] flex-1">
                    <FormField label="Add Extra Gallery Photo URL" htmlFor="prod-extra-img">
                      <TextInput
                        id="prod-extra-img"
                        value={newGalleryUrl}
                        onChange={(e) => setNewGalleryUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </FormField>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!newGalleryUrl.trim()) return;
                      setExtraImageUrls((prev) => [...prev, newGalleryUrl.trim()]);
                      setNewGalleryUrl('');
                    }}
                  >
                    + Add URL
                  </Button>
                </div>

                {extraImageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {extraImageUrls.map((url, idx) => (
                      <span
                        key={`${url}-${idx}`}
                        className="inline-flex items-center gap-1.5 border border-[#E5E9E5] bg-white px-2 py-1 text-[11px]"
                      >
                        <span className="max-w-[160px] truncate">{url}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setExtraImageUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-700"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#606760]">
                  <label
                    htmlFor="prod-img-file"
                    className="cursor-pointer border border-[#D4DBD4] bg-white px-2.5 py-1 font-medium text-[#111111] transition-colors hover:border-[#164A36]"
                  >
                    {imageFiles.length > 0
                      ? `Selected ${imageFiles.length} file(s)`
                      : 'Upload Multi-Image Files (JPG/PNG/WebP)'}
                  </label>
                  <input
                    id="prod-img-file"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => setImageFiles(Array.from(e.target.files ?? []))}
                  />
                  {imageFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setImageFiles([])}
                      className="text-red-700 hover:underline"
                    >
                      Clear uploads
                    </button>
                  )}
                </div>
              </div>

              <FormField label="Full Description" htmlFor="prod-desc">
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
                <span>Highlight as Featured Product on Web & Mobile</span>
              </label>
            </div>
          )}

          {activeTab === 'formulation' && (
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-medium text-[#111111]">
                  Quick-Select Skin Types (Synced with Web & Mobile Shop Filters)
                </p>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SKIN_TYPE_PRESETS.map((st) => {
                    const active = activeSkinTypesSet.has(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => toggleToken(skinTypesText, setSkinTypesText, st)}
                        className={`border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                          active
                            ? 'border-[#164A36] bg-[#164A36] text-white'
                            : 'border-[#E5E9E5] bg-white text-[#606760] hover:border-[#164A36]'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
                <TextInput
                  id="prod-skintypes"
                  value={skinTypesText}
                  onChange={(e) => setSkinTypesText(e.target.value)}
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[#111111]">
                  Quick-Select Skin Concerns
                </p>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SKIN_CONCERN_PRESETS.map((sc) => {
                    const active = activeSkinConcernsSet.has(sc);
                    return (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => toggleToken(skinConcernsText, setSkinConcernsText, sc)}
                        className={`border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                          active
                            ? 'border-[#164A36] bg-[#164A36] text-white'
                            : 'border-[#E5E9E5] bg-white text-[#606760] hover:border-[#164A36]'
                        }`}
                      >
                        {sc.replace('_', ' ')}
                      </button>
                    );
                  })}
                </div>
                <TextInput
                  id="prod-concerns"
                  value={skinConcernsText}
                  onChange={(e) => setSkinConcernsText(e.target.value)}
                />
              </div>

              <FormField label="Key Benefits (Comma separated)" htmlFor="prod-benefits">
                <TextInput
                  id="prod-benefits"
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                />
              </FormField>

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
                  Define separate SKU, barcode, size/shade, and USD pricing per variant.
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
                        size_or_shade: '',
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
                    className="grid grid-cols-2 gap-3 border border-[#E5E9E5] bg-[#F7F8F7] p-3.5 sm:grid-cols-4"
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
                    <FormField label="Barcode">
                      <TextInput
                        value={v.barcode}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].barcode = e.target.value;
                          setVariants(copy);
                        }}
                      />
                    </FormField>
                    <FormField label="Size / Shade">
                      <TextInput
                        value={v.size_or_shade}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].size_or_shade = e.target.value;
                          setVariants(copy);
                        }}
                        placeholder="50ml or #06"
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
                      <label className="inline-flex cursor-pointer items-center gap-1.5 pb-2 text-xs text-[#111111]">
                        <input
                          type="checkbox"
                          checked={v.is_active}
                          onChange={(e) => {
                            const copy = [...variants];
                            copy[idx].is_active = e.target.checked;
                            setVariants(copy);
                          }}
                          className="h-3.5 w-3.5 accent-[#164A36]"
                        />
                        <span>Active</span>
                      </label>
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
