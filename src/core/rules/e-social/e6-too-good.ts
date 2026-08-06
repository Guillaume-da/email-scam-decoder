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
  weight: 32,
  severity: 'medium',
  lexicon: TOO_GOOD,
  threshold: 4,
});
