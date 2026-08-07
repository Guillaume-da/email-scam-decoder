import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeEmail } from '../src/core/engine';
import { parseEmail } from '../src/core/parsing/parse-email';
import { CATALOG, RULE_IDS } from '../src/core/rules/registry';
import { RISK_LEVELS } from '../src/types/finding';
import type { RiskLevel } from '../src/types/finding';
import type { AnalysisContext } from '../src/types/rule';

/**
 * Contrat du corpus (§7), appliqué aux règles réellement implémentées.
 *
 * Deux critères bloquants :
 *   1. chaque fixture `malicious/` produit au minimum sa règle primaire ;
 *   2. aucune fixture `legitimate/` ne dépasse `prudence`, et aucune ne déclenche une règle de ses
 *      `forbiddenRules`.
 *
 * Le second est vérifié **sans exception** : c'est la garantie anti-faux-positifs, et elle ne
 * dépend pas de l'avancement des phases. Le premier ne peut l'être que pour les règles existantes —
 * les catégories D, E, F, G et H arrivent en phase 4. Les vérifications de niveau reportées sont
 * comptées et affichées, jamais silencieuses.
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

const expectations = (
  JSON.parse(readFileSync(join(FIXTURES, 'expectations.json'), 'utf8')) as {
    fixtures: Expectation[];
  }
).fixtures;

const contacts = JSON.parse(
  readFileSync(join(FIXTURES, 'context/contacts.json'), 'utf8'),
) as {
  knownContacts: AnalysisContext['knownContacts'];
  knownSenderDomains: AnalysisContext['knownSenderDomains'];
  userAccount: { address: string; domain: string };
};

const CONTEXT: AnalysisContext = {
  userAddress: contacts.userAccount.address,
  userDomain: contacts.userAccount.domain,
  knownContacts: contacts.knownContacts,
  knownSenderDomains: contacts.knownSenderDomains,
  excludedAddresses: [],
  excludedDomains: [],
};

function readRaw(file: string): ArrayBuffer {
  const buffer = readFileSync(join(FIXTURES, file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

async function run(file: string) {
  const email = await parseEmail(readRaw(file));
  return analyzeEmail(email, CONTEXT);
}

const rank = (level: string): number => RISK_LEVELS.indexOf(level as RiskLevel);
const implemented = (ids: string[]): string[] => ids.filter((id) => RULE_IDS.has(id));
const fullyImplemented = (expectation: Expectation): boolean =>
  expectation.expectedRules.every((id) => RULE_IDS.has(id));

const malicious = expectations.filter((f) => f.file.startsWith('malicious/'));
const legitimate = expectations.filter((f) => f.file.startsWith('legitimate/'));

describe('moteur — aucune règle ne plante', () => {
  it.each(expectations)('$file', async (expectation) => {
    const outcome = await run(expectation.file);
    expect(outcome.failedRules).toEqual([]);
  });
});

describe('moteur — critère bloquant 1 : les règles attendues se déclenchent', () => {
  /**
   * Restreint aux fixtures dont **toutes** les attentes sont implémentées.
   *
   * Une fixture ciblant une règle de phase 4 attend souvent, en plus, des règles A/B/C qui ne
   * peuvent pas se déclencher avant que la phase 4 n'existe : `h1-mixed-script-token` attend `A1`
   * sur « PаyPаl » écrit en cyrillique, ce qui suppose le squelette UTS #39. Exiger ces règles
   * maintenant reviendrait à tordre A/B/C pour compenser l'absence de H.
   */
  const measurable = malicious.filter(fullyImplemented);

  it.each(measurable)('$file', async (expectation) => {
    const outcome = await run(expectation.file);
    const fired = outcome.findings.map((finding) => finding.ruleId);
    for (const ruleId of implemented(expectation.expectedRules)) {
      expect(fired, `${expectation.file} attend ${ruleId}`).toContain(ruleId);
    }
  });

  // La règle primaire est le cœur de la fixture : dès qu'elle est implémentée, elle doit tirer,
  // même si la fixture attend par ailleurs des règles des phases suivantes.
  const withImplementedPrimary = malicious.filter(
    (f) => f.primaryRule !== null && RULE_IDS.has(f.primaryRule) && !fullyImplemented(f),
  );

  it.each(withImplementedPrimary)('$file déclenche au moins sa règle primaire', async (expectation) => {
    const outcome = await run(expectation.file);
    expect(outcome.findings.map((finding) => finding.ruleId)).toContain(expectation.primaryRule);
  });

  it('signale les fixtures dont les attentes dépendent des phases suivantes', () => {
    const deferred = malicious.filter((f) => !fullyImplemented(f));
    // Pas de plafond silencieux : la couverture reportée est affichée, pas masquée.
    console.info(
      `[phase 2] ${deferred.length} fixture(s) sur ${malicious.length} attendent aussi des règles D/E/F/G/H :\n  ` +
        deferred.map((f) => f.file.replace('malicious/', '')).join('\n  '),
    );
    expect(deferred.length).toBeLessThan(malicious.length);
  });
});

describe('moteur — critère bloquant 2 : anti-faux-positifs', () => {
  /**
   * Les attentes du corpus légitime, vérifiées elles aussi.
   *
   * Elles ne l'étaient pas : seules les règles *interdites* et le plafond de niveau l'étaient. Un
   * signal qui cessait d'apparaître sur une fixture légitime passait donc inaperçu — cinq d'entre
   * elles déclaraient `A4` longtemps après que la règle eut cessé de s'y déclencher. Ce n'est pas
   * un détail de tenue de registre : `expectedRules` documente ce que le moteur voit d'un message
   * ordinaire, et un corpus qui décrit un moteur qui n'existe plus ne protège de rien.
   */
  it.each(legitimate.filter((f) => f.expectedRules.length > 0))(
    '$file déclenche les signaux attendus',
    async (expectation) => {
      const outcome = await run(expectation.file);
      const fired = outcome.findings.map((finding) => finding.ruleId);
      for (const ruleId of implemented(expectation.expectedRules)) {
        expect(fired, `${expectation.file} attend ${ruleId}`).toContain(ruleId);
      }
    },
  );

  it.each(legitimate)('$file ne déclenche aucune règle interdite', async (expectation) => {
    const outcome = await run(expectation.file);
    const fired = outcome.findings.map((finding) => finding.ruleId);
    for (const ruleId of expectation.forbiddenRules) {
      expect(fired, `${expectation.file} interdit ${ruleId}`).not.toContain(ruleId);
    }
  });

  it.each(legitimate)('$file reste sous le seuil suspect', async (expectation) => {
    const outcome = await run(expectation.file);
    const ceiling = expectation.expectedLevel.max ?? 'prudence';
    expect(
      rank(outcome.level),
      `${expectation.file} : niveau ${outcome.level} (score ${outcome.score}), plafond ${ceiling} · ` +
        outcome.findings.map((finding) => finding.ruleId).join(','),
    ).toBeLessThanOrEqual(rank(ceiling));
  });
});

describe('moteur — niveaux de risque des fixtures malveillantes', () => {
  const measurable = malicious.filter(fullyImplemented);

  it.each(measurable)('$file atteint le niveau attendu', async (expectation) => {
    const outcome = await run(expectation.file);
    const { min, max } = expectation.expectedLevel;

    if (min !== undefined) {
      expect(
        rank(outcome.level),
        `${expectation.file} : ${outcome.level} (score ${outcome.score}) < ${min} · ` +
          outcome.findings.map((finding) => finding.ruleId).join(','),
      ).toBeGreaterThanOrEqual(rank(min));
    }
    if (max !== undefined) {
      expect(
        rank(outcome.level),
        `${expectation.file} : ${outcome.level} (score ${outcome.score}) > ${max} · ` +
          outcome.findings.map((finding) => finding.ruleId).join(','),
      ).toBeLessThanOrEqual(rank(max));
    }
  });
});

describe('moteur — chaque signal est affichable', () => {
  it.each(malicious)('$file produit des preuves, pas des verdicts', async (expectation) => {
    const outcome = await run(expectation.file);
    for (const finding of outcome.findings) {
      // §8 : le panneau montre les valeurs réelles. Un signal sans preuve n'explique rien.
      expect(finding.evidence.length, `${finding.ruleId} sans preuve`).toBeGreaterThan(0);
      for (const evidence of finding.evidence) {
        expect(evidence.value.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('moteur — exclusion utilisateur', () => {
  it('arrête l’analyse pour un expéditeur marqué légitime', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a1-display-name-brand.eml'));
    const excluded = analyzeEmail(email, {
      ...CONTEXT,
      excludedAddresses: [email.from?.address ?? ''],
    });
    expect(excluded.findings).toEqual([]);
    expect(excluded.level).toBe('aucun');
  });
});

/**
 * Le trou que la phase 4 a laissé ouvert, refermé par un test.
 *
 * Huit règles — `D6`, `E4`, `E7`, `E9`, `F5`, `G3`, `G4`, `G5` — étaient implémentées, testées
 * « ne plante pas », et ne se déclenchaient nulle part : aucune fixture ne les appelait. Deux
 * d'entre elles étaient fausses, et personne ne pouvait le voir. Une règle qu'aucun message ne
 * déclenche n'est pas une règle prudente, c'est une règle non vérifiée.
 */
describe('moteur — couverture du registre', () => {
  it('déclenche chaque règle implémentée sur au moins une fixture', async () => {
    const fired = new Set<string>();
    for (const expectation of expectations) {
      const outcome = await run(expectation.file);
      for (const finding of outcome.findings) fired.add(finding.ruleId);
    }

    const never = [...RULE_IDS].filter((id) => !fired.has(id)).sort();
    expect(never, `règles sans aucune fixture qui les déclenche : ${never.join(', ')}`).toEqual([]);
  });
});

describe('catalogue', () => {
  it('déclare toutes les règles implémentées', () => {
    const declared = new Set(
      CATALOG.filter((entry) => entry.status === 'implemented').map((entry) => entry.id),
    );
    expect([...RULE_IDS].filter((id) => !declared.has(id))).toEqual([]);
    expect([...declared].filter((id) => !RULE_IDS.has(id))).toEqual([]);
  });
});
