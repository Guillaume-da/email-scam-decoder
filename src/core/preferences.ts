import type { Exclusion } from './exclusions';
import type { LocalePreference } from './knowledge/locale';
import { isLocalePreference } from './knowledge/locale';

/**
 * Les préférences, et leur relecture défensive.
 *
 * Séparé de l'adaptateur de stockage pour rester une fonction pure, testable sans navigateur — la
 * même règle que pour les règles de détection (§5, contrainte forte).
 *
 * `parsePreferences` ne jette jamais. Une clé écrite par une version antérieure, un réglage
 * corrompu, un objet à moitié rempli : dans tous les cas on retombe sur des valeurs utilisables.
 * Une extension qui refuse d'afficher sa bannière parce qu'un réglage est illisible dessert
 * l'utilisateur plus qu'elle ne le protège.
 */

export type Preferences = {
  locale: LocalePreference;
  exclusions: Exclusion[];
};

export const DEFAULT_PREFERENCES: Preferences = { locale: 'auto', exclusions: [] };

export function parsePreferences(stored: unknown): Preferences {
  if (typeof stored !== 'object' || stored === null) return { ...DEFAULT_PREFERENCES };
  const raw = stored as Partial<Record<keyof Preferences, unknown>>;

  return {
    locale: isLocalePreference(raw.locale) ? raw.locale : DEFAULT_PREFERENCES.locale,
    // Une entrée malformée est écartée, les autres sont conservées : perdre toute la liste pour un
    // enregistrement abîmé rendrait à l'utilisateur des messages qu'il avait choisi de ne plus voir.
    exclusions: Array.isArray(raw.exclusions) ? raw.exclusions.filter(isExclusion) : [],
  };
}

function isExclusion(value: unknown): value is Exclusion {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Partial<Exclusion>;
  return (
    (entry.kind === 'address' || entry.kind === 'domain') &&
    typeof entry.value === 'string' &&
    typeof entry.addedAt === 'string'
  );
}
