import { useEffect, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import { describeProviders } from '../../adapters/registry';
import {
  DEFAULT_PREFERENCES,
  excludeSender,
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
import { importKey } from '../../core/message-source/eml-import';
import type { AnalyzeRequest, AnalyzeResponse } from '../../types/messages';
import { stringsFor } from '../strings';
import { AnalysisPanel } from '../panel/AnalysisPanel';
import { EmlImport } from './EmlImport';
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
  /** Le dernier fichier examiné, ou `null`. Jamais persisté : il disparaît avec l'onglet. */
  const [imported, setImported] = useState<AnalyzeResponse | null>(null);
  /**
   * Compteur de clés d'import.
   *
   * Rien n'est mis en cache pour un fichier — il n'y a aucune requête réseau à éviter — mais deux
   * fichiers déposés d'affilée doivent produire deux clés distinctes, faute de quoi l'interface ne
   * saurait pas que la réponse a changé.
   */
  const importCount = useRef(0);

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
    /*
      Le volet est fixé à la fenêtre (ADR 016) : dans un onglet plein, il recouvre la moitié droite
      de la page. On décale donc le contenu tant qu'il est ouvert, au lieu de laisser l'utilisateur
      lire ses réglages derrière un panneau.
    */
    <main
      className={`mx-auto max-w-3xl px-5 py-8 text-slate-900 dark:text-slate-100 ${
        imported?.type === 'parsed' ? 'lg:mr-[452px]' : ''
      }`}
    >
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

      <EmlImport
        locale={locale}
        analyzed={imported !== null}
        onSubmit={async (rawBinary) => {
          const response = (await browser.runtime.sendMessage({
            type: 'analyze',
            rawBinary,
            messageKey: importKey(importCount.current += 1),
            // Un fichier importé n'alimente pas le carnet de contacts : voir ADR 019 et
            // `MessageOrigin`. C'est la seule différence avec le courrier venu du webmail.
            origin: 'import',
          } satisfies AnalyzeRequest)) as AnalyzeResponse | undefined;

          if (response === undefined) throw new Error('le service d’analyse n’a pas répondu');
          setImported(response);
        }}
      />

      {imported?.type === 'parsed' && (
        <AnalysisPanel
          summary={imported.summary}
          assessment={imported.assessment}
          locale={locale}
          onClose={() => setImported(null)}
          onMarkLegitimate={(address) => {
            void excludeSender('address', address);
            setImported(null);
          }}
        />
      )}

      {/*
        Un fichier illisible se dit ici et non dans le composant de dépôt : le refus d'un fichier qui
        n'est pas un message est une erreur de choix, l'échec du parsing est une erreur de contenu.
        Les confondre priverait l'utilisateur du seul indice qui distingue les deux.
      */}
      {imported?.type === 'parse-error' && (
        <p role="alert" className="mt-2 text-[13px] text-alert-text">
          {strings.banner.unavailableTitle}
        </p>
      )}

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
