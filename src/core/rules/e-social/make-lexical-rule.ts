import type { RuleCategory, Severity, Surface } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import type { LexiconEntry } from '../../knowledge/lexicons/fr';
import { lexicalTextOf, matchLexicon } from '../../knowledge/lexicons/match';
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
 */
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
}): Rule {
  const category: RuleCategory = 'e-social';

  return {
    id: options.id,
    category,
    weight: options.weight,
    defaultSeverity: options.severity,

    detect(email) {
      const text = lexicalTextOf(email.subject, email.bodyText);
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
