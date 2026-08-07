import { THREAT } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E9` — menace ou chantage.
 *
 * Sextorsion, fausses poursuites judiciaires, prétendu piratage de la webcam. Les messages sont
 * envoyés en masse et ne reposent sur aucun contenu réel : c'est la honte et l'urgence qui font le
 * travail, pas la preuve — il n'y en a jamais.
 *
 * Seuil à 6 : « webcam » ou « bitcoin » isolés apparaissent dans du courrier technique ordinaire, et
 * « poursuites judiciaires » dans du courrier d'avocat. La combine se reconnaît à l'assemblage —
 * un prétendu enregistrement, une menace de diffusion, une demande de rançon.
 */
export const e9Threat = makeLexicalRule({
  id: 'E9',
  weight: 30,
  severity: 'high',
  lexicon: THREAT,
  threshold: 6,
});
