/**
 * Examen d'un fichier `.eml` déposé par l'utilisateur, avant toute analyse.
 *
 * Sans ce contrôle, déposer un PDF produit « le message n'a pas pu être lu » : la phrase décrit une
 * panne de l'extension là où il s'agit d'une erreur de fichier, et l'utilisateur n'a aucun moyen de
 * faire la différence. Chaque refus est donc nommé (ADR 019).
 *
 * Fonction pure : ni DOM, ni API Chrome, ni `File`. Elle reçoit des octets, ce qui la rend testable
 * et lui évite de décider comment ils ont été lus.
 */

import { bytesToBinaryString } from '../parsing/bytes';
import { MAX_RAW_BYTES } from '../../types/message-source';
import { looksLikeRfc822 } from './rfc822';

/**
 * Plafond de transport, pas plafond d'analyse.
 *
 * Le brut voyage en chaîne binaire dans `runtime.sendMessage`, qui sérialise en JSON : au-delà, la
 * page se fige avant que le moteur ne voie quoi que ce soit. L'analyse, elle, a ses propres bornes
 * (`MAX_ANALYZED_CHARS`, `src/core/limits.ts`) et n'a pas besoin de celle-ci.
 *
 * Le plafond est commun à toutes les sources — voir `MAX_RAW_BYTES`. Il vivait ici seul, ce qui
 * laissait le chemin webmail sans aucune borne : un fichier déposé était refusé, le même message
 * reçu dans la boîte ne l'était pas.
 */
export const MAX_IMPORT_BYTES = MAX_RAW_BYTES;

export type ImportRejection = 'empty' | 'too-large' | 'not-a-message';

export type ImportInspection =
  | { ok: true; binary: string; bytes: number }
  | { ok: false; reason: ImportRejection };

/** Longueur suffisante pour couvrir la ligne la plus longue autorisée par la RFC 5322 (998). */
const FIRST_LINE_WINDOW = 1024;

/**
 * Le fichier commence-t-il comme un message ?
 *
 * Deux formes acceptées : un champ d'en-tête, et le séparateur `From ` des archives mbox — que
 * plusieurs webmails produisent à l'export, et dont le refus passerait pour un défaut.
 */
function startsLikeMessage(bytes: Uint8Array): boolean {
  // Lu en latin-1 : on ne cherche que de l'ASCII, et un décodage UTF-8 échouerait sur un premier
  // octet haut au lieu de simplement conclure que ce n'est pas un en-tête.
  const head = bytesToBinaryString(bytes.subarray(0, FIRST_LINE_WINDOW))
    // Nomenclature d'octets UTF-8, que certains exports ajoutent en tête.
    .replace(/^\xEF\xBB\xBF/, '')
    .replace(/^[\r\n\s]+/, '');

  return looksLikeRfc822(head) || /^From \S/.test(head);
}

export function inspectEmlBytes(bytes: Uint8Array): ImportInspection {
  if (bytes.byteLength === 0) return { ok: false, reason: 'empty' };
  if (bytes.byteLength > MAX_IMPORT_BYTES) return { ok: false, reason: 'too-large' };
  if (!startsLikeMessage(bytes)) return { ok: false, reason: 'not-a-message' };

  return { ok: true, binary: bytesToBinaryString(bytes), bytes: bytes.byteLength };
}

/**
 * Clé du message importé.
 *
 * Elle ne sert qu'à faire correspondre la réponse du service worker à la demande : rien n'est mis en
 * cache pour un fichier, puisqu'il n'y a aucune requête réseau à éviter. Le nom du fichier n'y entre
 * pas — il n'apporte rien et ferait voyager un intitulé choisi par l'expéditeur.
 */
export function importKey(counter: number): string {
  return `import:${counter}`;
}
