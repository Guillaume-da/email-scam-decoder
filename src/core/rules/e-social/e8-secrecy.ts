import { SECRECY } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E8` — demande de confidentialité ou d'indisponibilité.
 *
 * « N'en parlez à personne », « je suis en réunion, répondez par mail ». Les deux formules ont le
 * même but : empêcher la vérification par un autre canal, qui ferait immédiatement tomber la
 * fraude. C'est le marqueur le plus fiable de la fraude au président.
 */
export const e8Secrecy = makeLexicalRule({
  id: 'E8',
  weight: 30,
  severity: 'high',
  lexicon: SECRECY,
  threshold: 3,
});
