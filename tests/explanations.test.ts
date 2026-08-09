import { describe, expect, it } from 'vitest';
import { EXPLANATIONS, explanationFor } from '../src/core/knowledge/explanations';
import type { Explanation } from '../src/core/knowledge/explanations';
import { LOCALES } from '../src/core/knowledge/locale';
import type { Locale } from '../src/core/knowledge/locale';
import { CATALOG, RULE_IDS } from '../src/core/rules/registry';

/**
 * Le contrat pédagogique du §8, dans les deux langues.
 *
 * Une règle sans explication produit un signal que personne ne comprend — exactement ce que le §1
 * reproche aux filtres existants. Une règle expliquée dans une seule langue produit le même signal
 * muet pour la moitié des lecteurs : la traduction n'est pas un supplément, elle fait partie du
 * contrat. Ces tests rendent les deux oublis impossibles.
 */

const BLOCKS = ['title', 'technique', 'goal', 'advice'] as const;

/** Les formulations interdites par le §2.2, par langue : aucune ne doit rassurer. */
const REASSURING: Readonly<Record<Locale, RegExp>> = {
  fr: /\b(sans risque|inoffensif|message s[ûu]r|vous pouvez faire confiance)\b/i,
  en: /\b(perfectly safe|harmless|this message is safe|you can trust this)\b/i,
};

/** Les formulations interdites par le §2.6 : on décrit une technique, jamais la personne. */
const BLAMING: Readonly<Record<Locale, RegExp>> = {
  fr: /\b(vous avez failli|imprudent|na[ïi]f|erreur de votre part|vous auriez d[ûu])\b/i,
  en: /\b(you almost fell|careless|na[ïi]ve|your mistake|you should have known)\b/i,
};

/**
 * L'emphase Markdown, `*ceci*` ou `**cela**`.
 *
 * Les accents graves ne sont pas visés : les fiches s'en servent pour citer un nom de fichier ou
 * une extension (`facture.pdf.exe`), et cette convention se lit très bien telle quelle. L'emphase,
 * elle, n'a aucune raison d'apparaître : elle ne signale rien une fois affichée en toutes lettres.
 */
const MARKUP = /\*\*[^*]+\*\*|\*[^*\n]+\*/;

const entriesOf = (locale: Locale): Array<[string, Explanation]> =>
  Object.entries(EXPLANATIONS[locale]);

describe.each(LOCALES)('textes pédagogiques — %s', (locale) => {
  it.each([...RULE_IDS])('%s a une explication', (ruleId) => {
    const explanation = EXPLANATIONS[locale][ruleId];
    expect(explanation, `${ruleId} n'a pas de texte pédagogique en ${locale}`).toBeDefined();
  });

  it('n’explique aucune règle inexistante', () => {
    const catalogIds = new Set(CATALOG.map((entry) => entry.id));
    const orphans = Object.keys(EXPLANATIONS[locale]).filter((id) => !catalogIds.has(id));
    expect(orphans).toEqual([]);
  });

  it.each(entriesOf(locale))('%s porte les quatre blocs', (_ruleId, explanation) => {
    for (const block of BLOCKS) {
      expect(explanation[block].length).toBeGreaterThan(20);
    }
  });

  it('ne promet jamais qu’un message est sûr', () => {
    for (const [ruleId, explanation] of entriesOf(locale)) {
      for (const block of BLOCKS) {
        expect(REASSURING[locale].test(explanation[block]), `${ruleId} rassure à tort`).toBe(false);
      }
    }
  });

  it('ne juge jamais la personne', () => {
    for (const [ruleId, explanation] of entriesOf(locale)) {
      for (const block of BLOCKS) {
        expect(
          BLAMING[locale].test(explanation[block]),
          `${ruleId} met en cause l'utilisateur`,
        ).toBe(false);
      }
    }
  });

  it('donne un conseil actionnable, pas une généralité', () => {
    for (const [ruleId, explanation] of entriesOf(locale)) {
      expect(explanation.advice.length, `${ruleId}`).toBeGreaterThan(30);
    }
  });

  it('n’écrit aucun balisage', () => {
    // Les fiches sont rendues en texte nu, dans le volet comme dans le glossaire. Un `**gras**`
    // laissé dans une chaîne s'affiche donc tel quel — y compris sur les captures de la fiche du
    // store, où il se lit comme un défaut du produit.
    for (const [ruleId, explanation] of entriesOf(locale)) {
      for (const block of BLOCKS) {
        expect(MARKUP.test(explanation[block]), `${ruleId} contient du balisage`).toBe(false);
      }
    }
  });
});

describe('parité entre les langues', () => {
  it('couvre exactement les mêmes règles', () => {
    const fr = Object.keys(EXPLANATIONS.fr).sort();
    const en = Object.keys(EXPLANATIONS.en).sort();
    expect(en, 'le catalogue anglais ne couvre pas les mêmes règles').toEqual(fr);
  });

  it('ne recopie pas le français en anglais', () => {
    // Une traduction oubliée passerait tous les tests précédents : elle est complète et bien
    // formée, simplement pas traduite. Comparer les chaînes est le seul moyen de la voir.
    const untranslated = Object.keys(EXPLANATIONS.fr).filter((ruleId) =>
      BLOCKS.some((block) => {
        const fr = EXPLANATIONS.fr[ruleId]?.[block];
        return fr !== undefined && fr === EXPLANATIONS.en[ruleId]?.[block];
      }),
    );
    expect(untranslated).toEqual([]);
  });

  it('conserve les libellés du catalogue dans les deux langues', () => {
    const incomplete = CATALOG.filter(
      (entry) => entry.label.fr.length === 0 || entry.label.en.length === 0,
    ).map((entry) => entry.id);
    expect(incomplete).toEqual([]);
  });
});

describe('explanationFor', () => {
  it('rend la fiche dans la langue demandée', () => {
    expect(explanationFor('A1', 'fr')).toBe(EXPLANATIONS.fr['A1']);
    expect(explanationFor('A1', 'en')).toBe(EXPLANATIONS.en['A1']);
  });

  it('retombe sur le français plutôt que de ne rien afficher', () => {
    // Le français est la langue de référence : si une fiche anglaise venait à manquer, mieux vaut
    // un texte dans l'autre langue qu'un signal sans explication (§1).
    expect(explanationFor('A1')).toBe(EXPLANATIONS.fr['A1']);
  });

  it('rend null pour une règle inconnue', () => {
    expect(explanationFor('Z9', 'en')).toBeNull();
  });
});
