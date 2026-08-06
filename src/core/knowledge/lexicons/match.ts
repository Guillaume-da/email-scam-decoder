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
 */
export function matchLexicon(normalized: string, lexicon: readonly LexiconEntry[]): LexiconMatch {
  const hits: LexiconHit[] = [];
  let score = 0;

  for (const entry of lexicon) {
    const found = entry.pattern.exec(normalized);
    if (found === null) continue;

    score += entry.weight;
    hits.push({ label: entry.label, weight: entry.weight, excerpt: excerpt(normalized, found.index) });
  }

  return { score, hits };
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
