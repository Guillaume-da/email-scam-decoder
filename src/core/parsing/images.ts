import type { ImageMeta } from '../../types/parsed-email';
import { hostOf, parseAttributes } from './links';

/**
 * Extraction des images.
 *
 * Deux règles en dépendent. `F6` cherche le pixel espion — une image de 1×1 servie depuis un
 * domaine tiers. `F4` compare le volume de texte au nombre d'images pour repérer les messages
 * entièrement composés d'une image cliquable, qui n'offrent rien à analyser lexicalement.
 *
 * `isInline` distingue les images embarquées dans le message (`cid:`, `data:`) de celles chargées
 * depuis le réseau. La distinction porte le périmètre réduit de `C14` : seules les images inline
 * sont décodables hors ligne, donc seules celles-là pourront jamais livrer un QR code sans violer
 * la promesse « 100 % local ». Voir ADR 003.
 */

const IMG = /<img\b([^>]*)>/gi;

function toDimension(value: string | undefined): number | null {
  if (value === undefined) return null;
  const numeric = Number.parseInt(value.replace(/px$/i, '').trim(), 10);
  return Number.isFinite(numeric) ? numeric : null;
}

export function extractImages(html: string | null): ImageMeta[] {
  if (html === null) return [];
  const images: ImageMeta[] = [];

  for (const match of html.matchAll(IMG)) {
    const attributes = parseAttributes(match[1] ?? '');
    const src = attributes.get('src')?.trim();
    if (src === undefined || src.length === 0) continue;

    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(src)?.[1]?.toLowerCase();
    images.push({
      src,
      domain: hostOf(src),
      width: toDimension(attributes.get('width')),
      height: toDimension(attributes.get('height')),
      isInline: scheme === 'cid' || scheme === 'data',
    });
  }

  return images;
}
