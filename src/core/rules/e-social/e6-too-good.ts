import { TOO_GOOD } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E6` — trop beau pour être vrai.
 *
 * Remboursement d'impôts, colis en attente, loterie, héritage. L'appât fonctionne parce qu'il
 * s'appuie sur quelque chose que la victime attend réellement — un remboursement possible, un colis
 * commandé la veille.
 *
 * Seuil à 5, franchi par une combinaison : « remboursement » seul (3 points) est un mot du courrier
 * administratif ordinaire.
 */
export const e6TooGood = makeLexicalRule({
  id: 'E6',
  /**
   * Poids abaissé de 32 à 15 par la campagne anti-faux-positifs de la phase 6.
   *
   * « Remboursement » et un montant précis sont les mots d'un vrai courrier d'assureur, d'un vrai
   * avis d'imposition, d'un vrai avoir commercial. Le lexique ne peut pas les départager d'un
   * appât — seul le contexte le peut, et c'est le rôle des autres règles. À 32 points, un
   * remboursement légitime sortait en `suspect` à lui seul ; à 15, il reste un amplificateur.
   * `scenario-03` atteint toujours `danger` par ses échecs d'authentification et ses liens.
   */
  weight: 15,
  severity: 'medium',
  lexicon: TOO_GOOD,
  threshold: 5,
});
