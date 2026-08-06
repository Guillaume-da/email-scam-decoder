import { OTP } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E5` — demande d'un code à usage unique.
 *
 * Le code reçu par SMS est la dernière barrière quand le mot de passe est déjà compromis. Le
 * transmettre revient à l'ouvrir soi-même. Aucun service ne demande jamais ce code : il est conçu
 * pour n'être saisi que sur la page officielle, jamais communiqué.
 *
 * **Règle couperet.** Contrairement à presque toutes les autres du catalogue, cette combine n'a
 * aucune version innocente : aucun service, jamais, ne demande ce code par courrier. Diluer son
 * poids dans une somme la rendrait invisible sur un message par ailleurs banal — ce qu'elle est
 * toujours, puisque c'est là tout son intérêt pour l'attaquant.
 */
export const e5OtpRequest = makeLexicalRule({
  id: 'E5',
  weight: 55,
  severity: 'critical',
  isCritical: true,
  lexicon: OTP,
  threshold: 4,
});
