import { browser } from 'wxt/browser';
import { addExclusion, removeExclusion } from '../../core/exclusions';
import type { ExclusionKind } from '../../core/exclusions';
import type { LocalePreference } from '../../core/knowledge/locale';
import { DEFAULT_PREFERENCES, parsePreferences } from '../../core/preferences';
import type { Preferences } from '../../core/preferences';

/**
 * Préférences et exclusions, dans le stockage local du navigateur.
 *
 * `storage.local` et non `storage.sync` : le §2.1 impose que rien ne quitte le navigateur, et
 * `sync` relaie les données par les serveurs du navigateur. Une liste d'expéditeurs marqués
 * légitimes est une liste de correspondants — exactement ce qu'on ne synchronise pas.
 *
 * Ce fichier ne contient que les entrées-sorties. La validation vit dans `core/preferences.ts`,
 * pure et testable sans navigateur.
 */

const STORAGE_KEY = 'preferences';

export type { Preferences } from '../../core/preferences';
export { DEFAULT_PREFERENCES } from '../../core/preferences';

export async function loadPreferences(): Promise<Preferences> {
  try {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    return parsePreferences(stored[STORAGE_KEY]);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: preferences });
}

/**
 * Efface les préférences, exclusions comprises.
 *
 * La langue repart en `auto` avec le reste : un effacement qui garderait un réglage n'en serait
 * pas un, et la page d'options annonce exactement ce qui disparaît. Voir `eraseLocalData`.
 */
export async function clearPreferences(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEY);
}

export async function setLocalePreference(locale: LocalePreference): Promise<Preferences> {
  const preferences = { ...(await loadPreferences()), locale };
  await savePreferences(preferences);
  return preferences;
}

export async function excludeSender(kind: ExclusionKind, value: string): Promise<Preferences> {
  const current = await loadPreferences();
  const preferences = {
    ...current,
    exclusions: addExclusion(current.exclusions, kind, value, new Date().toISOString().slice(0, 10)),
  };
  await savePreferences(preferences);
  return preferences;
}

export async function includeSender(kind: ExclusionKind, value: string): Promise<Preferences> {
  const current = await loadPreferences();
  const preferences = { ...current, exclusions: removeExclusion(current.exclusions, kind, value) };
  await savePreferences(preferences);
  return preferences;
}

/**
 * Notifie les autres pages de l'extension.
 *
 * La bannière injectée et la page d'options écrivent dans le même espace : sans cet abonnement,
 * retirer une exclusion depuis les options laisserait Gmail afficher l'ancien état jusqu'au
 * rechargement — un réglage qui semble ne pas fonctionner.
 */
export function onPreferencesChanged(listener: (preferences: Preferences) => void): () => void {
  const handler = (changes: Record<string, { newValue?: unknown }>, area: string): void => {
    if (area !== 'local' || !(STORAGE_KEY in changes)) return;
    listener(parsePreferences(changes[STORAGE_KEY]?.newValue));
  };

  browser.storage.onChanged.addListener(handler);
  return () => browser.storage.onChanged.removeListener(handler);
}
