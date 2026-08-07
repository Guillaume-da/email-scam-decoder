import { GIFT_CARDS } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E4` — demande de cartes cadeaux.
 *
 * Signal quasiment sans faux positif : aucune entreprise ne règle quoi que ce soit en cartes
 * cadeaux, et aucun dirigeant n'en demande à un collaborateur. Le procédé est prisé parce que les
 * codes sont irréversibles et intraçables une fois transmis.
 *
 * Seuil à 5 malgré tout : « carte cadeau » seul (4 points) est une promotion commerciale ordinaire
 * en décembre. Il faut la mention **et** un second élément — les codes réclamés, une marque de
 * carte prépayée nommée.
 */
export const e4GiftCards = makeLexicalRule({
  id: 'E4',
  weight: 32,
  severity: 'high',
  lexicon: GIFT_CARDS,
  threshold: 5,
});
