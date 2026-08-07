import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeEmail } from '../src/core/engine';
import {
  addExclusion,
  isValidExclusion,
  normalizeExclusionValue,
  removeExclusion,
  splitExclusions,
} from '../src/core/exclusions';
import type { Exclusion } from '../src/core/exclusions';
import { parseEmail } from '../src/core/parsing/parse-email';
import { parsePreferences } from '../src/core/preferences';
import { EMPTY_CONTEXT } from '../src/types/rule';

/**
 * « Ce message est légitime » (§7).
 *
 * Le §2.5 le pose comme principe : un faux positif coûte plus cher qu'un faux négatif. Une
 * exclusion est donc un droit de l'utilisateur, et elle doit se comporter comme telle — insensible
 * à la casse, réversible, et sans effet de bord sur ce que l'extension prétend avoir fait.
 */

const FIXTURES = join(__dirname, 'fixtures');
const DAY = '2026-08-07';

function readRaw(file: string): ArrayBuffer {
  const buffer = readFileSync(join(FIXTURES, file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

describe('normalisation', () => {
  it('ignore la casse, les espaces et les chevrons des en-têtes', () => {
    expect(normalizeExclusionValue('  <Contact@Exemple.FR> ')).toBe('contact@exemple.fr');
  });

  it('distingue une adresse d’un domaine', () => {
    expect(isValidExclusion('address', 'contact@exemple.fr')).toBe(true);
    expect(isValidExclusion('address', 'exemple.fr')).toBe(false);
    expect(isValidExclusion('domain', 'exemple.fr')).toBe(true);
    expect(isValidExclusion('domain', 'contact@exemple.fr')).toBe(false);
    expect(isValidExclusion('domain', '')).toBe(false);
  });
});

describe('liste d’exclusions', () => {
  it('ajoute une entrée normalisée', () => {
    const list = addExclusion([], 'address', ' Contact@Exemple.fr ', DAY);
    expect(list).toEqual([{ kind: 'address', value: 'contact@exemple.fr', addedAt: DAY }]);
  });

  it('ne crée pas de doublon, quelle que soit la casse saisie', () => {
    const once = addExclusion([], 'address', 'contact@exemple.fr', DAY);
    const twice = addExclusion(once, 'address', 'CONTACT@EXEMPLE.FR', '2026-09-01');
    expect(twice).toHaveLength(1);
    expect(twice[0]?.addedAt).toBe(DAY);
  });

  it('refuse une saisie invalide sans modifier la liste', () => {
    expect(addExclusion([], 'address', 'pas-une-adresse', DAY)).toEqual([]);
  });

  it('sépare une adresse et un domaine portant la même valeur', () => {
    const list = addExclusion(
      addExclusion([], 'domain', 'exemple.fr', DAY),
      'address',
      'contact@exemple.fr',
      DAY,
    );
    expect(splitExclusions(list)).toEqual({
      addresses: ['contact@exemple.fr'],
      domains: ['exemple.fr'],
    });
  });

  it('retire une entrée sans toucher aux autres', () => {
    const list: Exclusion[] = [
      { kind: 'address', value: 'a@exemple.fr', addedAt: DAY },
      { kind: 'domain', value: 'exemple.fr', addedAt: DAY },
    ];
    expect(removeExclusion(list, 'domain', 'EXEMPLE.FR')).toEqual([list[0]]);
  });
});

describe('préférences stockées', () => {
  it('accepte une valeur écrite par une version antérieure', () => {
    expect(parsePreferences(undefined)).toEqual({ locale: 'auto', exclusions: [] });
    expect(parsePreferences({ locale: 'klingon', exclusions: 'oui' })).toEqual({
      locale: 'auto',
      exclusions: [],
    });
  });

  it('écarte les entrées malformées sans jeter le reste', () => {
    const parsed = parsePreferences({
      locale: 'en',
      exclusions: [
        { kind: 'address', value: 'a@exemple.fr', addedAt: DAY },
        { kind: 'planète', value: 'mars' },
      ],
    });
    expect(parsed.locale).toBe('en');
    expect(parsed.exclusions).toHaveLength(1);
  });
});

describe('effet sur l’analyse', () => {
  const fixture = 'malicious/a-identity/a1-display-name-brand.eml';

  it('arrête l’analyse et le dit', async () => {
    const email = await parseEmail(readRaw(fixture));
    const address = email.from?.address ?? '';

    const analysed = analyzeEmail(email, EMPTY_CONTEXT);
    expect(analysed.excluded).toBe(false);
    expect(analysed.findings.length).toBeGreaterThan(0);

    const skipped = analyzeEmail(email, { ...EMPTY_CONTEXT, excludedAddresses: [address] });
    // `excluded` distingue « analysé, rien trouvé » de « pas analysé » : sans ce drapeau,
    // l'interface afficherait « aucun signal détecté » sur un message qu'elle n'a pas lu (§2.2).
    expect(skipped.excluded).toBe(true);
    expect(skipped.findings).toEqual([]);
    expect(skipped.level).toBe('aucun');
  });

  it('reconnaît l’expéditeur quelle que soit la casse enregistrée', async () => {
    const email = await parseEmail(readRaw(fixture));
    const address = (email.from?.address ?? '').toUpperCase();
    expect(analyzeEmail(email, { ...EMPTY_CONTEXT, excludedAddresses: [address] }).excluded).toBe(
      true,
    );
  });

  it('exclut aussi par domaine', async () => {
    const email = await parseEmail(readRaw(fixture));
    const domain = email.from?.domain ?? '';
    expect(analyzeEmail(email, { ...EMPTY_CONTEXT, excludedDomains: [domain] }).excluded).toBe(true);
  });

  it('n’exclut personne par défaut', async () => {
    const email = await parseEmail(readRaw(fixture));
    expect(analyzeEmail(email, EMPTY_CONTEXT).excluded).toBe(false);
  });
});
