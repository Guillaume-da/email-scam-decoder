/**
 * Décodage des entités HTML.
 *
 * Partagé par l'extraction des liens et le déballage de `view=om`. Écrit à la main plutôt que
 * délégué à `DOMParser` : `src/core/` doit rester utilisable hors navigateur (CLAUDE.md, principe 6),
 * et le moteur tourne dans le service worker, où le DOM n'existe pas.
 *
 * Attention à l'ordre : `&amp;lt;` doit rendre `&lt;`, pas `<`. `&amp;` est donc traité en dernier.
 */

const NAMED: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&(?:lt|gt|quot|apos|nbsp);/g, (match) => NAMED[match] ?? match)
    .replace(/&#(\d+);/g, (_, code: string) => safeFromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => safeFromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&');
}

function safeFromCodePoint(code: number): string {
  return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
}
