/**
 * Distance de Damerau-Levenshtein, avec un seuil proportionnel à la longueur.
 *
 * Le §6 propose un seuil fixe de 2. L'ADR 003 l'a jugé trop laxiste : sur une marque de cinq
 * lettres, deux modifications autorisées font entrer dans le rayon des domaines légitimes sans
 * aucun rapport. Le seuil est donc proportionnel — une seule modification jusqu'à six caractères,
 * deux au-delà.
 *
 * La transposition compte pour une modification, et c'est ce qui distingue Damerau de Levenshtein :
 * `amazno.fr` est à une transposition d'`amazon.fr`, une faute de frappe qu'un attaquant exploite
 * précisément parce que l'œil ne la voit pas.
 */

export function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i += 1) rows.push(new Array<number>(b.length + 1).fill(0));

  for (let i = 0; i <= a.length; i += 1) (rows[i] as number[])[0] = i;
  for (let j = 0; j <= b.length; j += 1) (rows[0] as number[])[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const row = rows[i] as number[];
      const previous = rows[i - 1] as number[];

      row[j] = Math.min(
        (previous[j] as number) + 1,
        (row[j - 1] as number) + 1,
        (previous[j - 1] as number) + cost,
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        const transposed = (rows[i - 2] as number[])[j - 2] as number;
        row[j] = Math.min(row[j] as number, transposed + cost);
      }
    }
  }

  return (rows[a.length] as number[])[b.length] as number;
}

/** Une modification jusqu'à six caractères, deux au-delà. */
export function lookalikeThreshold(reference: string): number {
  return reference.length <= 6 ? 1 : 2;
}

/**
 * En dessous de quatre caractères, la distance d'édition ne mesure plus rien.
 *
 * Une modification sur un mot de trois lettres en réécrit le tiers, sur un mot d'une lettre la
 * totalité : ce n'est plus une faute de frappe qui trompe l'œil, c'est un autre mot. Le catalogue
 * contient des domaines à label très court — `c.gle` pour Google, `edf.fr`, `sfr.fr` — et chacun
 * devient sinon le centre d'un rayon qui contient des milliers de domaines sans rapport.
 * C'est ainsi que `x.com` a été signalé comme imitant `c.gle` : `x` et `c` sont à distance 1.
 *
 * Ce que cela coûte : les sosies par faute de frappe de `edf.fr`, `sfr.fr`, `caf.fr`, `dhl.com`
 * ne sont plus détectés par `C1`. C'est le bon côté du compromis — un label de trois lettres a
 * trop de voisins légitimes pour que la distance d'édition y sépare quoi que ce soit. La marque
 * écrite en toutes lettres dans un domaine composé (`edf-facture-impayee.icu`) reste couverte,
 * elle passe par la recherche du nom comme mot du label.
 */
const MIN_COMPARABLE_LENGTH = 4;

export function isLookalike(candidate: string, reference: string): boolean {
  if (candidate === reference) return false;
  if (candidate.length < MIN_COMPARABLE_LENGTH || reference.length < MIN_COMPARABLE_LENGTH) {
    return false;
  }
  // Deux chaînes de longueurs très différentes ne se confondent pas à l'œil.
  if (Math.abs(candidate.length - reference.length) > lookalikeThreshold(reference)) return false;
  return damerauLevenshtein(candidate, reference) <= lookalikeThreshold(reference);
}
