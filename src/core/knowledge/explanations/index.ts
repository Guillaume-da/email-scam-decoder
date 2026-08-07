import type { Locale } from '../locale';
import { DEFAULT_LOCALE } from '../locale';
import { EN } from './en';
import { FR } from './fr';
import type { Explanation } from './types';

/**
 * Textes pédagogiques — le cœur du produit, dans les deux langues.
 *
 * Le §1 le dit sans ambiguïté : l'objectif n'est pas de rendre un verdict, c'est d'expliquer. Gmail
 * sait déjà trier le spam ; ce que personne ne fait, c'est montrer *quelle* technique est employée,
 * avec les valeurs réelles du message.
 *
 * Les deux catalogues doivent couvrir exactement les mêmes règles : une traduction partielle
 * afficherait un signal sans explication à qui lit en anglais, ce qui revient au filtre muet que le
 * §1 reproche à l'existant. `tests/i18n.test.ts` le vérifie règle par règle.
 */

export type { Explanation } from './types';
export { EN } from './en';
export { FR } from './fr';

export const EXPLANATIONS: Readonly<Record<Locale, Readonly<Record<string, Explanation>>>> = {
  fr: FR,
  en: EN,
};

export function explanationFor(ruleId: string, locale: Locale = DEFAULT_LOCALE): Explanation | null {
  return EXPLANATIONS[locale][ruleId] ?? EXPLANATIONS[DEFAULT_LOCALE][ruleId] ?? null;
}
