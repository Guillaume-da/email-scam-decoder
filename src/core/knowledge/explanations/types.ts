/**
 * Le contrat pédagogique du §8, indépendant de la langue.
 *
 * Quatre blocs par règle :
 *   1. ce qui a été détecté — porté par les `evidence` du `Finding`, pas par ce fichier ;
 *   2. la combine — la technique, deux ou trois phrases, sans jargon ;
 *   3. ce que cherche l'attaquant ;
 *   4. à faire — une action concrète et sûre.
 *
 * Les textes vivent ici et jamais dans les composants (§8). C'est ce qui rend l'internationalisation
 * possible sans toucher à l'interface, et le glossaire consultable hors contexte.
 */
export type Explanation = {
  /** Titre affiché, du point de vue de la personne qui reçoit le message. */
  title: string;
  /** La combine. Deux ou trois phrases, sans jargon. */
  technique: string;
  /** Ce que l'attaquant cherche à obtenir. */
  goal: string;
  /** Une action concrète et sûre. */
  advice: string;
};
