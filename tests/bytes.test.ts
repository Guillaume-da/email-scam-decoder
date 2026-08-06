import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  binaryStringToBytes,
  bytesToBinaryString,
  previewHeaders,
} from '../src/core/parsing/bytes';
import { parseEmail } from '../src/core/parsing/parse-email';
import { unwrapViewOm } from '../src/core/message-source/unwrap-view-om';

const LATIN1 = join(__dirname, 'fixtures/parsing/charset-iso-8859-1.eml');

describe('chaîne binaire', () => {
  it('conserve les 256 valeurs d\'octet possibles', () => {
    const bytes = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) bytes[i] = i;
    expect([...binaryStringToBytes(bytesToBinaryString(bytes))]).toEqual([...bytes]);
  });

  it('ne perd pas les octets non-UTF-8 d\'un message réel', () => {
    const original = new Uint8Array(readFileSync(LATIN1));
    const roundTrip = binaryStringToBytes(bytesToBinaryString(original));
    expect([...roundTrip]).toEqual([...original]);
    expect(original).toContain(0xe9); // « é » en latin-1, invalide seul en UTF-8
  });

  it('ne montre que les en-têtes en aperçu', () => {
    const preview = previewHeaders(new Uint8Array(readFileSync(LATIN1)));
    expect(preview).toContain('Subject:');
    expect(preview).not.toContain('Bonjour Guillaume');
  });
});

describe('chemin complet view=om → parseur', () => {
  /**
   * Reproduit ce que fait `view-om-source` : octets bruts → chaîne binaire → déballage →
   * octets → parseur. C'est le chemin qui perdait les caractères accentués tant que la
   * récupération passait par `response.text()`, qui décode en UTF-8.
   */
  it('préserve un corps latin-1 de bout en bout', async () => {
    const fromNetwork = new Uint8Array(readFileSync(LATIN1));

    const binary = bytesToBinaryString(fromNetwork);
    const unwrapped = unwrapViewOm(binary);
    expect(unwrapped).not.toBeNull();

    const email = await parseEmail(binaryStringToBytes(unwrapped as string));
    expect(email.bodyText).toContain('déplacée à 14h');
    expect(email.bodyText).not.toContain('�');
  });

  it('un décodage UTF-8 à la réception aurait corrompu le corps', async () => {
    // Ce que faisait `response.text()` : le test documente le défaut corrigé.
    const corrupted = new TextDecoder('utf-8').decode(readFileSync(LATIN1));
    expect(corrupted).toContain('�');
  });
});
