/**
 * Caractères invisibles et contrôles bidirectionnels — les exclusions du §H.5.
 *
 * Sans ces exclusions, le sous-système est inutilisable. Un emoji famille est assemblé avec des
 * `U+200D`, le persan exige un `U+200C` grammaticalement obligatoire, et les gabarits de newsletter
 * emploient couramment le trait d'union conditionnel. Une détection naïve signale les trois.
 *
 * La logique retenue : on ne juge pas un caractère isolément, mais **en contexte**. Le même
 * `U+200D` est légitime entre deux emoji et suspect au milieu d'un mot latin.
 */

/** `Cf` — format, invisible à l'écran. */
export const ZERO_WIDTH = new Set([
  '​', // ZERO WIDTH SPACE
  '‌', // ZERO WIDTH NON-JOINER
  '‍', // ZERO WIDTH JOINER
  '⁠', // WORD JOINER
  '﻿', // ZERO WIDTH NO-BREAK SPACE / BOM
  '­', // SOFT HYPHEN
  '᠎', // MONGOLIAN VOWEL SEPARATOR
]);

/**
 * Contrôles bidirectionnels d'**override** — `H4`.
 *
 * À distinguer des isolats `U+2066`–`U+2069`, qui sont le mécanisme moderne et correct pour mêler
 * des écritures de sens opposé. Les overrides, eux, forcent l'ordre d'affichage et servent à faire
 * lire `exe.pdf` là où le nom réel est `pdf.exe` — l'attaque dite *Trojan Source*.
 */
export const BIDI_OVERRIDES = new Set([
  '‪', // LEFT-TO-RIGHT EMBEDDING
  '‫', // RIGHT-TO-LEFT EMBEDDING
  '‬', // POP DIRECTIONAL FORMATTING
  '‭', // LEFT-TO-RIGHT OVERRIDE
  '‮', // RIGHT-TO-LEFT OVERRIDE
]);

/** Isolats — mécanisme légitime, jamais signalé (§H.5). */
export const BIDI_ISOLATES = new Set(['⁦', '⁧', '⁨', '⁩']);

/** `U+E0000`–`U+E007F` : de l'ASCII rendu invisible, transporté dans le texte (§H.2, `H5`). */
export function isTagCharacter(character: string): boolean {
  const code = character.codePointAt(0);
  return code !== undefined && code >= 0xe0000 && code <= 0xe007f;
}

/** Ce que transporte réellement une suite de caractères de tag, une fois ramenée en ASCII. */
export function decodeTagCharacters(text: string): string {
  let decoded = '';
  for (const character of text) {
    const code = character.codePointAt(0);
    if (code !== undefined && code >= 0xe0000 && code <= 0xe007f) {
      decoded += String.fromCodePoint(code - 0xe0000);
    }
  }
  return decoded;
}

const EMOJI_ADJACENT = /\p{Extended_Pictographic}|️/u;

/**
 * Un `U+200D` entre deux emoji assemble une séquence standard — famille, drapeau, métier.
 * Le signaler reviendrait à signaler tout message contenant un emoji composé.
 */
export function isEmojiJoiner(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 2), index);
  const after = text.slice(index + 1, index + 3);
  return EMOJI_ADJACENT.test(before) && EMOJI_ADJACENT.test(after);
}

/** Écritures où `U+200C` est grammaticalement obligatoire, pas décoratif (§H.5). */
const ZWNJ_SCRIPTS = /[؀-ۿݐ-ݿऀ-ॿঀ-৿]/;

export function isGrammaticalZwnj(text: string, index: number): boolean {
  const around = text.slice(Math.max(0, index - 2), index + 3);
  return ZWNJ_SCRIPTS.test(around);
}

/**
 * Un caractère invisible ne coupe un mot que s'il en a un de chaque côté.
 *
 * C'est la prémisse même de `H3` : `p[U+200B]asse` n'est plus `passe` pour un filtre lexical. Or un
 * caractère placé entre deux espaces ne sépare rien qui ne le fût déjà — il ne peut contourner
 * aucun filtre, et le signaler revient à décrire une décoration comme une évasion.
 *
 * Le cas réel : le **bourrage de préheader**. Presque tout courrier de notification fait suivre sa
 * phrase d'aperçu d'une longue alternance `U+200C`-espace, qui empêche la messagerie d'aspirer le
 * début du corps dans la liste. Une notification Google en portait 169, tous entre des espaces, et
 * `H3` les comptait comme une évasion de filtre.
 *
 * Cette exclusion est du même ordre que les trois précédentes — elle juge le contexte, pas le
 * caractère. Ce qu'elle laisse passer : un bourrage qui ne coupe aucun mot, c'est-à-dire un
 * bourrage qui ne contourne rien.
 */
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

export function splitsWord(text: string, index: number, length: number): boolean {
  const before = [...text.slice(Math.max(0, index - 2), index)].at(-1) ?? '';
  const after = [...text.slice(index + length, index + length + 2)].at(0) ?? '';
  return WORD_CHARACTER.test(before) && WORD_CHARACTER.test(after);
}

/** Le trait d'union conditionnel est une césure typographique courante dans les gabarits HTML. */
export function isSoftHyphen(character: string): boolean {
  return character === '­';
}

export type InvisibleHit = {
  character: string;
  codePoint: string;
  index: number;
  name: string;
};

const NAMES: Record<string, string> = {
  '​': 'espace de largeur nulle',
  '‌': 'antiliant sans chasse',
  '‍': 'liant sans chasse',
  '⁠': 'liant de mots',
  '﻿': 'marque d’ordre des octets',
  '­': 'trait d’union conditionnel',
  '᠎': 'séparateur de voyelle mongol',
  '‪': 'incorporation gauche-à-droite',
  '‫': 'incorporation droite-à-gauche',
  '‬': 'fin de formatage directionnel',
  '‭': 'forçage gauche-à-droite',
  '‮': 'forçage droite-à-gauche',
};

export function nameOf(character: string): string {
  return NAMES[character] ?? 'caractère de format';
}

/**
 * Caractères invisibles réellement suspects dans un texte : `Cf` hors exceptions du §H.5.
 *
 * Le trait d'union conditionnel est écarté par défaut — trop fréquent en gabarit légitime pour
 * qu'un signal isolé ait du sens.
 */
export function findInvisibleCharacters(text: string): InvisibleHit[] {
  const hits: InvisibleHit[] = [];
  let index = 0;

  for (const character of text) {
    if (ZERO_WIDTH.has(character) && !isSoftHyphen(character)) {
      const legitimate =
        (character === '‍' && isEmojiJoiner(text, index)) ||
        (character === '‌' && isGrammaticalZwnj(text, index)) ||
        !splitsWord(text, index, character.length);

      if (!legitimate) {
        hits.push({
          character,
          codePoint: codePoint(character),
          index,
          name: nameOf(character),
        });
      }
    }
    index += character.length;
  }

  return hits;
}

export function findBidiOverrides(text: string): InvisibleHit[] {
  const hits: InvisibleHit[] = [];
  let index = 0;

  for (const character of text) {
    if (BIDI_OVERRIDES.has(character) && !BIDI_ISOLATES.has(character)) {
      hits.push({ character, codePoint: codePoint(character), index, name: nameOf(character) });
    }
    index += character.length;
  }

  return hits;
}

function codePoint(character: string): string {
  const code = character.codePointAt(0);
  return code === undefined ? '?' : `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Rend visible ce qui ne l'est pas — le basculement « démasquer » du §H.8.
 *
 * C'est ce qui produit le déclic : l'utilisateur voit de ses propres yeux que ce qu'il lit n'est
 * pas ce qui est écrit.
 */
export function unmask(text: string): string {
  let out = '';
  for (const character of text) {
    if (ZERO_WIDTH.has(character) || BIDI_OVERRIDES.has(character) || isTagCharacter(character)) {
      out += `[${codePoint(character)}]`;
    } else {
      out += character;
    }
  }
  return out;
}
