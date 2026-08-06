import { BANK_DETAILS } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E3` — changement de coordonnées bancaires.
 *
 * Le cœur de la fraude au virement : une facture légitime attendue, un message qui annonce un
 * changement de RIB, et le paiement part chez l'attaquant. Le montant est souvent le bon, le nom
 * du fournisseur aussi — seul le compte change.
 *
 * Seuil à 4 : le mot « virement » seul ne suffit pas, il faut l'annonce d'un changement.
 */
export const e3BankDetails = makeLexicalRule({
  id: 'E3',
  weight: 32,
  severity: 'high',
  lexicon: BANK_DETAILS,
  threshold: 4,
});
