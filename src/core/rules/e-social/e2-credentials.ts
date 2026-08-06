import { CREDENTIALS } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E2` — demande d'identifiants.
 *
 * Aucun organisme sérieux ne demande un mot de passe par courrier, et la plupart le rappellent
 * eux-mêmes dans leurs communications. La demande est donc, à elle seule, l'anomalie.
 *
 * Seuil à 4 : atteint par une demande explicite (« confirmez votre mot de passe », 4 points), pas
 * par la simple mention du mot « mot de passe », qui vaut 2 et apparaît dans des messages
 * légitimes — notamment ceux qui vous mettent en garde.
 */
export const e2Credentials = makeLexicalRule({
  id: 'E2',
  weight: 30,
  severity: 'high',
  lexicon: CREDENTIALS,
  threshold: 4,
});
