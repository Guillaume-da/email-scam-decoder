import { CREDENTIALS } from '../../knowledge/lexicons/fr';
import { makeLexicalRule } from './make-lexical-rule';

/**
 * `E2` — demande d'identifiants.
 *
 * Aucun organisme sérieux ne demande un mot de passe par courrier, et la plupart le rappellent
 * eux-mêmes dans leurs communications. La demande est donc, à elle seule, l'anomalie.
 *
 * Seuil à 5 : une demande explicite (« confirmez votre mot de passe », 4 points) ne suffit pas à
 * elle seule, et la simple mention du mot « mot de passe » encore moins — elle vaut 2 et apparaît
 * dans des messages légitimes, notamment ceux qui vous mettent en garde. Il faut la demande **et**
 * un second procédé : une vérification d'identité, une menace sur l'accès, un délai.
 *
 * Les motifs du lexique s'emboîtent volontairement (« confirmez votre mot de passe » contient
 * « votre mot de passe », qui contient « mot de passe ») ; `matchLexicon` ne compte le passage
 * qu'une fois, sans quoi une seule phrase franchirait le seuil à elle seule.
 */
export const e2Credentials = makeLexicalRule({
  id: 'E2',
  weight: 30,
  severity: 'high',
  lexicon: CREDENTIALS,
  threshold: 5,
});
