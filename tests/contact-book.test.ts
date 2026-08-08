import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EMPTY_BOOK, contextFor, learnedBook } from '../src/core/contact-book';
import type { ContactBook } from '../src/core/contact-book';
import { parseEmail } from '../src/core/parsing/parse-email';

/**
 * Le carnet appris, testé pour lui-même.
 *
 * Sa logique vivait dans l'adaptateur de stockage, mêlée à l'écriture dans `storage.local` : elle
 * n'était vérifiable qu'à travers un faux navigateur, et pas du tout hors du navigateur. Or c'est
 * elle qui décide de ce que `A5`, `G1`, `G3` et `G4` savent — et une règle d'apprentissage trop
 * généreuse ferait travailler le carnet pour l'attaquant.
 */

const FIXTURES = join(__dirname, 'fixtures');

async function load(file: string) {
  const buffer = readFileSync(join(FIXTURES, file));
  return parseEmail(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
}

describe('ce qui entre au carnet', () => {
  it('retient un message authentifié et sans signal sérieux', async () => {
    const email = await load('legitimate/banque-releve.eml');
    const book = learnedBook(email, 'aucun', EMPTY_BOOK);

    expect(book).not.toBeNull();
    expect(book?.contacts).toHaveLength(1);
    expect(book?.domains).toHaveLength(1);
  });

  it('refuse un message classé suspect ou danger, même authentifié', async () => {
    // Sans ce filtre, le premier message d'hameçonnage reçu d'un domaine le rendrait « connu », et
    // le second passerait sous les radars.
    const email = await load('legitimate/banque-releve.eml');
    expect(learnedBook(email, 'suspect', EMPTY_BOOK)).toBeNull();
    expect(learnedBook(email, 'danger', EMPTY_BOOK)).toBeNull();
  });

  it('compte les messages suivants du même correspondant sans le dupliquer', async () => {
    const email = await load('legitimate/banque-releve.eml');
    const once = learnedBook(email, 'aucun', EMPTY_BOOK) as ContactBook;
    const twice = learnedBook(email, 'aucun', once) as ContactBook;

    expect(twice.contacts).toHaveLength(1);
    expect(twice.contacts[0]?.messageCount).toBe(2);
  });

  it('ne modifie pas le carnet reçu', async () => {
    // L'appelant décide s'il persiste : une mutation en place rendrait ce choix illusoire.
    const email = await load('legitimate/banque-releve.eml');
    const before = learnedBook(email, 'aucun', EMPTY_BOOK) as ContactBook;
    const snapshot = JSON.stringify(before);
    learnedBook(email, 'aucun', before);

    expect(JSON.stringify(before)).toBe(snapshot);
    expect(EMPTY_BOOK.contacts).toHaveLength(0);
  });
});

describe('contexte dérivé du message', () => {
  it('prend l’adresse du destinataire dans `Delivered-To`', async () => {
    // `To` peut contenir n'importe qui ; `Delivered-To` est posé par le serveur qui a livré.
    const email = await load('legitimate/banque-releve.eml');
    const context = contextFor(email, EMPTY_BOOK);

    expect(context.userAddress).toBe('guillaume.dubois@nova-industrie.fr');
    expect(context.userDomain).toBe('nova-industrie.fr');
  });

  it('sépare les exclusions par adresse et par domaine', async () => {
    const email = await load('legitimate/banque-releve.eml');
    const context = contextFor(email, EMPTY_BOOK, [
      { kind: 'address', value: 'a@exemple.fr', addedAt: '2026-01-01' },
      { kind: 'domain', value: 'exemple.fr', addedAt: '2026-01-01' },
    ]);

    expect(context.excludedAddresses).toEqual(['a@exemple.fr']);
    expect(context.excludedDomains).toEqual(['exemple.fr']);
  });
});
