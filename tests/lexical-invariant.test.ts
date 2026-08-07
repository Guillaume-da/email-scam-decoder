import { describe, expect, it } from 'vitest';
import { matchLexicon, normalizeForLexicalAnalysis } from '../src/core/knowledge/lexicons/match';
import { isLexicalRule } from '../src/core/rules/e-social/make-lexical-rule';
import { RULES } from '../src/core/rules/registry';
import type { LexicalRule } from '../src/core/rules/e-social/make-lexical-rule';

/**
 * L'invariant des règles lexicales, vérifié plutôt que documenté.
 *
 * Le §6 pose la règle d'or : *un seul mot-clé ne déclenche jamais un signal fort*. Elle était écrite
 * dans `make-lexical-rule.ts` et enfreinte par les neuf règles de la catégorie E — `E5` sortait en
 * `Danger` sur le courrier de double authentification de n'importe quelle banque. Une convention
 * qu'aucun test ne défend finit toujours par dériver ; celle-ci est désormais tenue par ce fichier.
 *
 * Voir docs/adr/008-calibrage-lexical-categorie-e.md.
 */

const lexicalRules: LexicalRule[] = RULES.filter(isLexicalRule);

const maxWeightOf = (rule: LexicalRule): number =>
  Math.max(...rule.lexical.lexicon.map((entry) => entry.weight));

describe('règles lexicales — le seuil exige une combinaison', () => {
  it('couvre les neuf règles de la catégorie E', () => {
    expect(lexicalRules.map((rule) => rule.id).sort()).toEqual([
      'E1',
      'E2',
      'E3',
      'E4',
      'E5',
      'E6',
      'E7',
      'E8',
      'E9',
    ]);
  });

  it.each(lexicalRules.filter((rule) => !rule.lexical.singleHitIsEnough))(
    '$id : aucune entrée du lexique ne franchit le seuil à elle seule',
    (rule) => {
      expect(
        rule.lexical.threshold,
        `${rule.id} : seuil ${rule.lexical.threshold}, entrée la plus lourde ${maxWeightOf(rule)}`,
      ).toBeGreaterThan(maxWeightOf(rule));
    },
  );

  /**
   * La dérogation de `E5`, bornée par un test plutôt que par la bonne volonté.
   *
   * Une règle qui se déclenche sur une entrée unique n'a le droit d'exister que si aucune de ses
   * entrées n'est un mot-clé. Chaque motif de `OTP` doit donc contenir **et** un verbe de
   * transmission **et** le mot « code » : c'est la construction complète qui n'a pas de version
   * légitime, pas le mot « code », qui est dans tous les courriers de 2FA du monde.
   */
  it('E5 est la seule dérogation, et son lexique ne contient que des demandes de transmission', () => {
    const derogations = lexicalRules.filter((rule) => rule.lexical.singleHitIsEnough);
    expect(derogations.map((rule) => rule.id)).toEqual(['E5']);

    const otp = derogations[0] as LexicalRule;
    for (const entry of otp.lexical.lexicon) {
      const source = entry.pattern.source;
      expect(source, `E5 : « ${entry.label} » ne cite pas le mot « code »`).toContain('code');
      expect(
        /communiquer|communiquez|transmett|envoy|renvoyez|partagez|parvenir|retour|repondez|besoin/.test(source),
        `E5 : « ${entry.label} » ne décrit aucune demande de transmission`,
      ).toBe(true);
    }
  });
});

describe('matchLexicon — un passage ne compte qu’une fois', () => {
  const lexicon = [
    { pattern: /\bconfirmez\s+votre\s+mot\s+de\s+passe\b/, weight: 4, label: 'demande explicite' },
    { pattern: /\bvotre\s+mot\s+de\s+passe\b/, weight: 3, label: 'possessif' },
    { pattern: /\bmot\s+de\s+passe\b/, weight: 2, label: 'mention' },
    { pattern: /\bsous\s+24h\b/, weight: 3, label: 'délai imposé' },
  ];

  it('ne retient que le motif le plus lourd quand plusieurs décrivent la même phrase', () => {
    const match = matchLexicon(normalizeForLexicalAnalysis('Confirmez votre mot de passe.'), lexicon);
    expect(match.score).toBe(4);
    expect(match.hits.map((hit) => hit.label)).toEqual(['demande explicite']);
  });

  it('additionne en revanche deux passages distincts', () => {
    const match = matchLexicon(
      normalizeForLexicalAnalysis('Confirmez votre mot de passe sous 24h.'),
      lexicon,
    );
    expect(match.score).toBe(7);
    expect(match.hits.map((hit) => hit.label)).toEqual(['demande explicite', 'délai imposé']);
  });
});

describe('E5 — la frontière entre annoncer un code et le réclamer', () => {
  const e5 = lexicalRules.find((rule) => rule.id === 'E5') as LexicalRule;
  const score = (text: string): number =>
    matchLexicon(normalizeForLexicalAnalysis(text), e5.lexical.lexicon).score;

  const legitimes = [
    'Votre code de verification est le 418 293.',
    'Ce code a usage unique expire dans 10 minutes.',
    'Saisissez le code recu par SMS sur la page de connexion.',
    'Ne communiquez ce code a personne, aucun conseiller ne vous le demandera.',
    'La double authentification est active sur votre compte.',
  ];

  const frauduleux = [
    'Communiquez-nous le code recu par SMS pour finaliser la verification.',
    'Merci de nous transmettre le code de securite affiche sur votre telephone.',
    'Repondez a ce message en indiquant le code a 6 chiffres.',
    'Envoyez-moi le code que vous venez de recevoir.',
  ];

  it.each(legitimes)('reste muette sur « %s »', (text) => {
    expect(score(text)).toBeLessThan(e5.lexical.threshold);
  });

  it.each(frauduleux)('se déclenche sur « %s »', (text) => {
    expect(score(text)).toBeGreaterThanOrEqual(e5.lexical.threshold);
  });
});
