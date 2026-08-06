import type { Address } from '../../types/parsed-email';

/**
 * Construction des adresses.
 *
 * Le nom affiché est conservé en deux versions. `display` est décodé — c'est ce que la victime lit.
 * `displayRaw` est la chaîne telle qu'elle est arrivée, encodage RFC 2047 compris : `A1`, `A2` et
 * la catégorie H analysent cette version, faute de quoi un nom encodé en base64 échappe à tout.
 */

export type PostalAddress = { address?: string | undefined; name?: string | undefined };

/** `Nom <a@b.fr>` → partie à droite du `@`, en minuscules. Vide si l'adresse est malformée. */
export function domainOf(address: string): string {
  const at = address.lastIndexOf('@');
  return at === -1 ? '' : address.slice(at + 1).toLowerCase().trim();
}

export function toAddress(source: PostalAddress, raw: string | null = null): Address | null {
  const address = source.address?.trim();
  if (!address) return null;

  const display = source.name?.trim();
  return {
    display: display ? display : null,
    displayRaw: raw === null ? null : (extractDisplayRaw(raw, address) ?? (display ? display : null)),
    address: address.toLowerCase(),
    domain: domainOf(address),
  };
}

export function toAddressList(sources: PostalAddress[] | undefined, raw: string | null): Address[] {
  if (!sources) return [];
  const addresses: Address[] = [];
  for (const source of sources) {
    const address = toAddress(source, raw);
    if (address) addresses.push(address);
  }
  return addresses;
}

/**
 * Retrouve, dans la valeur brute de l'en-tête, le nom affiché qui précède une adresse donnée.
 *
 * L'en-tête peut lister plusieurs adresses ; on cherche celle qui nous intéresse et on prend ce qui
 * la précède jusqu'au séparateur. Rend `null` si la forme n'est pas reconnue plutôt que de deviner.
 */
export function extractDisplayRaw(rawHeaderValue: string, address: string): string | null {
  const index = rawHeaderValue.toLowerCase().indexOf(`<${address.toLowerCase()}>`);
  if (index <= 0) return null;

  const before = rawHeaderValue.slice(0, index);
  const start = Math.max(before.lastIndexOf(','), before.lastIndexOf(';'));
  const candidate = before.slice(start + 1).trim().replace(/^"|"$/g, '').trim();
  return candidate.length > 0 ? candidate : null;
}

/** `<abc@def.fr>` → `abc@def.fr`. Les chevrons d'un `Return-Path` ou d'un `Message-ID`. */
export function stripAngles(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  const inner = /^<([\s\S]*)>$/.exec(trimmed)?.[1];
  return (inner ?? trimmed).trim() || null;
}

/** `References` liste des Message-ID séparés par des espaces. */
export function parseReferences(value: string | null): string[] {
  if (!value) return [];
  return Array.from(value.matchAll(/<([^<>]+)>/g), (match) => match[1] as string);
}
