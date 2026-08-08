import { describe, expect, it } from 'vitest';
import { damerauLevenshtein, isLookalike } from '../src/core/knowledge/edit-distance';

describe('damerauLevenshtein', () => {
  it('compte la transposition pour une seule modification', () => {
    // C'est ce qui sépare Damerau de Levenshtein, et c'est la faute de frappe la plus courante.
    expect(damerauLevenshtein('amazno', 'amazon')).toBe(1);
  });

  it('compte substitution, insertion et suppression', () => {
    expect(damerauLevenshtein('micros0ft', 'microsoft')).toBe(1);
    expect(damerauLevenshtein('paypall', 'paypal')).toBe(1);
    expect(damerauLevenshtein('payal', 'paypal')).toBe(1);
  });
});

describe('isLookalike', () => {
  it('reconnaît un sosie de marque', () => {
    expect(isLookalike('paypa1', 'paypal')).toBe(true);
    // `rn` pour `m` coûte deux modifications : le seuil ne les autorise qu'au-delà de six
    // caractères, donc la comparaison passe par le domaine entier, pas par le seul label.
    expect(isLookalike('arnazon.fr', 'amazon.fr')).toBe(true);
  });

  it('ne compare pas une chaîne à elle-même', () => {
    expect(isLookalike('paypal', 'paypal')).toBe(false);
  });

  it('refuse de comparer les labels de moins de quatre caractères', () => {
    /**
     * Le faux positif d'origine : `x.com`, lien officiel de la DGFiP vers son compte X, signalé
     * comme imitant `c.gle`, domaine court de Google. `x` et `c` sont bien à distance 1 — sur un
     * mot d'une lettre, cette distance ne veut rien dire.
     */
    expect(isLookalike('x', 'c')).toBe(false);
    expect(isLookalike('edt', 'edf')).toBe(false);
    expect(isLookalike('caf', 'car')).toBe(false);
  });

  it('reste actif dès quatre caractères', () => {
    expect(isLookalike('free', 'fret')).toBe(true);
  });

  it('écarte deux chaînes de longueurs trop différentes', () => {
    expect(isLookalike('paypal-securite-verification', 'paypal')).toBe(false);
  });
});
