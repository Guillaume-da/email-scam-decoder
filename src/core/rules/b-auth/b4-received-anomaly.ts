import type { Evidence } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/**
 * `B4` — la chaîne de transmission ne ressemble pas à celle d'un envoi professionnel.
 *
 * L'ADR 003 a écarté la classification d'adresses IP : elle demanderait une base GeoIP ou ASN, donc
 * du réseau au runtime ou plusieurs mégaoctets embarqués. Ce qui reste est vérifiable hors ligne, à
 * partir des seuls **noms d'hôtes** et de la structure de la chaîne :
 *
 * - un nom de machine sans domaine (`DESKTOP-K7R2VN`) annoncé comme premier émetteur : un serveur
 *   de messagerie se présente toujours avec un nom pleinement qualifié ;
 * - un PTR de connexion résidentielle (`dyn`, `dsl`, `pool`, `ppp`, `cable`) : le courrier
 *   professionnel ne part pas d'une box ;
 * - des horodatages qui reculent d'un saut à l'autre, signe d'une chaîne forgée.
 *
 * Niveau `info` et poids faible : chacun de ces indices a des contre-exemples légitimes, et aucun
 * ne suffit à qualifier une fraude.
 */

const RESIDENTIAL = /(^|[.-])(dyn|dynamic|dsl|dhcp|pool|ppp|cable|broadband|adsl|fibre?)([.-]|\d)/i;

export const b4ReceivedAnomaly: Rule = {
  id: 'B4',
  category: 'b-auth',
  weight: 8,
  defaultSeverity: 'info',

  detect(email) {
    const hops = email.received;
    if (hops.length === 0) return [];

    // Le dernier saut de la liste est le plus ancien : c'est celui qui a vu l'émetteur d'origine.
    const origin = hops[hops.length - 1];
    const evidence: Evidence[] = [];

    for (const hop of hops) {
      const from = hop.from;
      if (from === null) continue;

      if (!from.includes('.') && /^[a-z0-9-]{3,}$/i.test(from)) {
        evidence.push({ label: 'Machine émettrice annoncée', value: from });
      }
      if (RESIDENTIAL.test(hop.raw)) {
        evidence.push({ label: 'Connexion de type résidentiel', value: shortenHop(hop.raw) });
      }
    }

    const timestamps = hops
      .map((hop) => hop.timestamp)
      .filter((value): value is number => value !== null);
    for (let i = 1; i < timestamps.length; i += 1) {
      const previous = timestamps[i - 1] as number;
      const current = timestamps[i] as number;
      // La liste va du plus récent au plus ancien : un saut plus récent que le précédent est
      // chronologiquement impossible.
      if (current > previous) {
        evidence.push({
          label: 'Horodatages incohérents',
          value: `saut ${i} postérieur au saut ${i - 1}`,
        });
        break;
      }
    }

    if (evidence.length === 0) return [];

    return [
      makeFinding({
        ruleId: 'B4',
        category: 'b-auth',
        surface: 'sender-domain',
        severity: 'info',
        weight: 8,
        confidence: 0.8,
        evidence: [
          { label: 'Nombre de serveurs traversés', value: `${hops.length}` },
          ...(origin?.by === null || origin === undefined
            ? []
            : [{ label: 'Premier serveur de la chaîne', value: origin.by ?? '—' }]),
          ...evidence.slice(0, 3),
        ],
      }),
    ];
  },
};

function shortenHop(raw: string): string {
  return raw.length <= 120 ? raw : `${raw.slice(0, 117)}…`;
}
