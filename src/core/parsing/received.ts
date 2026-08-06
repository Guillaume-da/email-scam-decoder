import type { RawHeader, ReceivedHop } from '../../types/parsed-email';
import { findAll, unfold } from './headers';

/**
 * Découpage de la chaîne `Received`.
 *
 * Les sauts sont empilés en tête du message : le premier `Received` rencontré est le **dernier**
 * traversé, celui du serveur de réception. On conserve cet ordre, index 0 en tête, parce que c'est
 * celui que Gmail affiche et que les règles raisonnent dessus.
 *
 * `B4` se limite à ce qui est vérifiable hors ligne — cohérence des horodatages, longueur de la
 * chaîne, sauts manifestement forgés. La classification d'IP a été abandonnée : elle demanderait
 * une base GeoIP ou ASN, donc du réseau au runtime ou plusieurs mégaoctets embarqués. Voir ADR 003.
 */

const IPV4 = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/;
const IPV6 = /\[(?:IPv6:)?([0-9a-f:]{6,})\]/i;

/** Le champ `from` s'arrête au premier `by`, `with`, `id` ou `for` — mots-clés de la RFC 5321. */
function extractClause(value: string, keyword: 'from' | 'by'): string | null {
  const pattern = new RegExp(`\\b${keyword}\\s+([^\\s;]+)`, 'i');
  const found = pattern.exec(value)?.[1];
  if (!found) return null;
  const cleaned = found.replace(/[();,]+$/, '').trim();
  return cleaned.length > 0 ? cleaned.toLowerCase() : null;
}

function extractIp(value: string): string | null {
  const v6 = IPV6.exec(value)?.[1];
  if (v6) return v6.toLowerCase();

  // On cherche d'abord une IP entre crochets, la forme canonique, avant de balayer tout le saut :
  // un identifiant de message peut contenir une suite de chiffres et de points qui ressemble à
  // une adresse.
  const bracketed = /\[(\d{1,3}(?:\.\d{1,3}){3})\]/.exec(value)?.[1];
  if (bracketed) return bracketed;

  const bare = IPV4.exec(value)?.[1];
  if (!bare) return null;
  return bare.split('.').every((octet) => Number(octet) <= 255) ? bare : null;
}

/** L'horodatage suit le dernier `;` du saut. */
function extractTimestamp(value: string): number | null {
  const tail = value.slice(value.lastIndexOf(';') + 1).trim();
  if (tail.length === 0) return null;
  const parsed = Date.parse(tail.replace(/\s*\([^)]*\)\s*$/, ''));
  return Number.isNaN(parsed) ? null : parsed;
}

export function parseReceived(headers: RawHeader[]): ReceivedHop[] {
  return findAll(headers, 'received').map((header, index) => {
    const value = unfold(header.value);
    return {
      index,
      from: extractClause(value, 'from'),
      by: extractClause(value, 'by'),
      ip: extractIp(value),
      timestamp: extractTimestamp(value),
      raw: value,
    };
  });
}
