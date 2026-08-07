import type { RuleCategory, Severity, Surface } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import type { LexiconEntry } from '../../knowledge/lexicons/fr';
import { lexicalTextOfEmail, matchLexicon } from '../../knowledge/lexicons/match';
import { makeFinding } from '../make-finding';

/**
 * Fabrique des règles lexicales de la catégorie E.
 *
 * Chaque règle reste dans son fichier, avec son lexique, son seuil et son texte — le principe
 * « une règle = un fichier » est respecté. Ce qu'elles partagent, c'est le **mécanisme** : normaliser
 * une fois, chercher, exiger un total minimal.
 *
 * Le seuil est ce qui applique la règle d'or du §6 : *un seul mot-clé ne déclenche jamais un signal
 * fort*. Un lexique dont chaque entrée pèse 2 ou 3 avec un seuil à 5 exige mécaniquement une
 * combinaison — « urgent » seul ne passe pas, « urgent » avec un délai imposé passe.
 *
 * L'invariant `threshold > max(poids du lexique)` n'est pas une convention de rédaction : il est
 * vérifié par `tests/lexical-invariant.test.ts`. Voir ADR 008 — il a été enfreint par les neuf
 * règles de la catégorie E, et `E5` déclenchait `Danger` sur tout courrier de double
 * authentification légitime.
 */
export type LexicalRule = Rule & {
  /** Exposé pour que l'invariant du seuil soit vérifiable de l'extérieur, pas seulement documenté. */
  lexical: {
    lexicon: readonly LexiconEntry[];
    threshold: number;
    singleHitIsEnough: boolean;
  };
};

export function makeLexicalRule(options: {
  id: string;
  weight: number;
  severity: Severity;
  lexicon: readonly LexiconEntry[];
  /** Total minimal exigé. Toujours supérieur au poids de l'entrée la plus lourde du lexique. */
  threshold: number;
  surface?: Surface;
  /** Force le niveau `danger` a elle seule. Reserve aux combines sans equivalent legitime. */
  isCritical?: boolean;
  /**
   * Lève l'invariant du seuil : une seule entrée suffit à déclencher la règle.
   *
   * **Une seule règle y a droit, `E5`, et à une condition qui se vérifie en relisant le lexique :
   * aucune de ses entrées n'est un mot-clé.** Chaque motif y décrit une construction complète —
   * un verbe de transmission *et* le mot « code » — dont il n'existe aucune version légitime. Un
   * lexique qui contiendrait la simple mention d'un code n'a pas le droit à cette dérogation :
   * c'est précisément ce qui produisait le faux positif corrigé par l'ADR 008.
   */
  singleHitIsEnough?: boolean;
}): LexicalRule {
  const category: RuleCategory = 'e-social';

  return {
    id: options.id,
    category,
    weight: options.weight,
    defaultSeverity: options.severity,
    lexical: {
      lexicon: options.lexicon,
      threshold: options.threshold,
      singleHitIsEnough: options.singleHitIsEnough === true,
    },

    detect(email) {
      // Normalisé une fois par message, pas une fois par règle : les neuf règles E lisent le même
      // texte, et le recalculer neuf fois coûtait 180 ms sur un corps de 100 ko.
      const text = lexicalTextOfEmail(email);
      const match = matchLexicon(text, options.lexicon);
      if (match.score < options.threshold) return [];

      return [
        makeFinding({
          ruleId: options.id,
          category,
          surface: options.surface ?? 'body',
          severity: options.severity,
          weight: options.weight,
          ...(options.isCritical === true ? { isCritical: true } : {}),
          evidence: [
            {
              label: 'Formulations relevées',
              value: match.hits.map((hit) => hit.label).join(' · '),
            },
            ...match.hits.slice(0, 3).map((hit) => ({
              label: 'Extrait du message',
              value: hit.excerpt,
            })),
          ],
        }),
      ];
    },
  };
}

/** Reconnaît les règles lexicales dans le registre, qui les expose comme de simples `Rule`. */
export function isLexicalRule(rule: Rule): rule is LexicalRule {
  return 'lexical' in rule;
}
