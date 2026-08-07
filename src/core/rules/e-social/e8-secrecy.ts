import { SECRECY } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E8` — demande de confidentialité ou d'indisponibilité.
 *
 * « N'en parlez à personne », « je suis en réunion, répondez par mail ». Les deux formules ont le
 * même but : empêcher la vérification par un autre canal, qui ferait immédiatement tomber la
 * fraude. C'est le marqueur le plus fiable de la fraude au président.
 *
 * Seuil à 6 : « je suis en réunion » est vrai des dizaines de fois par jour dans une entreprise, et
 * même « n'en parlez à personne » (5 points) garde des usages légitimes — une annonce interne, une
 * négociation en cours. Il faut deux formules pour que le motif apparaisse.
 */
export const e8Secrecy = makeLexicalRule({
  id: 'E8',
  weight: 30,
  severity: 'high',
  lexicon: SECRECY,
  threshold: 6,
});
