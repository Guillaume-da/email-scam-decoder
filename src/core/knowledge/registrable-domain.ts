import {
  PUBLIC_SUFFIXES,
  SUFFIX_EXCEPTIONS,
  WILDCARD_SUFFIXES,
} from './generated/public-suffix';

/**
 * Domaine enregistrable — l'algorithme du §C3.
 *
 * `paypal.com.securite-verif.xyz` n'appartient pas à PayPal : le domaine réellement enregistré est
 * `securite-verif.xyz`, et `paypal.com` n'est qu'un sous-domaine choisi pour tromper l'œil. Toute
 * comparaison de domaines doit porter sur le domaine enregistrable, jamais sur le nom d'hôte
 * complet, sinon `C3` et `C5` se laissent berner par le premier sous-domaine venu.
 *
 * Règles de la liste publique :
 * - `com` → suffixe simple ;
 * - `*.ck` → tout label sous `ck` est un suffixe, donc `a.b.ck` a pour suffixe `b.ck` ;
 * - `!www.ck` → exception qui annule le joker, donc `www.ck` est enregistrable tel quel.
 */

export type DomainParts = {
  /** Le suffixe public : `com`, `co.uk`, `gouv.fr`. */
  suffix: string;
  /** Le domaine enregistrable, suffixe compris : `impots.gouv.fr`. */
  registrable: string;
  /** Ce qui précède le domaine enregistrable : `www.mail` dans `www.mail.exemple.fr`. */
  subdomain: string;
};

function normalize(host: string): string {
  return host.trim().toLowerCase().replace(/\.+$/, '');
}

/**
 * Le suffixe public d'un nom d'hôte.
 *
 * Rend le dernier label pour un TLD inconnu — les nouveaux TLD apparaissent plus vite que la liste
 * n'est régénérée, et traiter `exemple.nouveautld` comme un domaine enregistrable est le
 * comportement le moins surprenant.
 */
export function publicSuffixOf(host: string): string {
  const labels = normalize(host).split('.');
  if (labels.length === 0) return '';

  for (let i = 0; i < labels.length; i += 1) {
    const candidate = labels.slice(i).join('.');

    if (SUFFIX_EXCEPTIONS.has(candidate)) {
      // `!www.ck` : le suffixe est ce qui suit le premier label de l'exception.
      return labels.slice(i + 1).join('.');
    }
    if (PUBLIC_SUFFIXES.has(candidate)) return candidate;

    // `*.ck` : si le parent est un joker, le candidat courant est lui-même un suffixe.
    const parent = labels.slice(i + 1).join('.');
    if (parent.length > 0 && WILDCARD_SUFFIXES.has(parent)) return candidate;
  }

  return labels[labels.length - 1] ?? '';
}

export function splitDomain(host: string): DomainParts | null {
  const normalized = normalize(host);
  if (normalized.length === 0) return null;

  const suffix = publicSuffixOf(normalized);
  if (suffix === normalized) {
    // Le nom d'hôte est lui-même un suffixe public : `com`, `co.uk`. Rien d'enregistrable.
    return { suffix, registrable: normalized, subdomain: '' };
  }

  const withoutSuffix = normalized.slice(0, normalized.length - suffix.length - 1);
  const labels = withoutSuffix.split('.');
  const registrableLabel = labels[labels.length - 1] ?? '';

  return {
    suffix,
    registrable: suffix.length > 0 ? `${registrableLabel}.${suffix}` : registrableLabel,
    subdomain: labels.slice(0, -1).join('.'),
  };
}

/** `www.paypal.com.securite-verif.xyz` → `securite-verif.xyz`. */
export function registrableDomainOf(host: string): string {
  return splitDomain(host)?.registrable ?? normalize(host);
}

/** Deux hôtes appartiennent-ils au même domaine enregistrable ? */
export function sameRegistrableDomain(a: string, b: string): boolean {
  if (a.length === 0 || b.length === 0) return false;
  return registrableDomainOf(a) === registrableDomainOf(b);
}
