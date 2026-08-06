/**
 * Déballage de la réponse `view=om`.
 *
 * Gmail ne renvoie pas le RFC 822 nu : selon les cas c'est le brut directement, ou une page HTML
 * qui l'enveloppe dans un `<pre>`. Fonction pure et testable — pas de `DOMParser`, pour que le
 * moteur reste utilisable hors navigateur (CLAUDE.md, principe 6).
 */

const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&amp;': '&',
};

function decodeEntities(text: string): string {
  return text
    .replace(/&(?:lt|gt|quot|apos|nbsp|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&'); // en dernier, sinon on double-décode
}

/**
 * Une réponse est déjà brute si elle commence par un champ d'en-tête.
 *
 * La RFC 5322 autorise n'importe quel caractère imprimable hors deux-points dans un nom de champ,
 * `<` compris — un motif littéral prendrait donc `<pre>From: …` pour un en-tête. On s'en tient
 * aux noms réellement émis : lettre initiale, puis lettres, chiffres et tirets.
 */
function looksLikeRfc822(text: string): boolean {
  const firstLine = text.slice(0, 998).split(/\r?\n/, 1)[0] ?? '';
  return /^[A-Za-z][A-Za-z0-9-]*:\s/.test(firstLine);
}

export function unwrapViewOm(response: string): string | null {
  const trimmed = response.replace(/^﻿/, '').trimStart();
  if (looksLikeRfc822(trimmed)) return trimmed;

  const pre = /<pre\b[^>]*>([\s\S]*?)<\/pre>/i.exec(response);
  if (pre?.[1]) {
    const decoded = decodeEntities(pre[1]).trimStart();
    if (looksLikeRfc822(decoded)) return decoded;
  }

  return null;
}
