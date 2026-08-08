import type { RuleCategory } from '../../types/finding';
import type { Locale } from '../knowledge/locale';

/** Un texte court dans les deux langues. Le §8 impose FR/EN dès le départ. */
export type Localized = Readonly<Record<Locale, string>>;

/**
 * Catalogue des identifiants de règles — tout le §6 plus la catégorie H de l'addendum.
 *
 * Distinct du registre : le catalogue liste ce qui **existe comme identifiant**, le registre ce qui
 * est **implémenté**. La séparation permet à `expectations.json` de citer des règles des phases 4 à
 * venir sans que le test d'intégrité ne les prenne pour des fautes de frappe, tout en gardant la
 * garantie qui compte : une règle citée en `forbiddenRules` doit exister quelque part, faute de
 * quoi le test passe par accident.
 */

export type RuleStatus = 'implemented' | 'planned' | 'dropped';

export type CatalogEntry = {
  id: string;
  category: RuleCategory;
  status: RuleStatus;
  /** Une phrase, sans jargon. Reprise telle quelle par le glossaire (§8). */
  label: Localized;
};

/**
 * Intitulés des huit catégories, pour le glossaire.
 *
 * Ils vivent ici et non dans un composant : le §8 interdit les textes en dur dans l'interface, et
 * le glossaire doit pouvoir se relire dans les deux langues sans toucher au rendu.
 */
export const CATEGORY_LABELS: Readonly<Record<RuleCategory, Localized>> = {
  'a-identity': { fr: 'Usurpation de l’expéditeur', en: 'Sender impersonation' },
  'b-auth': { fr: 'Authentification technique', en: 'Technical authentication' },
  'c-links': { fr: 'Domaines et liens', en: 'Domains and links' },
  'd-attachments': { fr: 'Pièces jointes', en: 'Attachments' },
  'e-social': { fr: 'Ingénierie sociale', en: 'Social engineering' },
  'f-evasion': { fr: 'Évasion des filtres', en: 'Filter evasion' },
  'g-context': { fr: 'Contexte relationnel', en: 'Relational context' },
  'h-charset': { fr: 'Caractères trompeurs', en: 'Deceptive characters' },
};

/** Ce que le glossaire affiche à côté d'une règle non implémentée. */
export const STATUS_LABELS: Readonly<Record<RuleStatus, Localized>> = {
  implemented: { fr: 'active', en: 'active' },
  planned: { fr: 'prévue', en: 'planned' },
  dropped: { fr: 'écartée', en: 'dropped' },
};

export const CATALOG: readonly CatalogEntry[] = [
  // A — usurpation de l'expéditeur
  {
    id: 'A1',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Nom affiché trompeur', en: 'Deceptive display name' },
  },
  {
    id: 'A2',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Nom affiché = une autre adresse', en: 'Display name is another address' },
  },
  {
    id: 'A3',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Adresse de réponse divergente', en: 'Diverging reply address' },
  },
  {
    id: 'A4',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Enveloppe divergente', en: 'Diverging envelope' },
  },
  {
    id: 'A5',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Usurpation d’un contact connu', en: 'Impersonation of a known contact' },
  },
  {
    id: 'A6',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Usurpation de votre propre domaine', en: 'Impersonation of your own domain' },
  },
  {
    id: 'A7',
    category: 'a-identity',
    status: 'implemented',
    label: { fr: 'Identifiant de message incohérent', en: 'Inconsistent message identifier' },
  },

  // B — authentification technique
  {
    id: 'B1',
    category: 'b-auth',
    status: 'implemented',
    label: { fr: 'SPF en échec', en: 'SPF failure' },
  },
  {
    id: 'B2',
    category: 'b-auth',
    status: 'implemented',
    label: { fr: 'DKIM absent ou invalide', en: 'DKIM missing or invalid' },
  },
  {
    id: 'B3',
    category: 'b-auth',
    status: 'implemented',
    label: { fr: 'DMARC en échec', en: 'DMARC failure' },
  },
  {
    id: 'B4',
    category: 'b-auth',
    status: 'implemented',
    label: { fr: 'Chaîne de transmission incohérente', en: 'Inconsistent relay chain' },
  },
  {
    id: 'B5',
    category: 'b-auth',
    status: 'implemented',
    label: { fr: 'Signature non alignée', en: 'Unaligned signature' },
  },

  // C — domaines et liens
  {
    id: 'C1',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Domaine sosie', en: 'Lookalike domain' },
  },
  {
    id: 'C3',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Marque en sous-domaine ou en chemin', en: 'Brand in subdomain or path' },
  },
  {
    id: 'C4',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Texte du lien ≠ destination', en: 'Link text differs from destination' },
  },
  {
    id: 'C5',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Lien sans rapport avec l’expéditeur', en: 'Link unrelated to the sender' },
  },
  {
    id: 'C6',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Raccourcisseur d’URL', en: 'URL shortener' },
  },
  {
    id: 'C7',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Redirection ouverte', en: 'Open redirect' },
  },
  {
    id: 'C8',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Faux domaine avant l’arobase', en: 'Fake domain before the "@"' },
  },
  {
    id: 'C9',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Adresse IP en guise de domaine', en: 'IP address instead of a domain' },
  },
  {
    id: 'C10',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'TLD à risque', en: 'Risky TLD' },
  },
  {
    id: 'C11',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Lien non chiffré vers un formulaire', en: 'Unencrypted link to a form' },
  },
  {
    id: 'C12',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Lien data: ou javascript:', en: 'data: or javascript: link' },
  },
  {
    id: 'C13',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Page sur un hébergeur gratuit', en: 'Page on free hosting' },
  },
  {
    id: 'C14',
    category: 'c-links',
    status: 'planned',
    label: { fr: 'QR code dans une image', en: 'QR code in an image' },
  },
  {
    id: 'C15',
    category: 'c-links',
    status: 'implemented',
    label: { fr: 'Lien mailto: vers un tiers', en: 'mailto: link to a third party' },
  },

  // D — pièces jointes
  {
    id: 'D1',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Double extension', en: 'Double extension' },
  },
  {
    id: 'D3',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Exécutable ou script', en: 'Executable or script' },
  },
  {
    id: 'D4',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Document avec macros', en: 'Document with macros' },
  },
  {
    id: 'D5',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Pièce jointe HTML', en: 'HTML attachment' },
  },
  {
    id: 'D6',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Image disque', en: 'Disk image' },
  },
  {
    id: 'D7',
    category: 'd-attachments',
    status: 'implemented',
    label: { fr: 'Archive protégée par mot de passe', en: 'Password-protected archive' },
  },

  // E — ingénierie sociale
  {
    id: 'E1',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Urgence artificielle', en: 'Manufactured urgency' },
  },
  {
    id: 'E2',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Demande d’identifiants', en: 'Credential request' },
  },
  {
    id: 'E3',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Changement de coordonnées bancaires', en: 'Change of bank details' },
  },
  {
    id: 'E4',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Demande de cartes cadeaux', en: 'Gift card request' },
  },
  {
    id: 'E5',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Demande de code à usage unique', en: 'One-time code request' },
  },
  {
    id: 'E6',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Trop beau pour être vrai', en: 'Too good to be true' },
  },
  {
    id: 'E7',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Formule générique', en: 'Impersonal greeting' },
  },
  {
    id: 'E8',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Demande de confidentialité', en: 'Request for secrecy' },
  },
  {
    id: 'E9',
    category: 'e-social',
    status: 'implemented',
    label: { fr: 'Menace ou chantage', en: 'Threat or blackmail' },
  },
  // E10 « qualité de langue » : écartée de la v1, voir ADR 003. Reste au glossaire.
  {
    id: 'E10',
    category: 'e-social',
    status: 'dropped',
    label: { fr: 'Qualité de langue anormale', en: 'Unusual language quality' },
  },

  // F — évasion des filtres
  {
    id: 'F1',
    category: 'f-evasion',
    status: 'implemented',
    label: { fr: 'Texte invisible', en: 'Invisible text' },
  },
  {
    id: 'F4',
    category: 'f-evasion',
    status: 'implemented',
    label: { fr: 'Message tout en image', en: 'Image-only message' },
  },
  {
    id: 'F5',
    category: 'f-evasion',
    status: 'implemented',
    label: { fr: 'HTML obfusqué', en: 'Obfuscated HTML' },
  },
  {
    id: 'F6',
    category: 'f-evasion',
    status: 'implemented',
    label: { fr: 'Pixel espion', en: 'Tracking pixel' },
  },

  // G — contexte relationnel
  {
    id: 'G1',
    category: 'g-context',
    status: 'implemented',
    label: { fr: 'Premier contact', en: 'First contact' },
  },
  {
    id: 'G2',
    category: 'g-context',
    status: 'implemented',
    label: { fr: 'Détournement de fil', en: 'Thread hijacking' },
  },
  {
    id: 'G3',
    category: 'g-context',
    status: 'implemented',
    label: { fr: 'Marque jamais reçue de ce domaine', en: 'Brand never received from this domain' },
  },
  {
    id: 'G4',
    category: 'g-context',
    status: 'implemented',
    label: { fr: 'Infrastructure inhabituelle', en: 'Unusual infrastructure' },
  },
  {
    id: 'G5',
    category: 'g-context',
    status: 'implemented',
    label: { fr: 'Désinscription incohérente', en: 'Inconsistent unsubscribe link' },
  },

  // H — caractères trompeurs
  {
    id: 'H1',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Mélange d’alphabets dans un mot', en: 'Mixed alphabets within a word' },
  },
  {
    id: 'H2',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Sosie de marque par homoglyphes', en: 'Brand lookalike by homoglyphs' },
  },
  {
    id: 'H3',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Caractères invisibles', en: 'Invisible characters' },
  },
  {
    id: 'H4',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Inversion du sens de lecture', en: 'Reversed reading direction' },
  },
  {
    id: 'H5',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Caractères de tag', en: 'Tag characters' },
  },
  {
    id: 'H6',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Unicode décoratif', en: 'Decorative Unicode' },
  },
  {
    id: 'H7',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Domaine punycode', en: 'Punycode domain' },
  },
  {
    id: 'H8',
    category: 'h-charset',
    status: 'implemented',
    label: { fr: 'Empilement de diacritiques', en: 'Stacked diacritics' },
  },
];

export const CATALOG_IDS: ReadonlySet<string> = new Set(CATALOG.map((entry) => entry.id));

/**
 * Identifiants retirés au profit de la catégorie H. Toute réapparition est une régression.
 * Voir docs/adr/002-identifiants-categorie-h.md.
 */
export const RETIRED_RULE_IDS: ReadonlySet<string> = new Set(['C2', 'F2', 'F3', 'D2']);

export function catalogEntry(id: string): CatalogEntry | null {
  return CATALOG.find((entry) => entry.id === id) ?? null;
}
