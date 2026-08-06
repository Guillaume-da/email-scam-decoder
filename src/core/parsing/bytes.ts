/**
 * Passage octets ↔ chaîne sans perte.
 *
 * Un message n'est pas du texte : c'est une suite d'octets dont chaque partie MIME déclare son
 * propre jeu de caractères. Le décoder en UTF-8 à la réception détruit les corps `8bit` en
 * ISO-8859-1 ou windows-1252 — l'octet `0xE9` seul n'est pas de l'UTF-8 valide et devient U+FFFD,
 * définitivement. Le parseur ne peut plus rien en faire.
 *
 * On transporte donc les octets, et quand une chaîne est nécessaire — expressions régulières,
 * stockage dans `storage.local`, qui sérialise en JSON — on utilise une **chaîne binaire** : un
 * caractère par octet, code point 0 à 255. La conversion est réversible pour les 256 valeurs
 * possibles, contrairement à UTF-8.
 *
 * Elle est écrite à la main, et pas confiée à `TextDecoder('iso-8859-1')` : la norme WHATWG
 * Encoding fait de cette étiquette un **alias de windows-1252**. Les octets `0x80` à `0x9F` y sont
 * remappés — `0x80` devient `€` — au lieu d'être conservés. Aucune étiquette de `TextDecoder`
 * n'associe l'octet `n` au code point `n` sur toute la plage.
 */

/** Découpage pour ne pas dépasser la limite d'arguments de `String.fromCharCode`. */
const CHUNK = 0x8000;

export function bytesToBinaryString(input: Uint8Array | ArrayBuffer): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK));
  }
  return binary;
}

export function binaryStringToBytes(binary: string): Uint8Array {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i) & 0xff;
  return bytes;
}

/**
 * Aperçu lisible pour les journaux, jamais pour l'analyse.
 *
 * Les en-têtes sont en ASCII par construction (RFC 5322) : les afficher est sans risque. Le corps,
 * lui, ne doit jamais transiter par ce chemin.
 */
export function previewHeaders(bytes: Uint8Array, limit = 2000): string {
  const binary = bytesToBinaryString(bytes.slice(0, limit));
  return binary.split(/\r?\n\r?\n/, 1)[0] ?? '';
}
