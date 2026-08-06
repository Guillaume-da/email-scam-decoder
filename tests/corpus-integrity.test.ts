import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG_IDS, RETIRED_RULE_IDS } from '../src/core/rules/registry';
import { RISK_LEVELS } from '../src/types/finding';

/**
 * Intégrité du corpus — tourne avant les tests de règles.
 *
 * Sa raison d'être : une règle citée en `forbiddenRules` mais absente du registre rend le test
 * vert par accident. La garantie anti-faux-positifs du §7 devient alors invérifiable, sans que
 * rien ne le signale. Ce fichier ferme cette porte.
 */

const FIXTURES = join(__dirname, 'fixtures');

type Expectation = {
  file: string;
  primaryRule: string | null;
  expectedRules: string[];
  forbiddenRules: string[];
  expectedLevel: { min?: string; max?: string };
  notes?: string;
};

const expectations = JSON.parse(
  readFileSync(join(FIXTURES, 'expectations.json'), 'utf8'),
) as { levels: string[]; fixtures: Expectation[] };

function listEmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listEmlFiles(full);
    return name.endsWith('.eml') ? [relative(FIXTURES, full)] : [];
  });
}

const onDisk = listEmlFiles(FIXTURES).sort();
const declared = expectations.fixtures.map((f) => f.file).sort();

describe('corpus — cohérence fichiers / expectations', () => {
  it('déclare chaque fixture présente sur le disque', () => {
    expect(declared).toEqual(onDisk);
  });

  it('ne déclare aucune fixture absente du disque', () => {
    const missing = declared.filter((f) => !onDisk.includes(f));
    expect(missing).toEqual([]);
  });

  it('utilise les niveaux de risque du moteur', () => {
    expect(expectations.levels).toEqual([...RISK_LEVELS]);
  });
});

describe('corpus — identifiants de règles', () => {
  const cited = new Set<string>();
  for (const fixture of expectations.fixtures) {
    if (fixture.primaryRule) cited.add(fixture.primaryRule);
    for (const rule of [...fixture.expectedRules, ...fixture.forbiddenRules]) cited.add(rule);
  }

  it("n'utilise aucun identifiant retiré au profit de la catégorie H", () => {
    const leaks = [...cited].filter((rule) => RETIRED_RULE_IDS.has(rule)).sort();
    expect(leaks).toEqual([]);
  });

  /**
   * La vérification qui empêche un `forbiddenRules` fantôme de passer inaperçu.
   *
   * Elle porte sur le **catalogue**, pas sur le registre : `expectations.json` cite légitimement
   * des règles des phases suivantes, et les rejeter reviendrait à interdire au corpus de décrire
   * ce que le moteur devra faire. Ce qui doit être impossible, c'est de citer un identifiant qui
   * n'existe nulle part — une faute de frappe dans une règle interdite rend le test vert par
   * accident, et la garantie anti-faux-positifs devient invérifiable.
   */
  it('ne cite que des identifiants présents au catalogue', () => {
    const unknown = [...cited].filter((rule) => !CATALOG_IDS.has(rule)).sort();
    expect(unknown).toEqual([]);
  });
});

describe('corpus — contrat par fixture', () => {
  const needsPrimary = expectations.fixtures.filter(
    (f) => f.file.startsWith('malicious/') && !f.file.startsWith('malicious/scenarios/'),
  );

  it.each(needsPrimary)('$file cible une règle primaire', (fixture) => {
    expect(fixture.primaryRule).toBeTruthy();
  });

  it.each(needsPrimary)('$file attend sa règle primaire', (fixture) => {
    expect(fixture.expectedRules).toContain(fixture.primaryRule);
  });

  it.each(expectations.fixtures.filter((f) => f.file.startsWith('legitimate/')))(
    '$file reste sous le seuil suspect',
    (fixture) => {
      // Critère d'acceptation bloquant du §7 : aucune fixture légitime ne dépasse « prudence ».
      expect(fixture.expectedLevel.max).toBeDefined();
      expect(RISK_LEVELS.indexOf(fixture.expectedLevel.max as never)).toBeLessThanOrEqual(
        RISK_LEVELS.indexOf('prudence'),
      );
    },
  );

  it.each(expectations.fixtures)('$file porte le marqueur X-Fixture', (fixture) => {
    const raw = readFileSync(join(FIXTURES, fixture.file), 'utf8');
    expect(raw).toContain('X-Fixture: synthetic-test-data-do-not-use');
  });
});
