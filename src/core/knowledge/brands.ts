import { CONFUSABLES } from './generated/confusables';
import { registrableDomainOf } from './registrable-domain';

/**
 * Catalogue des marques.
 *
 * Sert trois usages distincts, et c'est pour ça qu'il porte à la fois des libellés et des domaines :
 *
 * - `A1` cherche un libellé de marque dans le nom affiché, absent du domaine réel ;
 * - `C1` compare un domaine de lien aux domaines connus, à faible distance d'édition ;
 * - `C3` cherche un domaine de marque placé en sous-domaine ou dans le chemin ;
 * - `B3` fait de l'échec DMARC une règle couperet quand le `From` prétend être une marque.
 *
 * Liste volontairement courte et française. Une liste longue augmente mécaniquement les faux
 * positifs de `C1` : chaque marque ajoutée est un nouveau centre autour duquel des domaines
 * légitimes sans rapport tombent dans le rayon de la distance d'édition.
 */

export type Brand = {
  /** Identifiant stable, affiché dans les preuves. */
  name: string;
  /** Domaines enregistrables légitimes de la marque. */
  domains: string[];
  /** Formes rencontrées dans un nom affiché, en minuscules et sans accents. */
  aliases: string[];
};

export const BRANDS: readonly Brand[] = [
  { name: 'PayPal', domains: ['paypal.com', 'paypal.fr'], aliases: ['paypal'] },
  {
    name: 'Microsoft',
    domains: ['microsoft.com', 'office365.com', 'outlook.com', 'live.com'],
    aliases: ['microsoft', 'microsoft 365', 'office 365', 'm365', 'outlook'],
  },
  { name: 'Apple', domains: ['apple.com', 'icloud.com'], aliases: ['apple', 'icloud'] },
  {
    name: 'Google',
    // `c.gle` et `goo.gl` sont les domaines courts que Google emploie dans ses propres
    // notifications : sans eux, `C5` signale un lien de Google Maps comme menant « chez quelqu'un
    // d'autre ». Un organisme écrit rarement depuis un seul domaine.
    domains: ['google.com', 'gmail.com', 'c.gle', 'goo.gl'],
    aliases: ['google', 'gmail'],
  },
  { name: 'Amazon', domains: ['amazon.fr', 'amazon.com'], aliases: ['amazon'] },
  /**
   * Stripe encaisse pour une part considérable du commerce en ligne, et signe ses reçus depuis ses
   * propres domaines : un message d'Anthropic renvoie vers `pay.stripe.com`, un message de
   * n'importe quel éditeur de logiciel aussi. Sans entrée au catalogue, `C5` traite chacun de ces
   * reçus comme un lien menant « chez quelqu'un d'autre ».
   *
   * C'est par ailleurs une marque massivement imitée — la fausse facture avec son bouton de
   * paiement est un gabarit courant — donc `C1`, `C3` et `B3` y gagnent aussi.
   */
  { name: 'Stripe', domains: ['stripe.com'], aliases: ['stripe'] },
  { name: 'Netflix', domains: ['netflix.com'], aliases: ['netflix'] },
  { name: 'LinkedIn', domains: ['linkedin.com'], aliases: ['linkedin'] },
  { name: 'GitHub', domains: ['github.com'], aliases: ['github'] },
  /**
   * Réseaux sociaux — présents pour deux raisons distinctes.
   *
   * Ce sont de vraies cibles d'hameçonnage : « votre compte Instagram va être supprimé » est un
   * gabarit courant. Mais ils entrent surtout ici parce que leur *absence* coûtait cher : presque
   * tout pied de page institutionnel ou commercial renvoie vers ces profils, et `C5` comptait
   * chacun comme une « destination sans rapport avec l'expéditeur ». Un courrier de la DGFiP
   * sortait en `Danger` sur ses seuls liens de pied de page.
   *
   * Alias volontairement restreints au nom historique : `x` seul, en alias, déclencherait `A1`
   * sur tout nom affiché contenant la lettre.
   */
  { name: 'X', domains: ['x.com', 'twitter.com'], aliases: ['twitter'] },
  { name: 'Facebook', domains: ['facebook.com', 'fb.com'], aliases: ['facebook'] },
  { name: 'Instagram', domains: ['instagram.com'], aliases: ['instagram'] },
  { name: 'TikTok', domains: ['tiktok.com'], aliases: ['tiktok'] },
  { name: 'YouTube', domains: ['youtube.com', 'youtu.be'], aliases: ['youtube'] },
  {
    name: 'La Poste',
    domains: ['laposte.fr', 'laposte.net', 'colissimo.fr'],
    aliases: ['la poste', 'laposte', 'colissimo'],
  },
  {
    name: 'Impôts',
    domains: ['impots.gouv.fr', 'dgfip.finances.gouv.fr'],
    aliases: [
      'impots',
      'impots.gouv.fr',
      'dgfip',
      'direction generale des finances',
      // Volontairement absent : « administration fiscale ». Trop générique — il désigne
      // l'institution, pas une marque, et le porter ferait déclencher A1 sur toute correspondance
      // administrative légitime. Voir tests/fixtures/legitimate/admin-fiscal-legit.eml.
    ],
  },
  { name: 'Ameli', domains: ['ameli.fr'], aliases: ['ameli', 'assurance maladie'] },
  { name: 'CAF', domains: ['caf.fr'], aliases: ['caf', 'allocations familiales'] },
  { name: 'ANTS', domains: ['ants.gouv.fr'], aliases: ['ants', 'carte grise'] },
  { name: 'Orange', domains: ['orange.fr'], aliases: ['orange'] },
  { name: 'SFR', domains: ['sfr.fr'], aliases: ['sfr'] },
  { name: 'Free', domains: ['free.fr'], aliases: ['free mobile'] },
  { name: 'EDF', domains: ['edf.fr'], aliases: ['edf'] },
  { name: 'Chronopost', domains: ['chronopost.fr'], aliases: ['chronopost'] },
  { name: 'DHL', domains: ['dhl.com', 'dhl.fr'], aliases: ['dhl'] },
  { name: 'Banque Méridien', domains: ['banque-meridien.fr'], aliases: ['banque meridien'] },
];

/**
 * Minuscules, sans accents, ponctuation réduite à des espaces — **et homoglyphes ramenés à leur
 * prototype**.
 *
 * Sans ce dernier point, « PаyPаl » écrit avec des `а` cyrilliques se réduit à « p yp l » et aucune
 * marque n'y est reconnue : `A1` ne voit la marque que lorsque l'attaquant l'écrit honnêtement.
 * C'est le passage par la table UTS #39 qui rend la règle utile contre les substitutions, et il ne
 * coûte rien aux noms écrits en ASCII.
 */
export function normalizeLabel(text: string): string {
  let mapped = '';
  for (const character of text) mapped += CONFUSABLES.get(character) ?? character;

  return mapped
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Index par domaine, sous les deux formes.
 *
 * Le catalogue cite parfois un hôte complet — `dgfip.finances.gouv.fr` — parce que c'est ainsi que
 * l'organisme écrit. Les règles, elles, raisonnent sur le domaine enregistrable. Sans les deux
 * entrées, `A1` comparait `finances.gouv.fr` à `dgfip.finances.gouv.fr`, ne trouvait pas
 * l'égalité, et signalait la Direction générale des Finances publiques comme usurpant son propre
 * nom. Trouvé par la campagne anti-faux-positifs de la phase 6.
 */
const DOMAIN_INDEX = new Map<string, Brand>();
for (const brand of BRANDS) {
  for (const domain of brand.domains) {
    DOMAIN_INDEX.set(domain.toLowerCase(), brand);
    DOMAIN_INDEX.set(registrableDomainOf(domain), brand);
  }
}

export function brandByDomain(registrableDomain: string): Brand | null {
  return DOMAIN_INDEX.get(registrableDomain.toLowerCase()) ?? null;
}

/**
 * Deux domaines appartiennent-ils au même organisme ?
 *
 * Une administration ou un grand groupe écrit depuis un domaine et renvoie vers un autre, tous
 * deux officiels : `dgfip.finances.gouv.fr` vers `impots.gouv.fr`. Ce n'est pas un lien étranger,
 * et le traiter comme tel signale précisément les organismes que le catalogue existe pour protéger.
 */
export function sameBrand(a: string, b: string): boolean {
  const brandA = brandByDomain(a);
  return brandA !== null && brandA === brandByDomain(b);
}

/** Toutes les marques citées dans un texte libre — nom affiché, sujet. */
export function brandsMentionedIn(text: string): Brand[] {
  const normalized = ` ${normalizeLabel(text)} `;
  return BRANDS.filter((brand) =>
    brand.aliases.some((alias) => normalized.includes(` ${normalizeLabel(alias)} `)),
  );
}

export const BRAND_DOMAINS: readonly string[] = BRANDS.flatMap((brand) => brand.domains);
