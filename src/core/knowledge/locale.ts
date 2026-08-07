/**
 * Langue de l'interface — deux locales, résolues par une fonction pure.
 *
 * Le §8 impose l'internationalisation FR/EN dès le départ, et le §Principes impose que rien ne
 * quitte le navigateur : la langue se déduit donc de ce que le navigateur déclare, jamais d'une
 * requête. `chrome.i18n` a été écarté (voir ADR 009) — il ne sert pas les textes du glossaire, qui
 * doivent rester des données consultables par le moteur et par les tests.
 */

export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Ce que l'utilisateur peut choisir : une langue, ou la déduction automatique. */
export const LOCALE_PREFERENCES = ['auto', ...LOCALES] as const;
export type LocalePreference = (typeof LOCALE_PREFERENCES)[number];

export const DEFAULT_LOCALE: Locale = 'fr';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return typeof value === 'string' && (LOCALE_PREFERENCES as readonly string[]).includes(value);
}

/**
 * Résout la langue effective.
 *
 * Un choix explicite gagne toujours. En `auto`, la première langue déclarée par le navigateur qui
 * correspond à une locale connue l'emporte — `fr-CA` compte comme `fr`. Sans correspondance, le
 * français reste la langue par défaut : le catalogue pédagogique a été écrit en français, et
 * l'anglais en est la traduction.
 */
export function resolveLocale(
  preference: LocalePreference,
  declared: readonly string[] = [],
): Locale {
  if (preference !== 'auto') return preference;

  for (const language of declared) {
    const base = language.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }

  return DEFAULT_LOCALE;
}

/** Ce que le navigateur déclare, dans l'ordre de préférence de l'utilisateur. */
export function declaredLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages ?? [navigator.language];
}
