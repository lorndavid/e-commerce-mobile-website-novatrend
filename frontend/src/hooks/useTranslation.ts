import { en } from '../i18n/en';
import { km } from '../i18n/km';
import { usePreferencesStore } from '../stores/preferences-store';

export function useTranslation() {
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const t = language === 'km' ? km : en;

  return {
    t,
    language,
    setLanguage,
  };
}
