import { describe, expect, it } from 'vitest';
import { parseAnalyzeRequest } from '../src/core/messages/schema';
import { MAX_RAW_BYTES } from '../src/types/message-source';

/**
 * La frontière du service worker.
 *
 * Elle était franchie sur parole : `message as AnalyzeRequest`, sans rien vérifier. Ce qui la rend
 * digne d'un schéma n'est pas la crainte d'un appelant extérieur — le manifeste ne déclare pas
 * `externally_connectable`, et `runtime.onMessage` ne reçoit que les contextes de l'extension — mais
 * ce que `origin` décide : le carnet de contacts est **lu** dans les deux cas, il n'est **écrit**
 * que pour `webmail`. Un champ qui commande une écriture persistante ne se suppose pas.
 *
 * Même raison que `parsing/schema.ts` un cran plus bas, et même règle : on valide à la frontière,
 * en aval plus personne ne revalide.
 */

const VALID = {
  type: 'analyze',
  rawBinary: 'From: a@exemple.test\r\n\r\ncorps',
  messageKey: 'gmail:0:msg-f:1',
  origin: 'webmail',
};

describe('demande d’analyse', () => {
  it('accepte une demande bien formée', () => {
    expect(parseAnalyzeRequest(VALID)).toEqual(VALID);
  });

  it('accepte l’origine « import », qui n’alimente pas le carnet', () => {
    expect(parseAnalyzeRequest({ ...VALID, origin: 'import' })?.origin).toBe('import');
  });

  it.each([
    ['un message d’un autre type', { ...VALID, type: 'ping' }],
    ['une origine inventée', { ...VALID, origin: 'reseau' }],
    ['une origine absente', { type: 'analyze', rawBinary: 'x', messageKey: 'k' }],
    ['un brut qui n’est pas une chaîne', { ...VALID, rawBinary: [1, 2, 3] }],
    ['une clé vide', { ...VALID, messageKey: '' }],
    ['null', null],
    ['une chaîne', 'analyze'],
  ])('refuse %s', (_name, message) => {
    expect(parseAnalyzeRequest(message)).toBeNull();
  });

  it('refuse un brut au-delà du plafond commun aux sources', () => {
    // Une chaîne binaire vaut un caractère par octet : la longueur est bien la taille du message.
    const huge = { ...VALID, rawBinary: 'x'.repeat(MAX_RAW_BYTES + 1) };
    expect(parseAnalyzeRequest(huge)).toBeNull();
    expect(parseAnalyzeRequest({ ...VALID, rawBinary: 'x'.repeat(MAX_RAW_BYTES) })).not.toBeNull();
  });

  it('ne jette jamais : un message inconnu s’ignore', () => {
    expect(() => parseAnalyzeRequest(Symbol('x'))).not.toThrow();
    expect(() => parseAnalyzeRequest(undefined)).not.toThrow();
  });
});
