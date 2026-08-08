import { useEffect, useState } from 'react';
import { describeProviders } from '../../adapters/registry';
import {
  DEFAULT_PREFERENCES,
  includeSender,
  loadPreferences,
  onPreferencesChanged,
  setLocalePreference,
} from '../../adapters/storage/preferences';
import type { Preferences } from '../../adapters/storage/preferences';
import { eraseLocalData } from '../../adapters/storage/erase';
import type { Exclusion } from '../../core/exclusions';
import { declaredLanguages, resolveLocale } from '../../core/knowledge/locale';
import type { LocalePreference } from '../../core/knowledge/locale';
import { stringsFor } from '../strings';
import { EraseData } from './EraseData';
import { ExclusionList } from './ExclusionList';
import { Glossary } from './Glossary';
import { LanguageChooser } from './LanguageChooser';

/**
 * Page d'options — préférences, exclusions, glossaire (§5, §8).
 *
 * Elle s'abonne au stockage plutôt que de recharger ses données après chaque écriture : la
 * bannière injectée écrit dans le même espace, et deux vues qui divergent sur ce qui est exclu
 * seraient impossibles à comprendre pour l'utilisateur.
 */
export function OptionsPage() {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    void loadPreferences().then(setPreferences);
    return onPreferencesChanged(setPreferences);
  }, []);

  const locale = resolveLocale(preferences.locale, declaredLanguages());
  const strings = stringsFor(locale);

  const changeLocale = (next: LocalePreference): void => {
    // Optimiste : le réglage doit répondre au clic, pas à l'aller-retour du stockage.
    setPreferences((current) => ({ ...current, locale: next }));
    void setLocalePreference(next);
  };

  const removeExclusion = (exclusion: Exclusion): void => {
    setPreferences((current) => ({
      ...current,
      exclusions: current.exclusions.filter(
        (entry) => !(entry.kind === exclusion.kind && entry.value === exclusion.value),
      ),
    }));
    void includeSender(exclusion.kind, exclusion.value);
  };

  return (
    <main className="mx-auto max-w-3xl px-5 py-8 text-slate-900 dark:text-slate-100">
      <header>
        <h1 className="text-[22px] font-bold">{strings.appName}</h1>
        <p className="mt-1 text-[14px] text-slate-600 dark:text-slate-400">{strings.options.intro}</p>
        <p className="mt-3 rounded border-l-2 border-slate-400 bg-slate-50 py-2 pl-3 text-[13px] dark:border-slate-500 dark:bg-slate-800/60">
          {strings.options.privacy(describeProviders(locale))}
        </p>
      </header>

      <LanguageChooser value={preferences.locale} effective={locale} onChange={changeLocale} />

      <ExclusionList
        exclusions={preferences.exclusions}
        locale={locale}
        onRemove={removeExclusion}
      />

      <EraseData
        locale={locale}
        onErase={async () => {
          await eraseLocalData();
          // Optimiste, comme le choix de langue : l'abonnement au stockage notifiera aussi la
          // suppression, mais l'écran ne doit pas attendre l'aller-retour pour cesser d'afficher
          // les exclusions qu'on vient d'effacer.
          setPreferences({ ...DEFAULT_PREFERENCES });
        }}
      />

      <Glossary locale={locale} />
    </main>
  );
}
