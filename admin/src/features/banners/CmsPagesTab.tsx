import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Globe, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Overlays';
import { FormField, TextareaInput, TextInput } from '../../components/forms/FormControls';
import { cmsApi, type CmsPagePayload } from '../../services/cms-api';
import { extractApiError } from '../../services/api-client';
import { useAdminToastStore } from '../../stores/admin-toast-store';
import type { CmsPageRecord } from '../../types/admin';

interface PageFormState {
  slug: string;
  eyebrow: string;
  title: string;
  title_km: string;
  meta_description: string;
  content: string;
  content_km: string;
  is_published: boolean;
}

const EMPTY_PAGE_FORM: PageFormState = {
  slug: '',
  eyebrow: '',
  title: '',
  title_km: '',
  meta_description: '',
  content: '',
  content_km: '',
  is_published: true,
};

export function CmsPagesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const pushToast = useAdminToastStore((s) => s.pushToast);

  const [selectedPageId, setSelectedPageId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState<PageFormState>(EMPTY_PAGE_FORM);
  const [langTab, setLangTab] = useState<'en' | 'km'>('en');
  const [deleteTarget, setDeleteTarget] = useState<CmsPageRecord | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-cms-pages'],
    queryFn: () => cmsApi.getPages(),
  });

  const pages = data?.pages ?? [];

  useEffect(() => {
    if (selectedPageId === null && pages.length > 0) {
      const first = pages[0];
      setSelectedPageId(first.id);
      setForm({
        slug: first.slug,
        eyebrow: first.eyebrow ?? '',
        title: first.title,
        title_km: first.title_km ?? '',
        meta_description: first.meta_description ?? '',
        content: first.content,
        content_km: first.content_km ?? '',
        is_published: first.is_published,
      });
    }
  }, [pages, selectedPageId]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-cms-pages'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-live-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CmsPagePayload) => cmsApi.createPage(payload),
    onSuccess: (created) => {
      invalidate();
      setSelectedPageId(created.id);
      pushToast({
        type: 'success',
        title: 'CMS page created',
        description: `/api/v1/pages/${created.slug} is now live.`,
      });
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<CmsPagePayload> }) =>
      cmsApi.updatePage(id, payload),
    onSuccess: (updated) => {
      invalidate();
      pushToast({
        type: 'success',
        title: 'CMS page saved & synced',
        description: `/${updated.slug} updated for Website & Mobile.`,
      });
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => cmsApi.deletePage(id),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      setSelectedPageId(null);
      setForm(EMPTY_PAGE_FORM);
      pushToast({ type: 'info', title: 'CMS page deleted' });
    },
    onError: (err) => pushToast({ type: 'error', title: extractApiError(err) }),
  });

  const selectExisting = (p: CmsPageRecord) => {
    setSelectedPageId(p.id);
    setForm({
      slug: p.slug,
      eyebrow: p.eyebrow ?? '',
      title: p.title,
      title_km: p.title_km ?? '',
      meta_description: p.meta_description ?? '',
      content: p.content,
      content_km: p.content_km ?? '',
      is_published: p.is_published,
    });
  };

  const startNewPage = () => {
    setSelectedPageId('new');
    setForm(EMPTY_PAGE_FORM);
    setLangTab('en');
  };

  const handleSave = () => {
    const cleanSlug = form.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
    if (!cleanSlug || !form.title.trim() || !form.content.trim()) {
      pushToast({
        type: 'error',
        title: 'Slug, English title, and English body content are required.',
      });
      return;
    }

    const payload: CmsPagePayload = {
      slug: cleanSlug,
      eyebrow: form.eyebrow.trim() || null,
      title: form.title.trim(),
      title_km: form.title_km.trim() || null,
      meta_description: form.meta_description.trim() || null,
      content: form.content.trim(),
      content_km: form.content_km.trim() || null,
      is_published: form.is_published,
    };

    if (selectedPageId === 'new') {
      createMutation.mutate(payload);
    } else if (typeof selectedPageId === 'number') {
      updateMutation.mutate({ id: selectedPageId, payload });
    }
  };

  const selectedPage =
    typeof selectedPageId === 'number'
      ? pages.find((p) => p.id === selectedPageId) ?? null
      : null;

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Strapi-style Collection Sidebar */}
      <div className="border border-[#E5E9E5] bg-white lg:col-span-4">
        <div className="flex items-center justify-between border-b border-[#E5E9E5] px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-[#111111]">Storefront Pages</p>
            <p className="text-[11px] text-[#606760]">Synced to Web routes & Mobile guide</p>
          </div>
          {canManage && (
            <Button variant="secondary" size="sm" onClick={startNewPage}>
              <Plus className="h-3.5 w-3.5" />
              <span>New Page</span>
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="p-4 text-xs text-[#606760]">Loading CMS pages...</div>
        ) : isError ? (
          <div className="p-4 text-xs text-red-700">{extractApiError(error)}</div>
        ) : (
          <div className="divide-y divide-[#E5E9E5]">
            {pages.map((p) => {
              const active = selectedPageId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectExisting(p)}
                  className={`flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                    active ? 'bg-[#F1F6F3] text-[#164A36]' : 'hover:bg-[#F7F8F7]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#111111]">{p.title}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#606760]">/{p.slug}</p>
                  </div>
                  <span
                    className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] ${
                      p.is_published
                        ? 'border-[#164A36]/25 bg-[#F1F6F3] text-[#164A36]'
                        : 'border-[#E5E9E5] bg-[#F7F8F7] text-[#606760]'
                    }`}
                  >
                    {p.is_published ? 'Live' : 'Draft'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Bilingual Content Editor */}
      <div className="space-y-4 border border-[#E5E9E5] bg-white p-5 lg:col-span-8">
        {isLoading && selectedPageId === null ? (
          <div className="py-12 text-center text-xs text-[#606760]">Loading CMS page editor...</div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] pb-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#164A36]" />
            <h3 className="text-sm font-semibold text-[#111111]">
              {selectedPageId === 'new'
                ? 'Create Storefront Page'
                : selectedPage
                  ? `Editing: /${selectedPage.slug}`
                  : 'Select a page'}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex border border-[#E5E9E5] bg-[#F7F8F7] p-0.5">
              <button
                type="button"
                onClick={() => setLangTab('en')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium ${
                  langTab === 'en' ? 'bg-white text-[#164A36] shadow-2xs' : 'text-[#606760]'
                }`}
              >
                <Globe className="h-3 w-3" />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => setLangTab('km')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium ${
                  langTab === 'km' ? 'bg-white text-[#164A36] shadow-2xs' : 'text-[#606760]'
                }`}
              >
                <span>ខ្មែរ (Khmer)</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="URL Slug"
            htmlFor="cms-page-slug"
            required
            hint="Use about, shipping, returns, privacy, terms, or custom slug."
          >
            <TextInput
              id="cms-page-slug"
              value={form.slug}
              onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
              placeholder="shipping"
            />
          </FormField>

          <FormField label="Eyebrow Tag" htmlFor="cms-page-eyebrow">
            <TextInput
              id="cms-page-eyebrow"
              value={form.eyebrow}
              onChange={(e) => setForm((p) => ({ ...p, eyebrow: e.target.value }))}
              placeholder="NATIONWIDE CAMBODIA COURIER"
            />
          </FormField>
        </div>

        {langTab === 'en' ? (
          <div className="space-y-4">
            <FormField label="Page Headline (English)" htmlFor="cms-page-title-en" required>
              <TextInput
                id="cms-page-title-en"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Cambodia Shipping & Delivery Policy"
              />
            </FormField>
            <FormField
              label="Body Content (English — separate paragraphs with blank lines)"
              htmlFor="cms-page-body-en"
              required
            >
              <TextareaInput
                id="cms-page-body-en"
                rows={8}
                value={form.content}
                onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
              />
            </FormField>
          </div>
        ) : (
          <div className="space-y-4">
            <FormField label="Page Headline (Khmer / ខ្មែរ)" htmlFor="cms-page-title-km">
              <TextInput
                id="cms-page-title-km"
                value={form.title_km}
                onChange={(e) => setForm((p) => ({ ...p, title_km: e.target.value }))}
                placeholder="គោលការណ៍ដឹកជញ្ជូនទូទាំងប្រទេសកម្ពុជា"
              />
            </FormField>
            <FormField label="Body Content (Khmer / ខ្មែរ)" htmlFor="cms-page-body-km">
              <TextareaInput
                id="cms-page-body-km"
                rows={8}
                value={form.content_km}
                onChange={(e) => setForm((p) => ({ ...p, content_km: e.target.value }))}
              />
            </FormField>
          </div>
        )}

        <FormField label="SEO Meta Description" htmlFor="cms-page-meta">
          <TextInput
            id="cms-page-meta"
            value={form.meta_description}
            onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
            placeholder="Concise search summary..."
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9E5] pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111111]">
            <input
              type="checkbox"
              checked={form.is_published}
              onChange={(e) => setForm((p) => ({ ...p, is_published: e.target.checked }))}
              className="h-4 w-4 accent-[#164A36]"
            />
            <span>Published on Website & Mobile API</span>
          </label>

          {canManage && (
            <div className="flex items-center gap-2">
              {selectedPage && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteTarget(selectedPage)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Page</span>
                </Button>
              )}
              <Button variant="primary" size="md" disabled={isSaving} onClick={handleSave}>
                <Save className="h-3.5 w-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Page'}</span>
              </Button>
            </div>
          )}
        </div>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete CMS Page?"
        description={`Remove "/${deleteTarget?.slug ?? ''}" from the CMS? Built-in storefront routes will fall back to default static text.`}
        confirmLabel="Delete Page"
        tone="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
