import { THREAT } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E9` — menace ou chantage.
 *
 * Sextorsion, fausses poursuites judiciaires, prétendu piratage de la webcam. Les messages sont
 * envoyés en masse et ne reposent sur aucun contenu réel : c'est la honte et l'urgence qui font le
 * travail, pas la preuve — il n'y en a jamais.
 */
export const e9Threat = makeLexicalRule({
  id: 'E9',
  weight: 30,
  severity: 'high',
  lexicon: THREAT,
  threshold: 4,
});
