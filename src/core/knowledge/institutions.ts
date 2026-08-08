import { publicSuffixOf } from './registrable-domain';

/**
 * Suffixes publics à enregistrement restreint.
 *
 * Le catalogue de marques ne peut pas lister tous les services de l'État : il y en a des
 * centaines, et il en naît chaque année. Or `gouv.fr` est un suffixe public, donc le domaine
 * enregistrable de `dgfip.finances.gouv.fr` est `finances.gouv.fr`, et celui d'`economie.gouv.fr`
 * est lui-même : deux administrations françaises sont, pour `C5`, étrangères l'une à l'autre.
 * Un courrier de la Direction générale des Finances publiques renvoyant vers `economie.gouv.fr`
 * sortait ainsi en `Danger`.
 *
 * Ce qui rend le raccourci sûr, c'est la restriction à l'enregistrement : un domaine sous
 * `gouv.fr` n'est délivré qu'à une administration française, sur dossier. Un attaquant n'en
 * obtient pas. Partager ce suffixe est donc une preuve d'appartenance à la même institution, ce
 * qu'un suffixe ouvert comme `.fr` ou `.com` ne serait jamais.
 *
 * La liste reste courte et ne contient que des suffixes dont la restriction est vérifiable. Les
 * imitations — `gouv-fr.com`, `impots-gouv.fr` — ne partagent précisément pas le suffixe, et
 * restent traitées par `C1`, `C3` et `H2`.
 */
export const INSTITUTIONAL_SUFFIXES: ReadonlySet<string> = new Set([
  'gouv.fr',
  'gov.uk',
  'gov',
  'mil',
]);

/** Deux hôtes relèvent-ils de la même institution, par leur suffixe restreint ? */
export function sameInstitution(a: string, b: string): boolean {
  if (a.length === 0 || b.length === 0) return false;

  const suffix = publicSuffixOf(a);
  return INSTITUTIONAL_SUFFIXES.has(suffix) && publicSuffixOf(b) === suffix;
}
