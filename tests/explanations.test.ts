import { describe, expect, it } from 'vitest';
import { EXPLANATIONS, explanationFor } from '../src/core/knowledge/explanations';
import { CATALOG, RULE_IDS } from '../src/core/rules/registry';

/**
 * Le contrat pédagogique du §8.
 *
 * Une règle sans explication produit un signal que personne ne comprend — exactement ce que le §1
 * reproche aux filtres existants. Ce test rend l'oubli impossible : ajouter une règle sans son
 * texte casse la suite.
 */

describe('textes pédagogiques', () => {
  it.each([...RULE_IDS])('%s a une explication', (ruleId) => {
    expect(explanationFor(ruleId), `${ruleId} n'a pas de texte pédagogique`).not.toBeNull();
  });

  it('n’explique aucune règle inexistante', () => {
    const catalogIds = new Set(CATALOG.map((entry) => entry.id));
    const orphans = Object.keys(EXPLANATIONS).filter((id) => !catalogIds.has(id));
    expect(orphans).toEqual([]);
  });

  it.each(Object.entries(EXPLANATIONS))('%s porte les quatre blocs', (_ruleId, explanation) => {
    for (const block of ['title', 'technique', 'goal', 'advice'] as const) {
      expect(explanation[block].length).toBeGreaterThan(20);
    }
  });

  it('ne promet jamais qu’un message est sûr', () => {
    // §2.2 : au mieux « aucun signal détecté ». Aucune formulation ne doit rassurer.
    const forbidden = /\b(sans risque|inoffensif|message s[ûu]r|vous pouvez faire confiance)\b/i;
    for (const [ruleId, explanation] of Object.entries(EXPLANATIONS)) {
      for (const block of Object.values(explanation)) {
        expect(forbidden.test(block), `${ruleId} rassure à tort`).toBe(false);
      }
    }
  });

  it('ne juge jamais la personne', () => {
    // §2.6 : on décrit une technique, jamais « vous avez failli vous faire avoir ».
    const blaming = /\b(vous avez failli|imprudent|na[ïi]f|erreur de votre part|vous auriez d[ûu])\b/i;
    for (const [ruleId, explanation] of Object.entries(EXPLANATIONS)) {
      for (const block of Object.values(explanation)) {
        expect(blaming.test(block), `${ruleId} met en cause l'utilisateur`).toBe(false);
      }
    }
  });

  it('donne un conseil actionnable, pas une généralité', () => {
    for (const [ruleId, explanation] of Object.entries(EXPLANATIONS)) {
      expect(explanation.advice.length, `${ruleId}`).toBeGreaterThan(30);
    }
  });
});
