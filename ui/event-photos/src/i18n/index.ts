import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { es } from './locales/es';

/** To add a language: create locales/<code>.ts (typed as Messages) and list its code here. */
const SUPPORTED_LANGUAGES = ['en', 'es'];

i18n.use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: { en: { translation: en }, es: { translation: es } },
        fallbackLng: 'en',
        supportedLngs: SUPPORTED_LANGUAGES,
        // "es-MX" -> "es"
        nonExplicitSupportedLngs: true,
        interpolation: { escapeValue: false }, // React already escapes
        // Always follow the browser's language; no in-app picker and nothing stored.
        detection: { order: ['navigator'], caches: [] }
    });

const syncHtmlLang = (lng: string) => {
    document.documentElement.lang = lng;
};
syncHtmlLang(i18n.resolvedLanguage || 'en');
i18n.on('languageChanged', syncHtmlLang);

export default i18n;
