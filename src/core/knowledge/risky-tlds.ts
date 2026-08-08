/**
 * Extensions de domaine dont l'usage frauduleux est disproportionné.
 *
 * Une liste, pas un calcul. L'ADR 003 avait renvoyé `C10` au statut `planned` faute de source
 * fiable sur **l'âge** des domaines — un domaine enregistré la veille est le signal le plus net qui
 * soit, et il demande une requête WHOIS que le principe 1 interdit. L'extension du domaine, elle,
 * se lit dans le message.
 *
 * Ce que cette liste dit et ne dit pas
 * ------------------------------------
 * Elle ne dit pas qu'un domaine est frauduleux. Elle dit que **la fraude y est surreprésentée**, ce
 * qui n'est un argument qu'accompagné d'autre chose — d'où un poids faible et un signal qui ne
 * décide jamais seul. Des gens honnêtes enregistrent des domaines à bas prix, et une association
 * qui a payé son nom deux euros n'a pas à être traitée comme un escroc.
 *
 * Le choix a donc été fait à l'envers du réflexe : non pas « quelles extensions sont abusées »,
 * mais « quelles extensions n'apparaissent jamais dans le courrier légitime de quelqu'un ». Ce qui
 * exclut délibérément des extensions pourtant très abusées — `.xyz`, `.online`, `.site`, `.shop`,
 * `.store`, `.info`, `.biz`, `.live`, `.link` — parce qu'elles portent aussi de vraies entreprises.
 * Le principe 5 du CLAUDE.md tranche : un faux positif coûte plus cher qu'un faux négatif.
 *
 * Trois familles, trois raisons distinctes
 * ----------------------------------------
 * 1. **Homographes d'extensions de fichiers.** `.zip` et `.mov` ont été ouverts en 2023 alors que
 *    ces suffixes désignaient déjà des fichiers depuis quarante ans. `facture.zip` peut être un
 *    fichier ou un site, et le lecteur n'a aucun moyen de trancher — la confusion est le produit,
 *    pas un effet de bord.
 * 2. **Anciennes extensions gratuites.** Freenom distribuait `.tk`, `.ml`, `.ga`, `.cf` et `.gq`
 *    sans frais ; les enregistrements ont cessé en 2023, les domaines existants circulent encore.
 *    Gratuit veut dire jetable : rien à perdre à se faire signaler.
 * 3. **Extensions à très bas prix, en tête des relevés d'abus.** Un domaine à moins d'un euro rend
 *    l'infrastructure consommable — on en enregistre mille, on en brûle mille.
 *
 * Cette liste est écrite à la main et datée. Elle ne se met pas à jour toute seule, et c'est
 * assumé : une liste tirée d'un service distant supposerait une requête au runtime.
 *
 * Relevé de 2026-08. À revoir si le signal se met à parler sur du courrier légitime réel.
 */

const RISKY_TLDS: ReadonlySet<string> = new Set([
  // Homographes d'extensions de fichiers.
  'zip',
  'mov',

  // Anciennement gratuites (Freenom).
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',

  // Très bas prix, systématiquement en tête des relevés d'abus.
  'top',
  'icu',
  'cfd',
  'sbs',
  'cyou',
  'bond',
  'rest',
  'quest',
  'buzz',
  'monster',
  'beauty',
  'hair',
  'skin',
  'makeup',
  'mom',
  'click',
]);

/**
 * L'extension d'un hôte relève-t-elle de la liste ?
 *
 * Comparaison sur le **dernier label**, pas sur le suffixe public : `exemple.co.uk` a pour suffixe
 * `co.uk` et pour extension `uk`, et c'est bien l'extension qui se vend à bas prix. Un hôte sans
 * point — une machine du réseau local — n'a pas d'extension et ne relève de rien.
 */
export function hasRiskyTld(host: string): boolean {
  const normalized = host.toLowerCase().replace(/\.$/, '');
  const dot = normalized.lastIndexOf('.');
  if (dot < 0) return false;

  return RISKY_TLDS.has(normalized.slice(dot + 1));
}

/** L'extension d'un hôte, sans le point. Sert à la preuve affichée. */
export function tldOf(host: string): string {
  const normalized = host.toLowerCase().replace(/\.$/, '');
  return normalized.slice(normalized.lastIndexOf('.') + 1);
}
