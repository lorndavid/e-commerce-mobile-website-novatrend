import { en } from '../i18n/en';
import { km } from '../i18n/km';
import { useAdminUiStore } from '../stores/admin-ui-store';

export function useAdminTranslation() {
  const language = useAdminUiStore((s) => s.language);
  const setLanguage = useAdminUiStore((s) => s.setLanguage);

  return {
    t: language === 'km' ? km : en,
    language,
    setLanguage,
  };
}
