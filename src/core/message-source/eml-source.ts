import type { MessageSource, RawMessage } from '../../types/message-source';

/**
 * Source de secours et source de test : un `.eml` fourni directement.
 *
 * Elle rend les phases 1 et 2 développables sans Gmail, alimente le corpus de fixtures, et sert
 * de recours utilisateur si l'accès `view=om` cesse de fonctionner. Fonction pure : aucun DOM,
 * aucune API Chrome.
 */
export function createEmlSource(raw: string, messageKey = 'eml-local'): MessageSource {
  return {
    id: 'eml-file',
    async isAvailable() {
      return raw.length > 0;
    },
    async getRaw(): Promise<RawMessage> {
      return { raw, sourceId: 'eml-file', messageKey, fetchedAt: Date.now() };
    },
  };
}
