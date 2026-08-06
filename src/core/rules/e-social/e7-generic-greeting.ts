import { GENERIC_GREETING } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E7` — formule générique alors que l'expéditeur prétend vous connaître.
 *
 * « Cher client » de la part d'un organisme qui possède votre nom, votre numéro de dossier et votre
 * historique. L'attaquant, lui, ne dispose que de votre adresse.
 *
 * Poids faible : beaucoup d'envois de masse légitimes emploient les mêmes formules. Le signal ne
 * vaut qu'en renfort.
 */
export const e7GenericGreeting = makeLexicalRule({
  id: 'E7',
  weight: 8,
  severity: 'low',
  lexicon: GENERIC_GREETING,
  threshold: 3,
});
