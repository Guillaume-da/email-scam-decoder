import { registrableDomainOf } from './registrable-domain';

/**
 * Outils d'URL partagés par les règles de la catégorie C.
 *
 * Le point non évident : une URL peut en contenir une autre. Le click-tracking d'un ESP et une
 * redirection ouverte ont exactement la même forme — `?url=https%3A%2F%2F…`. Ce qui les sépare
 * n'est pas la forme mais la **destination** : chez l'ESP elle appartient à l'expéditeur, chez
 * l'attaquant elle mène ailleurs. Les règles doivent donc raisonner sur l'URL encodée, pas sur
 * celle qui est visible.
 */

const REDIRECT_PARAMS = new Set([
  'url',
  'u',
  'redirect',
  'redirect_uri',
  'redirecturl',
  'r',
  'target',
  'dest',
  'destination',
  'next',
  'continue',
  'goto',
  'link',
  'out',
  'return',
  'returnurl',
]);

export type ParsedHref = {
  href: string;
  scheme: string;
  host: string | null;
  registrable: string | null;
  /** Partie `utilisateur@` avant l'hôte, présente dans `https://paypal.com@evil.ru/` (§6 C8). */
  userinfo: string | null;
  path: string;
};

export function parseHref(href: string): ParsedHref | null {
  const trimmed = href.trim();
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed)?.[1]?.toLowerCase() ?? '';

  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    return { href: trimmed, scheme, host: null, registrable: null, userinfo: null, path: '' };
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    return {
      href: trimmed,
      scheme,
      host,
      registrable: registrableDomainOf(host),
      userinfo: url.username.length > 0 ? decodeURIComponent(url.username) : null,
      path: url.pathname,
    };
  } catch {
    return null;
  }
}

/**
 * URL contenues dans les paramètres d'une autre URL.
 *
 * On décode deux fois au plus : un encodage simple est la règle, un double encodage se rencontre,
 * au-delà c'est de l'obfuscation qui mérite son propre signal plutôt qu'un décodage indéfini.
 */
export function embeddedUrlsOf(href: string): string[] {
  const parsed = parseHref(href);
  if (parsed?.host === null || parsed === null) return [];

  const found: string[] = [];
  let query: URLSearchParams;
  try {
    query = new URL(parsed.href).searchParams;
  } catch {
    return [];
  }

  for (const [key, value] of query) {
    if (!REDIRECT_PARAMS.has(key.toLowerCase())) continue;
    const url = unwrap(value);
    if (url !== null) found.push(url);
  }

  /**
   * La destination n'est pas toujours dans un paramètre.
   *
   * `l.semrush.com/l1/7850/<uuid>/http%3A%2F%2Flinkedin.com%2Fcompany%2Fsemrush` la place dans le
   * **chemin**, et c'est une forme répandue chez les routeurs. Ne pas la lire avait un coût
   * mesurable : `C3` voyait « linkedin.com » dans le chemin d'un lien vers `semrush.com` et
   * concluait au décor, alors que la destination *est* la page LinkedIn de Semrush. Faux positif
   * remonté sur du vrai courrier.
   */
  for (const segment of parsed.path.split('/')) {
    if (segment.length === 0) continue;
    const url = unwrap(segment);
    if (url !== null) found.push(url);
  }

  return found;
}

/**
 * Une chaîne encodée qui cache une URL absolue.
 *
 * On décode deux fois au plus : un encodage simple est la règle, un double encodage se rencontre,
 * au-delà c'est de l'obfuscation qui mérite son propre signal plutôt qu'un décodage indéfini.
 */
function unwrap(value: string): string | null {
  let candidate = value;
  for (let pass = 0; pass < 2; pass += 1) {
    if (/^https?:\/\//i.test(candidate)) return candidate;
    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded === candidate) return null;
      candidate = decoded;
    } catch {
      return null;
    }
  }
  return /^https?:\/\//i.test(candidate) ? candidate : null;
}

/**
 * La destination réelle d'un lien : l'URL encodée s'il y en a une, sinon le lien lui-même.
 *
 * C'est ce que `C5` doit comparer au domaine de l'expéditeur, faute de quoi tout click-tracking
 * passe pour un lien sans rapport et toute redirection ouverte passe pour un lien légitime.
 */
export function effectiveTargetOf(href: string): ParsedHref | null {
  const embedded = embeddedUrlsOf(href)[0];
  return parseHref(embedded ?? href);
}

/** `203.0.113.44` ou `[2001:db8::1]` en guise de nom d'hôte (§6 C9). */
export function isIpLiteral(host: string): boolean {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return host.split('.').every((octet) => Number(octet) <= 255);
  }
  return /^\[?[0-9a-f]*:[0-9a-f:]+\]?$/i.test(host) && host.includes(':');
}
