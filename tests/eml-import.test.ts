import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { LOCALES } from '../src/core/knowledge/locale';
import { MAX_IMPORT_BYTES, importKey, inspectEmlBytes } from '../src/core/message-source/eml-import';
import { EmlImport } from '../src/ui/options/EmlImport';
import { stringsFor } from '../src/ui/strings';

/**
 * L'import manuel d'un `.eml` (ADR 019).
 *
 * Ce que ces tests défendent tient en une phrase : **un fichier refusé doit être refusé pour une
 * raison nommée**. Sans cela, déposer un PDF produit « le message n'a pas pu être lu » — une phrase
 * qui décrit une panne de l'extension là où il s'agit d'une erreur de fichier, et rien ne permet à
 * l'utilisateur de faire la différence.
 */

const FIXTURES = join(__dirname, 'fixtures');

function bytes(text: string): Uint8Array {
  return Uint8Array.from(text, (character) => character.charCodeAt(0) & 0xff);
}

describe('examen du fichier déposé', () => {
  it('accepte un vrai message du corpus, octet pour octet', () => {
    // Lu en octets et non en UTF-8 : c'est la contrainte de tout le projet, et l'import ne peut pas
    // y déroger sans détruire les corps en charset hérité (ADR 003).
    const raw = new Uint8Array(readFileSync(join(FIXTURES, 'malicious/a-identity/a3-reply-to-mismatch.eml')));
    const inspection = inspectEmlBytes(raw);

    expect(inspection.ok).toBe(true);
    if (!inspection.ok) return;
    expect(inspection.bytes).toBe(raw.byteLength);
    expect(inspection.binary).toHaveLength(raw.byteLength);
  });

  it('accepte un export au format mbox, qui commence par un séparateur', () => {
    // Plusieurs webmails exportent avec la ligne `From ` en tête. La refuser passerait pour un
    // défaut de l'extension sur un fichier parfaitement lisible.
    const mbox = bytes('From guillaume@example.org Sun May 10 00:14:55 2026\r\nSubject: Test\r\n\r\nBonjour.\r\n');
    expect(inspectEmlBytes(mbox).ok).toBe(true);
  });

  it('refuse un fichier vide', () => {
    expect(inspectEmlBytes(new Uint8Array(0))).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuse ce qui ne commence pas comme un message', () => {
    // Le cas réel : on dépose le PDF de la facture au lieu du message qui la portait.
    expect(inspectEmlBytes(bytes('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n'))).toEqual({
      ok: false,
      reason: 'not-a-message',
    });
    expect(inspectEmlBytes(bytes('<html><body>Bonjour</body></html>'))).toEqual({
      ok: false,
      reason: 'not-a-message',
    });
  });

  it('refuse au-delà du plafond de transport', () => {
    const huge = new Uint8Array(MAX_IMPORT_BYTES + 1);
    huge.set(bytes('Subject: Test\r\n\r\n'));
    expect(inspectEmlBytes(huge)).toEqual({ ok: false, reason: 'too-large' });
  });

  it('tolère la nomenclature d’octets et les lignes vides de tête', () => {
    expect(inspectEmlBytes(bytes('\xEF\xBB\xBF\r\nSubject: Test\r\n\r\nBonjour.\r\n')).ok).toBe(true);
  });

  it('donne une clé distincte à chaque fichier déposé', () => {
    // Deux fichiers d'affilée doivent produire deux clés : sinon l'interface ne saurait pas que la
    // réponse a changé.
    expect(importKey(1)).not.toBe(importKey(2));
  });
});

describe('rendu du dépôt', () => {
  it('n’écrit aucune phrase en dur', () => {
    for (const locale of LOCALES) {
      const markup = renderToStaticMarkup(
        createElement(EmlImport, { locale, analyzed: false, onSubmit: async () => {} }),
      );
      const strings = stringsFor(locale);
      expect(markup).toContain(strings.options.importSection);
      expect(markup).toContain(strings.options.importButton);
      expect(markup).toContain(strings.options.importDrop);
    }
  });

  it('ne laisse pas croire qu’une boîte est surveillée', () => {
    // Le §2.2 interdit d'affirmer qu'un message est sûr ; la même exigence vaut pour la couverture.
    // Quelqu'un qui croirait sa boîte analysée automatiquement serait moins prudent qu'avant
    // d'installer l'extension — c'est exactement ce que l'ADR 019 refuse.
    for (const locale of LOCALES) {
      const intro = stringsFor(locale).options.importIntro;
      expect(intro).not.toMatch(/outlook/i);
      expect(intro).toMatch(/\.eml/);
    }
  });
});
