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
 *
 * **Ce qui rend le couperet tenable, c'est le lexique, pas le seuil.** Tant que `OTP` contenait
 * « code de vérification », la règle sortait en `Danger` sur le courrier de double authentification
 * de n'importe quelle banque — un faux positif au plus haut niveau, sur le message le plus banal
 * qui soit. Le lexique ne décrit plus un code : il décrit une **demande de transmission**, qui
 * n'existe pas dans le courrier légitime. Voir ADR 008 et la fixture
 * `legitimate/code-2fa-legitime.eml`, qui verrouille ce point.
 */
export const e5OtpRequest = makeLexicalRule({
  id: 'E5',
  weight: 55,
  severity: 'critical',
  isCritical: true,
  lexicon: OTP,
  threshold: 5,
  singleHitIsEnough: true,
});
