/**
 * Déballage de la réponse `view=om`.
 *
 * Gmail ne renvoie pas le RFC 822 nu : selon les cas c'est le brut directement, ou une page HTML
 * qui l'enveloppe dans un `<pre>`. Fonction pure et testable — pas de `DOMParser`, pour que le
 * moteur reste utilisable hors navigateur (CLAUDE.md, principe 6).
 *
 * Vit chez l'adaptateur et non dans `core/` : le format de cette réponse est propre à Gmail. Seule
 * la reconnaissance d'un message RFC 822, elle, est commune à tous les webmails — voir
 * `src/core/message-source/rfc822.ts`.
 */

import { looksLikeRfc822 } from '../../core/message-source/rfc822';
import { decodeEntities } from '../../core/parsing/entities';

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
