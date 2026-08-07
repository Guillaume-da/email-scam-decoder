import { CONFUSABLES } from '../generated/confusables';
import { BIDI_OVERRIDES, ZERO_WIDTH, isTagCharacter } from '../invisible';
import type { LexiconEntry } from './fr';

/**
 * Normalisation puis recherche lexicale.
 *
 * **L'ordre est imposé par le §H.3 et vérifié par le corpus** : les règles de la catégorie H
 * analysent le texte *brut*, les règles de la catégorie E le texte *normalisé*. Une normalisation
 * appliquée trop tôt effacerait la preuve que `H3` doit montrer ; appliquée trop tard, elle
 * laisserait `mot de p[U+200B]asse` échapper à `E2`, qui est exactement le but de l'insertion.
 *
 * La normalisation fait donc trois choses, dans cet ordre :
 *   1. retirer les caractères invisibles et les contrôles d'affichage ;
 *   2. ramener les homoglyphes à leur prototype — `Раypal` redevient analysable ;
 *   3. minuscules et suppression des accents, pour que les lexiques restent lisibles.
 */
export function normalizeForLexicalAnalysis(text: string): string {
  let cleaned = '';
  for (const character of text) {
    if (ZERO_WIDTH.has(character) || BIDI_OVERRIDES.has(character) || isTagCharacter(character)) {
      continue;
    }
    cleaned += CONFUSABLES.get(character) ?? character;
  }

  return cleaned
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export type LexiconHit = {
  label: string;
  weight: number;
  /** Le passage exact du message, pour l'afficher comme preuve. */
  excerpt: string;
};

export type LexiconMatch = {
  score: number;
  hits: LexiconHit[];
};

/**
 * Cherche un lexique dans un texte déjà normalisé.
 *
 * Rend le total **et** les passages trouvés : le §8 impose de montrer les valeurs réelles, et
 * « urgence détectée » sans citer la phrase n'apprend rien à personne.
 *
 * **Un passage ne compte qu'une fois.** Les lexiques contiennent volontairement des motifs
 * emboîtés — `confirmez votre mot de passe`, `votre mot de passe`, `mot de passe` — pour graduer la
 * gravité d'une même formulation. Les additionner reviendrait à compter trois fois une seule
 * phrase et à franchir le seuil avec un mot-clé unique, ce que le §6 interdit. Quand deux motifs se
 * recouvrent dans le texte, seul le plus lourd est retenu.
 */
export function matchLexicon(normalized: string, lexicon: readonly LexiconEntry[]): LexiconMatch {
  const found: Array<{ entry: LexiconEntry; start: number; end: number }> = [];

  for (const entry of lexicon) {
    const match = entry.pattern.exec(normalized);
    if (match === null) continue;
    found.push({ entry, start: match.index, end: match.index + match[0].length });
  }

  // Le plus lourd d'abord : c'est lui qui garde sa place quand deux motifs décrivent le même passage.
  const byWeight = [...found].sort((a, b) => b.entry.weight - a.entry.weight || a.start - b.start);

  const kept: typeof found = [];
  for (const candidate of byWeight) {
    const overlaps = kept.some((other) => candidate.start < other.end && other.start < candidate.end);
    if (overlaps) continue;
    kept.push(candidate);
  }

  kept.sort((a, b) => a.start - b.start);

  return {
    score: kept.reduce((total, item) => total + item.entry.weight, 0),
    hits: kept.map((item) => ({
      label: item.entry.label,
      weight: item.entry.weight,
      excerpt: excerpt(normalized, item.start),
    })),
  };
}

/** Un extrait lisible autour de la correspondance, borné pour ne pas remplir le panneau. */
function excerpt(text: string, index: number, radius = 45): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

/** Le texte sur lequel les règles E travaillent : sujet et corps réunis, normalisés une fois. */
export function lexicalTextOf(subject: string, bodyText: string): string {
  return normalizeForLexicalAnalysis(`${subject}\n${bodyText}`);
}

/**
 * Le même texte, normalisé **une fois par message** et non une fois par règle.
 *
 * Les neuf règles de la catégorie E analysent exactement le même texte. Chacune le normalisait pour
 * son compte : sur un corps de 100 ko, cela faisait neuf parcours caractère par caractère, neuf
 * décompositions NFD, pour un résultat identique — mesuré à 180 ms des 2 s que coûtait l'analyse.
 *
 * Le cache est une `WeakMap` sur le message : il disparaît avec lui, ne retient rien entre deux
 * analyses, et laisse les règles pures — elles reçoivent toujours le même texte pour le même
 * message.
 */
const lexicalTextCache = new WeakMap<object, string>();

export function lexicalTextOfEmail(email: { subject: string; bodyText: string }): string {
  const cached = lexicalTextCache.get(email);
  if (cached !== undefined) return cached;

  const text = lexicalTextOf(email.subject, email.bodyText);
  lexicalTextCache.set(email, text);
  return text;
}
