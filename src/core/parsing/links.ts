import type { ExtractedLink, ImageMeta } from '../../types/parsed-email';
import { decodeEntities } from './entities';

/**
 * Extraction des liens, par balayage du HTML plutôt que par le DOM.
 *
 * `src/core/` n'a accès ni au DOM ni aux API Chrome (CLAUDE.md, principe 6), et le moteur tourne
 * dans le service worker où `DOMParser` n'existe pas. On travaille donc sur la chaîne.
 *
 * Ce que ça coûte, dit franchement : la visibilité est calculée à partir des styles en ligne et de
 * l'imbrication des balises, pas d'un rendu réel. Une feuille de style externe ou une classe CSS
 * définie dans un `<style>` échappe à la détection. `F1` s'appuie sur ce champ et devra vivre avec
 * cette limite — ou l'affiner en phase 4 en analysant aussi les blocs `<style>`.
 */

const HIDING_STYLE =
  /(?:^|[;\s])(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?(?:[;\s]|$)|font-size\s*:\s*0(?:\.0*)?(?:px|em|rem|pt)?(?:[;\s]|$)|max-height\s*:\s*0)/i;

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
const ATTRIBUTE = /([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s">]+))/gi;
const BARE_URL = /\b(?:https?|ftp):\/\/[^\s<>"'`\]),]+/gi;

export function parseAttributes(fragment: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of fragment.matchAll(ATTRIBUTE)) {
    const name = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    if (name !== undefined && !attributes.has(name)) attributes.set(name, decodeEntities(value));
  }
  return attributes;
}

/** `<div style="display:none">…</div>` → l'intervalle couvert par le contenu masqué. */
/**
 * Les éléments qui ne contiennent rien — donc qui ne masquent rien.
 *
 * `<img style="display:none">` n'a pas de balise fermante, et il n'en aura jamais : chercher
 * `</img>` échouait, la zone masquée s'étendait jusqu'à la fin du document, et tout ce qui suivait
 * passait pour caché. Un pixel de suivi masqué — présent dans presque tout courrier commercial —
 * suffisait donc à faire déclarer l'intégralité du message invisible : 7 875 caractères « cachés »
 * et « 28 liens dont 28 masqués » sur une lettre bancaire authentique.
 */
const VOID_ELEMENTS: ReadonlySet<string> = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source',
  'track', 'wbr',
]);

export function findHiddenRanges(html: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const opening = /<([a-z][a-z0-9]*)\b([^>]*)>/gi;

  for (const match of html.matchAll(opening)) {
    const tag = match[1]?.toLowerCase();
    const attributes = match[2] ?? '';
    if (tag === undefined) continue;

    const style = parseAttributes(attributes).get('style') ?? '';
    const isHidden = HIDING_STYLE.test(style) || /(?:^|\s)hidden(?:[\s=]|$)/i.test(attributes);
    if (!isHidden) continue;

    const start = match.index;
    const afterTag = start + match[0].length;

    // Un élément vide, ou fermé sur lui-même, se masque tout entier et n'emporte rien avec lui.
    if (VOID_ELEMENTS.has(tag) || attributes.trimEnd().endsWith('/')) {
      ranges.push([start, afterTag]);
      continue;
    }

    ranges.push([start, findClosingIndex(html, tag, afterTag)]);
  }

  return ranges;
}

/** Avance en comptant les ouvertures et fermetures de la même balise, pour trouver sa fermeture. */
function findClosingIndex(html: string, tag: string, from: number): number {
  const pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  pattern.lastIndex = from;
  let depth = 1;

  for (let match = pattern.exec(html); match !== null; match = pattern.exec(html)) {
    depth += match[1] === '/' ? -1 : 1;
    if (depth === 0) return match.index + match[0].length;
  }
  return html.length;
}

function isInsideRanges(index: number, ranges: Array<[number, number]>): boolean {
  return ranges.some(([start, end]) => index >= start && index < end);
}

function schemeOf(href: string): string {
  return /^([a-z][a-z0-9+.-]*):/i.exec(href.trim())?.[1]?.toLowerCase() ?? '';
}

/**
 * Nom d'hôte de la cible.
 *
 * `null` quand l'URL n'en a pas — `mailto:`, `data:`, `javascript:` — ce qui est en soi un signal
 * pour `C12` et `C15`. On ne devine pas de domaine dans ces cas.
 */
export function hostOf(href: string): string | null {
  const trimmed = href.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return null;
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host.length > 0 ? host : null;
  } catch {
    return null;
  }
}

/**
 * Ce qui est présent dans le HTML sans jamais s'afficher.
 *
 * `<style>` et `<script>` portent du texte que le rendu n'affiche pas, et un gabarit de courrier
 * commercial en met des kilo-octets avant le premier mot lisible. Les retirer avec la balise
 * ouvrante seulement laissait le CSS dans le résultat : `F1` comptait la feuille de style d'une
 * notification Google comme du « texte visible avant le bloc masqué », sa reconnaissance du
 * préheader tombait, et la notification sortait en `Suspect`. Tout ce qui mesure du volume de
 * texte — `F1`, `F4` — héritait du même biais.
 */
const NON_RENDERED = /<(script|style|title|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

/** Retire les balises d'un fragment pour ne garder que le texte affiché. */
export function stripTags(fragment: string): string {
  const rendered = fragment.replace(HTML_COMMENT, '').replace(NON_RENDERED, '');
  return decodeEntities(rendered.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

export function extractLinksFromHtml(html: string): ExtractedLink[] {
  const hidden = findHiddenRanges(html);
  const links: ExtractedLink[] = [];

  for (const match of html.matchAll(ANCHOR)) {
    const href = parseAttributes(match[1] ?? '').get('href');
    if (href === undefined || href.trim().length === 0) continue;

    const ownStyle = parseAttributes(match[1] ?? '').get('style') ?? '';
    links.push({
      anchorText: stripTags(match[2] ?? ''),
      href: href.trim(),
      hrefDomain: hostOf(href),
      scheme: schemeOf(href),
      isVisible: !HIDING_STYLE.test(ownStyle) && !isInsideRanges(match.index, hidden),
      source: 'html',
    });
  }

  return links;
}

/**
 * Liens du corps texte, hors de ceux déjà vus dans le HTML.
 *
 * La partie texte d'un message multipart reprend presque toujours les mêmes URL que la partie
 * HTML : les compter deux fois gonflerait le score des règles de liens et le compteur affiché dans
 * la bannière. On ne retient donc que les URL absentes du HTML — celles d'un message sans partie
 * HTML, ou d'un texte qui en dit plus.
 */
export function extractLinksFromText(
  text: string,
  known: ExtractedLink[],
  imageSources: readonly string[] = [],
): ExtractedLink[] {
  const seen = new Set(known.map((link) => link.href));
  /**
   * L'adresse d'une image n'est pas une destination.
   *
   * La partie texte d'un message HTML est générée automatiquement, et elle rend les images sous la
   * forme `illustration <https://…/illustration.png>`. Le balayage des URL nues y voyait un lien,
   * que rien ne distingue ensuite d'une destination cliquable : `C5` signalait
   * `stripe-images.s3.amazonaws.com` comme un « domaine sans rapport avec l'expéditeur » sur un
   * reçu Stripe authentique. L'utilisateur, lui, n'a aucun lien à cliquer — il a une illustration.
   *
   * Les images ont leur propre traitement, `F6` pour le pixel espion et `F4` pour le message tout
   * en image, et c'est là que leur domaine doit être jugé.
   */
  for (const source of imageSources) seen.add(source.trim());
  const links: ExtractedLink[] = [];

  for (const match of text.matchAll(BARE_URL)) {
    const href = match[0].replace(/[.,;:!?]+$/, '');
    if (seen.has(href)) continue;
    seen.add(href);

    links.push({
      anchorText: '',
      href,
      hrefDomain: hostOf(href),
      scheme: schemeOf(href),
      isVisible: true,
      source: 'text',
    });
  }

  return links;
}

export function extractLinks(
  html: string | null,
  text: string,
  images: readonly ImageMeta[] = [],
): ExtractedLink[] {
  const fromHtml = html === null ? [] : extractLinksFromHtml(html);
  const sources = images.map((image) => image.src);
  return [...fromHtml, ...extractLinksFromText(text, fromHtml, sources)];
}
