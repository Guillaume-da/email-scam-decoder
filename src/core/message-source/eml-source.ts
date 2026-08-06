import { binaryStringToBytes } from '../parsing/bytes';
import type { MessageSource, RawMessage } from '../../types/message-source';

/**
 * Source de secours et source de test : un `.eml` fourni directement.
 *
 * Elle rend les phases 1 et 2 développables sans Gmail, alimente le corpus de fixtures, et sert
 * de recours utilisateur si l'accès `view=om` cesse de fonctionner. Fonction pure : aucun DOM,
 * aucune API Chrome.
 *
 * Accepte des octets, ou une chaîne binaire si l'appelant en a déjà une. Une chaîne UTF-8
 * ordinaire n'est pas acceptée : elle aurait déjà perdu les octets d'un corps en charset hérité.
 */
export function createEmlSource(
  raw: Uint8Array | string,
  messageKey = 'eml-local',
): MessageSource {
  const bytes = typeof raw === 'string' ? binaryStringToBytes(raw) : raw;

  return {
    id: 'eml-file',
    async isAvailable() {
      return bytes.byteLength > 0;
    },
    async getRaw(): Promise<RawMessage> {
      return { raw: bytes, sourceId: 'eml-file', messageKey, fetchedAt: Date.now() };
    },
  };
}
