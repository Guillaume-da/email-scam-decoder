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
 *
 * **Tout balayage d'ici doit être linéaire, et c'est une exigence de sécurité.**
 *
 * Ce module s'exécute au parsing, donc **avant** `withinLimits` : `MAX_ANALYZED_CHARS` ne le protège
 * pas, et il voit le corps entier. Un expéditeur choisit ce corps. Trois balayages y croissaient au
 * carré, tous sur la même faute — un motif non gourmand, ou une recherche de fermeture, relancé
 * depuis chaque position quand la fermeture manque :
 *
 *   - la fermeture d'un élément masqué, cherchée élément par élément ;
 *   - le motif des ancres, rebalayant tout le document depuis chaque `<a>` sans `</a>` ;
 *   - `stripTags`, faisant de même pour un commentaire ou un `<script>` jamais fermés.
 *
 * Mesuré sur 1 Mo de corps : 53 s, 7 s et 265 s. Le moteur tourne dans le service worker, qui est
 * mono-thread ; le brut est mis en cache, donc chaque réouverture du message rejouait le blocage.
 * `tests/parsing-hostile.test.ts` tient la forme de la courbe.
 *
 * D'où la forme retenue partout ici : **un seul balayage, un curseur qui n'avance jamais en
 * arrière**. Une fermeture absente arrête la recherche au lieu de la faire recommencer.
 */

const HIDING_STYLE =
  /(?:^|[;\s])(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?(?:[;\s]|$)|font-size\s*:\s*0(?:\.0*)?(?:px|em|rem|pt)?(?:[;\s]|$)|max-height\s*:\s*0)/i;

const ANCHOR_OPENING = /<a\b([^>]*)>/gi;
const ANCHOR_CLOSING = /<\/a\s*>/gi;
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

/** Une balise repérée par le balayage unique : ouvrante ou fermante, avec ses bornes. */
type Tag = {
  name: string;
  isClosing: boolean;
  attributes: string;
  start: number;
  end: number;
};

const TAG = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi;

function scanTags(html: string): Tag[] {
  const tags: Tag[] = [];
  TAG.lastIndex = 0;
  for (let match = TAG.exec(html); match !== null; match = TAG.exec(html)) {
    tags.push({
      name: (match[2] as string).toLowerCase(),
      isClosing: match[1] === '/',
      attributes: match[3] ?? '',
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tags;
}

/**
 * Apparie chaque ouverture à sa fermeture, pour tout le document en une passe.
 *
 * Une pile par nom de balise reproduit exactement le comptage de profondeur qui se faisait
 * auparavant élément par élément : une fermeture solde la dernière ouverture de même nom encore
 * ouverte, une fermeture orpheline ne solde rien, et ce qui reste sur la pile n'a pas de fermeture.
 * Ce qui change n'est pas le résultat, c'est le coût — une passe au lieu d'une par élément masqué.
 *
 * Rend `index dans tags` → `position de fin de la fermeture`. Une ouverture absente de la table
 * n'a pas de fermeture dans le document.
 */
function matchClosings(tags: readonly Tag[]): Map<number, number> {
  const stacks = new Map<string, number[]>();
  const closings = new Map<number, number>();

  tags.forEach((tag, index) => {
    let stack = stacks.get(tag.name);
    if (stack === undefined) {
      stack = [];
      stacks.set(tag.name, stack);
    }

    if (!tag.isClosing) {
      stack.push(index);
      return;
    }
    const opened = stack.pop();
    if (opened !== undefined) closings.set(opened, tag.end);
  });

  return closings;
}

export function findHiddenRanges(html: string): Array<[number, number]> {
  const tags = scanTags(html);
  const closings = matchClosings(tags);
  const ranges: Array<[number, number]> = [];

  tags.forEach((tag, index) => {
    if (tag.isClosing) return;

    const style = parseAttributes(tag.attributes).get('style') ?? '';
    const isHidden = HIDING_STYLE.test(style) || /(?:^|\s)hidden(?:[\s=]|$)/i.test(tag.attributes);
    if (!isHidden) return;

    // Un élément vide, ou fermé sur lui-même, se masque tout entier et n'emporte rien avec lui.
    if (VOID_ELEMENTS.has(tag.name) || tag.attributes.trimEnd().endsWith('/')) {
      ranges.push([tag.start, tag.end]);
      return;
    }

    // Sans fermeture, le masquage court jusqu'à la fin du document — comme auparavant.
    ranges.push([tag.start, closings.get(index) ?? html.length]);
  });

  return ranges;
}

/**
 * Fusionne les intervalles en une liste disjointe et triée.
 *
 * L'appartenance d'un lien à une zone masquée se testait par un parcours de toutes les plages, soit
 * un coût produit du nombre de plages par le nombre de liens. La réunion des plages répond à la
 * même question — « cet index est-il masqué ? » — et se dichotomise.
 */
function mergeRanges(ranges: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];

  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }

  return merged;
}

function isInsideRanges(index: number, merged: ReadonlyArray<readonly [number, number]>): boolean {
  let low = 0;
  let high = merged.length - 1;

  while (low <= high) {
    const middle = (low + high) >> 1;
    const [start, end] = merged[middle] as [number, number];
    if (index < start) high = middle - 1;
    else if (index >= end) low = middle + 1;
    else return true;
  }

  return false;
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

/** Les balises dont le contenu est présent dans le HTML sans jamais s'afficher. */
const NON_RENDERED_OPENING = /<(script|style|title|head)\b[^>]*>/gi;

/**
 * Retire les commentaires HTML.
 *
 * Un commentaire jamais fermé n'en est pas un : `<!--[\s\S]*?-->` n'y voyait aucune correspondance
 * non plus, il la cherchait seulement depuis chaque `<!--` du document. Ici la première ouverture
 * sans fermeture arrête le balayage — aucune ouverture ultérieure ne peut en trouver une, puisqu'il
 * n'y a plus de `-->` après elle.
 */
function stripComments(fragment: string): string {
  let kept = '';
  let cursor = 0;

  for (;;) {
    const open = fragment.indexOf('<!--', cursor);
    if (open === -1) break;
    const close = fragment.indexOf('-->', open + 4);
    if (close === -1) break;

    kept += fragment.slice(cursor, open);
    cursor = close + 3;
  }

  return cursor === 0 ? fragment : kept + fragment.slice(cursor);
}

/**
 * Retire les blocs dont le contenu n'est jamais affiché.
 *
 * `<style>` et `<script>` portent du texte que le rendu n'affiche pas, et un gabarit de courrier
 * commercial en met des kilo-octets avant le premier mot lisible. Les retirer avec la balise
 * ouvrante seulement laissait le CSS dans le résultat : `F1` comptait la feuille de style d'une
 * notification Google comme du « texte visible avant le bloc masqué », sa reconnaissance du
 * préheader tombait, et la notification sortait en `Suspect`. Tout ce qui mesure du volume de
 * texte — `F1`, `F4` — héritait du même biais.
 *
 * Une ouverture sans fermeture est ignorée, comme le faisait le motif d'origine, qui avançait alors
 * d'un caractère et reprenait sa recherche à l'ouverture suivante. Mais elle est ignorée **pour
 * toutes les ouvertures suivantes de ce nom** : si `</script>` manque après la première, il manque
 * aussi après les suivantes. C'est cette recherche répétée qui coûtait 265 s sur 1 Mo de `<script>`
 * jamais fermés.
 */
function stripNonRendered(fragment: string): string {
  const exhausted = new Set<string>();
  let kept = '';
  let cursor = 0;

  NON_RENDERED_OPENING.lastIndex = 0;
  for (
    let open = NON_RENDERED_OPENING.exec(fragment);
    open !== null;
    open = NON_RENDERED_OPENING.exec(fragment)
  ) {
    const name = (open[1] as string).toLowerCase();
    if (exhausted.has(name)) continue;

    const closing = new RegExp(`</${name}\\s*>`, 'gi');
    closing.lastIndex = NON_RENDERED_OPENING.lastIndex;
    const close = closing.exec(fragment);
    if (close === null) {
      exhausted.add(name);
      continue;
    }

    kept += fragment.slice(cursor, open.index);
    cursor = close.index + close[0].length;
    NON_RENDERED_OPENING.lastIndex = cursor;
  }

  return cursor === 0 ? fragment : kept + fragment.slice(cursor);
}

/** Retire les balises d'un fragment pour ne garder que le texte affiché. */
export function stripTags(fragment: string): string {
  const rendered = stripNonRendered(stripComments(fragment));
  return decodeEntities(rendered.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}

/**
 * Ancres, en un balayage.
 *
 * Le motif d'origine — `<a\b[^>]*>([\s\S]*?)</a\s*>` — cherchait la fermeture depuis chaque
 * ouverture. Sur un corps où aucune ancre n'est fermée, chacune rebalayait le document entier :
 * 7 s sur 1 Mo, pour zéro lien trouvé.
 *
 * Le remplacement garde exactement sa sémantique. Une ancre se ferme sur la **première** `</a>` qui
 * la suit, non gourmande comme avant : `<a x><a y></a>` ne rend toujours qu'un lien, celui de `x`.
 * Et l'absence de fermeture arrête tout — aucune ouverture ultérieure ne pourrait en trouver une.
 */
export function extractLinksFromHtml(html: string): ExtractedLink[] {
  const hidden = mergeRanges(findHiddenRanges(html));
  const links: ExtractedLink[] = [];

  ANCHOR_OPENING.lastIndex = 0;
  for (
    let open = ANCHOR_OPENING.exec(html);
    open !== null;
    open = ANCHOR_OPENING.exec(html)
  ) {
    ANCHOR_CLOSING.lastIndex = ANCHOR_OPENING.lastIndex;
    const close = ANCHOR_CLOSING.exec(html);
    if (close === null) break;

    const contentStart = ANCHOR_OPENING.lastIndex;
    ANCHOR_OPENING.lastIndex = close.index + close[0].length;

    const attributes = parseAttributes(open[1] ?? '');
    const href = attributes.get('href');
    if (href === undefined || href.trim().length === 0) continue;

    const ownStyle = attributes.get('style') ?? '';
    links.push({
      anchorText: stripTags(html.slice(contentStart, close.index)),
      href: href.trim(),
      hrefDomain: hostOf(href),
      scheme: schemeOf(href),
      isVisible: !HIDING_STYLE.test(ownStyle) && !isInsideRanges(open.index, hidden),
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
