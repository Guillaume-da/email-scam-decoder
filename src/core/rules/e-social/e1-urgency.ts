import {
  URGENCY,
} from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E1` — urgence artificielle.
 *
 * La technique la plus universelle de l'ingénierie sociale : supprimer le temps de la réflexion.
 * Une échéance courte, une menace de suspension, un « dernier avertissement » — l'objectif n'est pas
 * d'informer mais d'empêcher la vérification.
 *
 * Seuil à 5 : « urgent » seul pèse 2 et ne suffit pas. Il faut une combinaison — une injonction
 * **et** un délai, ou une menace **et** une échéance.
 */
export const e1Urgency = makeLexicalRule({
  id: 'E1',
  weight: 15,
  severity: 'medium',
  lexicon: URGENCY,
  threshold: 5,
});
