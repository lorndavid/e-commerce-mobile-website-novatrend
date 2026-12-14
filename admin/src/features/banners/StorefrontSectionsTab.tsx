import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  LayoutTemplate,
  Monitor,
  Save,
  Smartphone,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FormField, TextInput } from '../../components/forms/FormControls';
import type { CmsSettingsData, HomeSectionConfig } from '../../types/admin';

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { key: 'hero', label: 'Single-Image Hero Stage', visible: true, title: '', subtitle: '' },
  { key: 'promise', label: 'Clinical Authenticity Strip', visible: true, title: '', subtitle: '' },
  { key: 'routine_rail', label: 'Explore Your Routine Rail', visible: true, title: '', subtitle: '' },
  { key: 'best_sellers', label: 'Customer Favorites', visible: true, title: '', subtitle: '' },
  { key: 'product_types', label: 'Shop by Product Type', visible: true, title: '', subtitle: '' },
  { key: 'skin_concerns', label: 'Shop by Skin Concern', visible: true, title: '', subtitle: '' },
  { key: 'ingredients', label: 'Shop by Active Ingredient', visible: true, title: '', subtitle: '' },
  { key: 'new_arrivals', label: 'New Arrivals', visible: true, title: '', subtitle: '' },
  { key: 'brands', label: 'Featured Brands', visible: true, title: '', subtitle: '' },
  { key: 'recently_viewed', label: 'Recently Viewed', visible: true, title: '', subtitle: '' },
];

interface StorefrontSectionsTabProps {
  cmsForm: CmsSettingsData;
  setCmsForm: React.Dispatch<React.SetStateAction<CmsSettingsData>>;
  isLoading: boolean;
  isSaving: boolean;
  canManage: boolean;
  onSave: () => void;
}

export function StorefrontSectionsTab({
  cmsForm,
  setCmsForm,
  isLoading,
  isSaving,
  canManage,
  onSave,
}: StorefrontSectionsTabProps) {
  const sections =
    cmsForm.home_sections && cmsForm.home_sections.length > 0
      ? cmsForm.home_sections
      : DEFAULT_HOME_SECTIONS;

  const updateSections = (next: HomeSectionConfig[]) => {
    setCmsForm((prev) => ({ ...prev, home_sections: next }));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    updateSections(copy);
  };

  const toggleVisible = (index: number) => {
    const copy = sections.map((s, idx) =>
      idx === index ? { ...s, visible: !s.visible } : s
    );
    updateSections(copy);
  };

  const updateField = (index: number, field: 'title' | 'subtitle', val: string) => {
    const copy = sections.map((s, idx) =>
      idx === index ? { ...s, [field]: val } : s
    );
    updateSections(copy);
  };

  if (isLoading) {
    return (
      <div className="border border-[#E5E9E5] bg-white p-6 text-xs text-[#606760]">
        Loading Storefront Copy & Modular Home Sections...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {/* Announcement & Footer Editorial Copy */}
        <div className="space-y-4 border border-[#E5E9E5] bg-white p-5">
          <div>
            <h3 className="text-sm font-semibold text-[#111111]">
              Global Announcement Bar & Closing Ritual
            </h3>
            <p className="mt-0.5 text-xs text-[#606760]">
              Synced live across Desktop Web header/footer and Flutter Mobile via{' '}
              <code className="font-mono text-[#164A36]">/api/v1/catalog/pulse</code>.
            </p>
          </div>

          <FormField
            label="Announcement Bar Text (English)"
            htmlFor="cms-announcement-en"
          >
            <TextInput
              id="cms-announcement-en"
              value={cmsForm.announcement_text}
              onChange={(e) =>
                setCmsForm((p) => ({ ...p, announcement_text: e.target.value }))
              }
              placeholder="Authentic Korean & French Skincare • Free Delivery in Phnom Penh over $50 • ABA KHQR Instant Verification"
            />
          </FormField>

          <FormField
            label="Announcement Bar Text (Khmer / ខ្មែរ)"
            htmlFor="cms-announcement-km"
          >
            <TextInput
              id="cms-announcement-km"
              value={cmsForm.announcement_text_km}
              onChange={(e) =>
                setCmsForm((p) => ({ ...p, announcement_text_km: e.target.value }))
              }
              placeholder="ផលិតផលថែរក្សាស្បែកកូរ៉េ និងបារាំងសុទ្ធ • ដឹកជញ្ជូនឥតគិតថ្លៃនៅភ្នំពេញលើសពី $50"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Editorial Closing Eyebrow Tag" htmlFor="cms-closing-tag">
              <TextInput
                id="cms-closing-tag"
                value={cmsForm.closing_tag}
                onChange={(e) => setCmsForm((p) => ({ ...p, closing_tag: e.target.value }))}
                placeholder="DISCOVER THE FORMULATION"
              />
            </FormField>

            <FormField label="Editorial Closing Headline" htmlFor="cms-closing-headline">
              <TextInput
                id="cms-closing-headline"
                value={cmsForm.closing_headline}
                onChange={(e) =>
                  setCmsForm((p) => ({ ...p, closing_headline: e.target.value }))
                }
                placeholder="Pure efficacy for daily ritual."
              />
            </FormField>
          </div>
        </div>

        {/* Modular Home Page Sections Builder (Medusa/Strapi Dynamic Zone UX) */}
        <div className="space-y-4 border border-[#E5E9E5] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
                <LayoutTemplate className="h-4 w-4 text-[#164A36]" />
                <span>Home Section Layout & Ordering</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#606760]">
                Reorder, show/hide, or customize section titles synced directly to Website and Mobile Home screens.
              </p>
            </div>
            {canManage && (
              <Button variant="primary" size="sm" disabled={isSaving} onClick={onSave}>
                <Save className="h-3.5 w-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save CMS Copy'}</span>
              </Button>
            )}
          </div>

          <div className="divide-y divide-[#E5E9E5] border border-[#E5E9E5]">
            {sections.map((section, idx) => (
              <div
                key={section.key}
                className={`space-y-2.5 p-3 transition-colors ${
                  section.visible ? 'bg-white' : 'bg-[#F7F8F7] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center border border-[#E5E9E5] bg-[#F1F6F3] font-mono text-[10px] font-semibold text-[#164A36]">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#111111]">
                        {section.label || section.key}
                      </p>
                      <p className="font-mono text-[10px] text-[#606760]">{section.key}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${section.key} up`}
                      onClick={() => moveSection(idx, -1)}
                      className="inline-flex h-7 w-7 items-center justify-center border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sections.length - 1}
                      aria-label={`Move ${section.key} down`}
                      onClick={() => moveSection(idx, 1)}
                      className="inline-flex h-7 w-7 items-center justify-center border border-[#E5E9E5] bg-white text-[#606760] hover:text-[#111111] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVisible(idx)}
                      className={`inline-flex h-7 items-center gap-1 border px-2 text-[10px] font-semibold uppercase tracking-[0.06em] ${
                        section.visible
                          ? 'border-[#164A36]/25 bg-[#F1F6F3] text-[#164A36]'
                          : 'border-[#E5E9E5] bg-white text-[#606760]'
                      }`}
                    >
                      {section.visible ? (
                        <Eye className="h-3 w-3" />
                      ) : (
                        <EyeOff className="h-3 w-3" />
                      )}
                      <span>{section.visible ? 'Shown' : 'Hidden'}</span>
                    </button>
                  </div>
                </div>

                {section.visible && section.key !== 'hero' && section.key !== 'promise' && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <TextInput
                      placeholder={`Custom heading override for ${section.label || section.key}`}
                      value={section.title}
                      onChange={(e) => updateField(idx, 'title', e.target.value)}
                    />
                    <TextInput
                      placeholder="Optional custom eyebrow/subtitle"
                      value={section.subtitle}
                      onChange={(e) => updateField(idx, 'subtitle', e.target.value)}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Dual Website + Mobile Section Blueprint Preview */}
      <div className="space-y-4 lg:col-span-5">
        <div className="border border-[#E5E9E5] bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#606760]">
              Dual Web & Mobile Section Blueprint
            </h4>
            <div className="flex items-center gap-2 text-[#164A36]">
              <Monitor className="h-3.5 w-3.5" />
              <Smartphone className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="overflow-hidden border border-[#E5E9E5]">
            <div className="bg-[#164A36] px-3 py-2 text-center text-[10px] font-medium text-white">
              {cmsForm.announcement_text.trim() ||
                'Authentic Korean & French Skincare • Free Delivery in Phnom Penh over $50'}
            </div>

            <div className="space-y-1.5 bg-[#FCFDFB] p-3">
              {sections
                .filter((s) => s.visible)
                .map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between border border-[#E5E9E5] bg-white px-2.5 py-1.5"
                  >
                    <span className="text-[11px] font-medium text-[#111111]">
                      {s.title.trim() || s.label || s.key}
                    </span>
                    <span className="font-mono text-[9px] text-[#606760]">{s.key}</span>
                  </div>
                ))}
            </div>

            <div className="space-y-1.5 bg-[#0B2B1E] p-4 text-white">
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8ED6B3]">
                {cmsForm.closing_tag.trim() || 'DISCOVER THE FORMULATION'}
              </p>
              <p className="text-sm font-bold">
                {cmsForm.closing_headline.trim() || 'Pure efficacy for daily ritual.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
