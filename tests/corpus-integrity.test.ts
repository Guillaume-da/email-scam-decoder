import { createHash } from 'node:crypto';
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

/**
 * Les treize fixtures dérivées de courrier réel, épinglées par empreinte.
 *
 * Pourquoi une empreinte et pas un motif : l'anonymisation conserve longueur, classes de caractères
 * et séparateurs — plusieurs règles raisonnent sur la forme. Un jeton masqué a donc exactement
 * l'allure d'un jeton vivant, et aucune expression régulière ne peut les séparer. Seule l'identité
 * exacte du contenu approuvé est vérifiable.
 *
 * Ce que ce test empêche, précisément : `d1774ab` voulait réparer deux lignes de sujet abîmées par
 * une passe de masquage trop gourmande, et a restauré quatre de ces fichiers dans leur état
 * d'avant masquage — annulant l'anonymisation sans que rien ne le signale. Un `git revert` ou un
 * `git checkout <ancien-commit> -- <fixture>` est indolore sur une fixture synthétique et grave
 * ici ; la différence n'est visible nulle part ailleurs.
 *
 * **Si ce test échoue**, ne pas mettre l'empreinte à jour pour le faire passer. Relire le contenu
 * du fichier, vérifier qu'aucun lien signé par destinataire, identifiant de remise, enveloppe VERP
 * ni donnée de facturation n'est revenu — la liste complète est dans `tests/fixtures/README.md` —
 * et ne réécrire l'empreinte qu'une fois cette relecture faite.
 */
const REAL_MAIL_DIGESTS: Readonly<Record<string, string>> = {
  'legitimate/association-adherents.eml':
    '7f3db54d700bcae68108f8177206aa134551ac4ed4ebd4a73c0ecdae3aee34b7',
  'legitimate/assurance-remboursement.eml':
    '8040383579442f1fa3117c0bcabdc543b5dbde409dac6cee797402169bd04d79',
  'legitimate/assureur-mention-legale-orias.eml':
    'c4b573cfb55fa7a3491813082e572be340cd136d02db42352b9d6311b487983f',
  'legitimate/dgfip-correction-declaration.eml':
    'd1c0f983c88b260c5a2e5f4677602064a478f12d2d52200d9135cee6ea5e27f0',
  'legitimate/github-security-alert.eml':
    'a2b526af2608313772a98f95b4700bd7183dc856fc5e221d97de17ee8eecc052',
  'legitimate/impots-echeance.eml':
    'eef4f54f38e7c187285ccc219d581d45dd5b1b3671b6d76b610374d2dc71a11c',
  'legitimate/newsletter-banque-images.eml':
    'b3e6c77312d0eac11a0c56ac6aa2f6aaa0544cb6e2ed7bfb898d307d826ce681',
  'legitimate/newsletter-brevo.eml':
    '3250fd2a3166fe2e9624b3b790d4292002b69e6f41bde20df80501a25234e9e4',
  'legitimate/notification-google-maps.eml':
    '1b2bee4e12f614af13ff9a1ad9a1666911ee7c91faf2d523ca60443d32f2c859',
  'legitimate/notification-google-preheader.eml':
    '116593088ca837c2d5e5e34bac7adf216deb3e59e04847079e3e395fe5833353',
  'legitimate/rh-note-de-frais.eml':
    'c927abb28d7f32ba46cf13d67e164f22610995ccbf1f46337c83c8a8be376dbc',
  'legitimate/stripe-recu-anthropic.eml':
    '2793e872020e724d8d312a977fe6b786aeb4371e342ddf8c45cb4bec2f205021',
  'legitimate/transporteur-dedouanement.eml':
    '2dd5f664ff649a6b81d56d27a1372eb76bc1c5c0d4f561e918a1a4299f6b3cf9',
};

describe('corpus — anonymisation des fixtures tirées du réel', () => {
  it.each(Object.entries(REAL_MAIL_DIGESTS))('%s garde son contenu approuvé', (file, digest) => {
    const bytes = readFileSync(join(FIXTURES, file));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(digest);
  });

  it('épingle toutes les fixtures tirées du réel, et elles seules', () => {
    // Une fixture réelle ajoutée sans empreinte ne serait couverte par rien. Le lien est ténu tant
    // qu'il repose sur la mémoire : cette liste doit rester celle des ADR 012 à 015.
    const pinned = Object.keys(REAL_MAIL_DIGESTS);
    expect(pinned.filter((file) => !onDisk.includes(file))).toEqual([]);
  });
});
