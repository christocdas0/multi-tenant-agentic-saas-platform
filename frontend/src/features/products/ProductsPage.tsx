import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import {
  useCreateProductMutation,
  useDeleteProductMutation,
  useEnrichProductMutation,
  useGetProductsQuery,
} from '@/store/apiSlice';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Sparkles, Trash2, Pencil, Plus, Upload, X } from 'lucide-react';
import type { Product } from '@/types';

// ── Products Page ─────────────────────────────────────────────────────────────
// Product list with pagination and mutation-driven cache invalidation.

interface CreateProductForm {
  sku: string;
  name: string;
  description: string;
  category: string;
  price: string;
  currency: string;
  image_url: string;
  tags: string[];
  metadata: Record<string, unknown>;
}

const initialForm: CreateProductForm = {
  sku: '',
  name: '',
  description: '',
  category: '',
  price: '',
  currency: 'USD',
  image_url: '',
  tags: [],
  metadata: {},
};

export default function ProductsPage() {
  const { t } = useTranslation();
  const user = useAppSelector((state) => state.auth.user);
  const activeTenant = useAppSelector((state) => state.tenant.activeTenant);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateProductForm>(initialForm);
  const [formError, setFormError] = useState('');
  const [aiMessage, setAiMessage] = useState('');
  const { data, isLoading, isFetching } = useGetProductsQuery({
    page,
    pageSize: 10,
    tenantScope: activeTenant?.id ?? null,
  });
  const [createProduct, { isLoading: isCreating }] = useCreateProductMutation();
  const [enrichProduct, { isLoading: isEnriching }] = useEnrichProductMutation();
  const [deleteProduct, { isLoading: isDeleting }] = useDeleteProductMutation();

  const requiresTenantSelection = user?.role === 'platform_admin' && !activeTenant;
  const canCreateProducts = ['platform_admin', 'tenant_admin', 'buyer', 'planner'].includes(user?.role ?? '');
  const canDeleteProducts = ['platform_admin', 'tenant_admin'].includes(user?.role ?? '');

  useEffect(() => {
    setPage(1);
  }, [activeTenant?.id]);

  const closeCreateModal = () => {
    resetForm();
    setAiMessage('');
    setIsCreateOpen(false);
  };

  const handleFieldChange = (field: keyof CreateProductForm) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };

  const resetForm = () => {
    setForm(initialForm);
    setFormError('');
    setAiMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEnrichProduct = async () => {
    setFormError('');
    setAiMessage('');

    if (requiresTenantSelection) {
      setFormError('Select a tenant before generating AI suggestions.');
      return;
    }

    if (!form.name.trim() && !form.description.trim() && !form.category.trim()) {
      setFormError('Enter at least a name, description, or category before generating AI suggestions.');
      return;
    }

    try {
      const result = await enrichProduct({
        sku: form.sku.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        currency: form.currency.trim().toUpperCase() || 'USD',
        image_url: form.image_url.trim() || undefined,
      }).unwrap();

      setForm((current) => ({
        ...current,
        name: result.suggestion.name || current.name,
        description: result.suggestion.description || current.description,
        category: result.suggestion.category || current.category,
        tags: result.suggestion.tags.length ? result.suggestion.tags : current.tags,
        metadata: Object.keys(result.suggestion.metadata).length ? result.suggestion.metadata : current.metadata,
      }));
      const tagSummary = result.suggestion.tags.length
        ? ` Tags: ${result.suggestion.tags.join(', ')}.`
        : '';
      setAiMessage((result.suggestion.rationale || 'AI suggestions applied to the product form.') + tagSummary);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;

      setFormError(message ?? 'Failed to generate AI suggestions.');
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Please choose a valid image file.');
      event.target.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setFormError('Image size must be 2 MB or less.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setForm((current) => ({ ...current, image_url: result }));
      setFormError('');
    };
    reader.onerror = () => {
      setFormError('Failed to read the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const clearSelectedImage = () => {
    setForm((current) => ({ ...current, image_url: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreateProduct = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    if (requiresTenantSelection) {
      setFormError('Select a tenant before creating a product.');
      return;
    }

    if (!form.sku.trim() || !form.name.trim() || !form.price.trim()) {
      setFormError('SKU, name, and price are required.');
      return;
    }

    const numericPrice = Number(form.price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setFormError('Price must be a valid non-negative number.');
      return;
    }

    try {
      await createProduct({
        sku: form.sku.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        price: numericPrice,
        currency: form.currency.trim().toUpperCase() || 'USD',
        image_url: form.image_url.trim() || undefined,
        tags: form.tags,
        metadata: form.metadata,
      }).unwrap();

      resetForm();
      setIsCreateOpen(false);
      setPage(1);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { detail?: string } }).data?.detail
          : undefined;

      setFormError(message ?? 'Failed to create product.');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Delete this product?')) {
      await deleteProduct(id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('nav.products')}</h1>
        {canCreateProducts ? (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('common.addNew')}
          </Button>
        ) : null}
      </div>

      {!canCreateProducts && (
        <p className="text-sm text-muted-foreground">
          Your current role is read-only for the product catalogue.
        </p>
      )}

      <Modal
        open={isCreateOpen && canCreateProducts}
        title="Add Product"
        description="Create a new product for the current tenant scope."
        onClose={closeCreateModal}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={handleEnrichProduct} isLoading={isEnriching} disabled={requiresTenantSelection}>
              <Sparkles className="h-4 w-4" />
              Generate with AI
            </Button>
            <Button type="submit" form="create-product-form" isLoading={isCreating} disabled={requiresTenantSelection}>
              Save Product
            </Button>
            <Button type="button" variant="outline" onClick={closeCreateModal}>
              {t('common.cancel')}
            </Button>
          </>
        }
      >
        <form id="create-product-form" className="space-y-4" onSubmit={handleCreateProduct}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">SKU</label>
              <input
                value={form.sku}
                onChange={handleFieldChange('sku')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="TSHIRT-001"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Name</label>
              <input
                value={form.name}
                onChange={handleFieldChange('name')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Classic T-Shirt"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Category</label>
              <input
                value={form.category}
                onChange={handleFieldChange('category')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Apparel"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Price</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={handleFieldChange('price')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="25.99"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Currency</label>
              <input
                value={form.currency}
                onChange={handleFieldChange('currency')}
                maxLength={3}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="USD"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Image URL</label>
              <input
                value={form.image_url}
                onChange={handleFieldChange('image_url')}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="https://example.com/product.jpg"
              />
            </div>
          </div>

          <div className="rounded-lg border border-dashed p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-medium">Upload Local Image</p>
                <p className="text-xs text-muted-foreground">
                  Choose an image from your system. It will be stored using the current image URL field.
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-4 w-4" />
                  Choose Image
                </Button>
                {form.image_url && (
                  <Button type="button" variant="ghost" onClick={clearSelectedImage}>
                    <X className="h-4 w-4" />
                    Clear Image
                  </Button>
                )}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />

            {form.image_url && (
              <div className="mt-4 overflow-hidden rounded-lg border bg-muted/20">
                <img
                  src={form.image_url}
                  alt="Product preview"
                  className="h-48 w-full object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Description</label>
            <textarea
              value={form.description}
              onChange={handleFieldChange('description')}
              rows={4}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="100% cotton crew-neck t-shirt"
            />
          </div>

          {requiresTenantSelection && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              Select a tenant before creating a product.
            </p>
          )}

          {aiMessage && (
            <p className="rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">
              {aiMessage}
            </p>
          )}

          {formError && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          )}
        </form>
      </Modal>

      {isLoading ? (
        <p className="text-muted-foreground">{t('common.loading')}</p>
      ) : (
        <>
          {data?.items.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {data.items.map((product: Product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onDelete={() => handleDelete(product.id)}
                  isDeleting={isDeleting}
                  canDelete={canDeleteProducts}
                />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {t('common.noData')}
              </CardContent>
            </Card>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 1 || isFetching}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {page} of {data?.totalPages ?? 1}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= (data?.totalPages ?? 1) || isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ProductCard({
  product,
  onDelete,
  isDeleting,
  canDelete,
}: {
  product: Product;
  onDelete: () => void;
  isDeleting: boolean;
  canDelete: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base">{product.name}</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">SKU: {product.sku}</p>
          </div>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
            {product.category}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{product.description}</p>
        <div className="flex items-center justify-between">
          <span className="font-semibold">
            {product.currency} {product.price.toLocaleString()}
          </span>
          {canDelete ? (
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" disabled>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={onDelete}
                isLoading={isDeleting}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
