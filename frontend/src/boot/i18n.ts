import { Lang } from 'quasar';
import { defineBoot } from '#q-app';
import { currentLocale } from '@/i18n';
import { createTranslator } from '@/i18n/translator';

export default defineBoot(async () => {
  const locale = currentLocale();
  document.documentElement.lang = locale;
  if (locale === 'en') return;

  // Quasar's own component strings (table pagination, date picker, etc.).
  const [quasarLang, dict] = await Promise.all([
    import('quasar/lang/zh-TW'),
    import('@/i18n/zh-TW'),
  ]);
  // Quasar's bundled zh-TW pack declares prevRangeYears(range: number) where
  // QuasarLanguage expects an optional parameter; the runtime shape matches.
  Lang.set(quasarLang.default as unknown as Parameters<typeof Lang.set>[0]);
  createTranslator(dict.default).observe(document.body);
});
