import type { Surface } from '../../../types/finding';
import type { ParsedEmail } from '../../../types/parsed-email';
import { decodePunycodeHost, hasPunycodeLabel } from '../../knowledge/punycode';

/**
 * Les huit surfaces d'analyse du §H.3.
 *
 * « C'est l'erreur la plus fréquente des implémentations existantes » : ne regarder que les
 * domaines. Un nom affiché, un sujet, un texte d'ancre ou un nom de pièce jointe sont tout aussi
 * exploitables, et souvent plus, parce que personne ne les inspecte.
 *
 * **Ordre imposé** : décoder (punycode, RFC 2047, quoted-printable) → analyser → puis seulement
 * normaliser pour les autres règles. Une normalisation trop précoce efface la preuve. Le parseur a
 * déjà fait le décodage RFC 2047 et le jeu de caractères ; il reste le punycode, qui n'est décodé
 * nulle part ailleurs.
 */

export type SurfaceValue = {
  surface: Surface;
  /** Valeur décodée, prête à l'analyse. */
  value: string;
  /** D'où elle vient, pour la preuve affichée : « lien n°2 », « pièce jointe facture.pdf ». */
  origin: string;
  /** Forme d'origine quand elle diffère — le `xn--…` derrière un domaine décodé. */
  encoded?: string;
};

const EMAIL_IN_BODY = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function surfacesOf(email: ParsedEmail): SurfaceValue[] {
  const values: SurfaceValue[] = [];

  // 1 — domaine de l'expéditeur, après décodage punycode
  if (email.from !== null) {
    values.push(domainSurface('sender-domain', email.from.domain, 'expéditeur'));

    // 2 — nom affiché de l'expéditeur
    if (email.from.display !== null) {
      values.push({
        surface: 'display-name',
        value: email.from.display,
        origin: 'nom affiché de l’expéditeur',
      });
    }
  }

  // 3 — sujet
  if (email.subject.length > 0) {
    values.push({ surface: 'subject', value: email.subject, origin: 'sujet' });
  }

  // 4 — corps textuel visible
  if (email.bodyText.length > 0) {
    values.push({ surface: 'body', value: email.bodyText, origin: 'corps du message' });
  }

  email.links.forEach((link, index) => {
    // 5 — texte d'ancre
    if (link.anchorText.length > 0) {
      values.push({
        surface: 'anchor-text',
        value: link.anchorText,
        origin: `texte du lien n°${index + 1}`,
      });
    }
    // 6 — domaine du lien, après décodage punycode
    if (link.hrefDomain !== null) {
      values.push(domainSurface('link-domain', link.hrefDomain, `lien n°${index + 1}`));
    }
  });

  // 7 — noms de pièces jointes (déjà décodés RFC 2047 par le parseur)
  for (const attachment of email.attachments) {
    if (attachment.filename.length > 0) {
      values.push({
        surface: 'attachment-filename',
        value: attachment.filename,
        origin: 'nom de pièce jointe',
      });
    }
  }

  // 8 — adresses citées dans le corps
  for (const match of email.bodyText.matchAll(EMAIL_IN_BODY)) {
    values.push({
      surface: 'body-address',
      value: match[0],
      origin: 'adresse citée dans le corps',
    });
  }

  return values;
}

function domainSurface(surface: Surface, host: string, origin: string): SurfaceValue {
  const decoded = decodePunycodeHost(host);
  return hasPunycodeLabel(host)
    ? { surface, value: decoded, origin, encoded: host }
    : { surface, value: decoded, origin };
}

/** Les surfaces où un signal de la catégorie H est couperet (§H.2 et ADR 002). */
export const DOMAIN_SURFACES: ReadonlySet<Surface> = new Set<Surface>([
  'sender-domain',
  'link-domain',
]);
