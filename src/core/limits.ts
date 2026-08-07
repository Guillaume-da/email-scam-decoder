import type { ExtractedLink, ParsedEmail } from '../types/parsed-email';

/**
 * Bornes d'analyse — le budget de 150 ms du §9, tenu honnêtement.
 *
 * Le coût des catégories C, E et H est proportionnel au volume : nombre de liens pour les unes,
 * nombre de caractères pour les autres. Sur un message ordinaire, l'analyse tient en quelques
 * millisecondes. Sur un corps d'un mégaoctet ou une lettre à dix mille liens, elle dépassait la
 * seconde — mesuré, pas supposé.
 *
 * Deux façons de tenir un budget : optimiser, ou borner. Les deux ont été faites, dans cet ordre.
 * Les optimisations ont divisé le coût par vingt sans rien changer aux verdicts (index par
 * squelette, mémoïsation, normalisation lexicale mutualisée). Les bornes couvrent ce qui reste.
 *
 * **Une borne atteinte est toujours dite.** `RiskAssessment.limits` la remonte jusqu'aux détails
 * techniques : une analyse partielle qui se présenterait comme complète serait exactement
 * l'affirmation que le §2.2 interdit. C'est la différence entre « je n'ai rien trouvé » et « je
 * n'ai pas tout lu ».
 *
 * Les valeurs sont choisies larges : 64 ko de texte représentent une dizaine de milliers de mots,
 * et aucune fraude connue ne place son hameçon après trois cents liens.
 */

export const MAX_ANALYZED_CHARS = 64 * 1024;
export const MAX_ANALYZED_LINKS = 300;

export type AnalysisLimits = {
  /** Le corps a été tronqué : le texte analysé s'arrête avant la fin du message. */
  textTruncated: boolean;
  /** Des liens n'ont pas été analysés. */
  linksTruncated: boolean;
  /** Combien de liens ont réellement été examinés. */
  analyzedLinks: number;
};

export const NO_LIMITS: AnalysisLimits = {
  textTruncated: false,
  linksTruncated: false,
  analyzedLinks: 0,
};

export function limitsFor(email: ParsedEmail): AnalysisLimits {
  return {
    textTruncated:
      email.bodyText.length > MAX_ANALYZED_CHARS ||
      (email.bodyHtml?.length ?? 0) > MAX_ANALYZED_CHARS,
    linksTruncated: email.links.length > MAX_ANALYZED_LINKS,
    analyzedLinks: Math.min(email.links.length, MAX_ANALYZED_LINKS),
  };
}

/**
 * Le message tel que les règles le voient.
 *
 * Rendu inchangé — même référence — quand rien ne dépasse : le cas courant ne paie aucune copie, et
 * les caches indexés sur l'objet message restent valides.
 *
 * Le message d'origine n'est jamais modifié. Les compteurs affichés dans les détails techniques
 * portent sur le message complet, ce qui permet de comparer ce qui a été reçu et ce qui a été lu.
 */
export function withinLimits(email: ParsedEmail): ParsedEmail {
  const limits = limitsFor(email);
  if (!limits.textTruncated && !limits.linksTruncated) return email;

  return {
    ...email,
    bodyText: truncate(email.bodyText),
    bodyHtml: email.bodyHtml === null ? null : truncate(email.bodyHtml),
    links: limits.linksTruncated ? email.links.slice(0, MAX_ANALYZED_LINKS) : email.links,
  };
}

function truncate(text: string): string {
  return text.length > MAX_ANALYZED_CHARS ? text.slice(0, MAX_ANALYZED_CHARS) : text;
}

/** Utilitaire de test : le nombre de liens réellement soumis aux règles. */
export function analyzedLinksOf(links: readonly ExtractedLink[]): number {
  return Math.min(links.length, MAX_ANALYZED_LINKS);
}
