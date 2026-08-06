import type { Rule } from '../../types/rule';
import { a1DisplayNameBrand } from './a-identity/a1-display-name-brand';
import { a2DisplayNameIsEmail } from './a-identity/a2-display-name-is-email';
import { a3ReplyToMismatch } from './a-identity/a3-reply-to-mismatch';
import { a4ReturnPathMismatch } from './a-identity/a4-return-path-mismatch';
import { a5KnownContactImpersonation } from './a-identity/a5-known-contact-impersonation';
import { a6SelfSpoofing } from './a-identity/a6-self-spoofing';
import { a7MessageIdMismatch } from './a-identity/a7-message-id-mismatch';
import { b1SpfFail } from './b-auth/b1-spf-fail';
import { b2DkimFail } from './b-auth/b2-dkim-fail';
import { b3DmarcFail } from './b-auth/b3-dmarc-fail';
import { b4ReceivedAnomaly } from './b-auth/b4-received-anomaly';
import { b5AlignmentBroken } from './b-auth/b5-alignment-broken';
import { c1LookalikeDomain } from './c-links/c1-lookalike-domain';
import { c3BrandInSubdomain } from './c-links/c3-brand-in-subdomain';
import { c4AnchorHrefMismatch } from './c-links/c4-anchor-href-mismatch';
import { c5UnrelatedLinkDomain } from './c-links/c5-unrelated-link-domain';
import { c6UrlShortener } from './c-links/c6-url-shortener';
import { c7OpenRedirect } from './c-links/c7-open-redirect';
import { c8UserinfoUrl } from './c-links/c8-userinfo-url';
import { c9IpLiteralUrl } from './c-links/c9-ip-literal-url';
import { c11InsecureFormLink } from './c-links/c11-insecure-form-link';
import { c12DangerousScheme } from './c-links/c12-dangerous-scheme';
import { c13FreeHosting } from './c-links/c13-free-hosting';
import { c15MailtoHijack } from './c-links/c15-mailto-hijack';

export { CATALOG, CATALOG_IDS, RETIRED_RULE_IDS, catalogEntry } from './catalog';

/**
 * Registre des règles implémentées.
 *
 * Phase 2 : catégories A, B et C. Les catégories D, E, F, G et H arrivent en phase 4 — elles
 * figurent déjà au catalogue avec le statut `planned`, ce qui permet à `expectations.json` de les
 * citer sans que le test d'intégrité ne les prenne pour des fautes de frappe.
 *
 * Les identifiants `C2`, `F2`, `F3` et `D2` n'entreront jamais ici : l'addendum catégorie H les
 * absorbe. Voir docs/adr/002-identifiants-categorie-h.md.
 */
export const RULES: readonly Rule[] = [
  a1DisplayNameBrand,
  a2DisplayNameIsEmail,
  a3ReplyToMismatch,
  a4ReturnPathMismatch,
  a5KnownContactImpersonation,
  a6SelfSpoofing,
  a7MessageIdMismatch,

  b1SpfFail,
  b2DkimFail,
  b3DmarcFail,
  b4ReceivedAnomaly,
  b5AlignmentBroken,

  c1LookalikeDomain,
  c3BrandInSubdomain,
  c4AnchorHrefMismatch,
  c5UnrelatedLinkDomain,
  c6UrlShortener,
  c7OpenRedirect,
  c8UserinfoUrl,
  c9IpLiteralUrl,
  c11InsecureFormLink,
  c12DangerousScheme,
  c13FreeHosting,
  c15MailtoHijack,
];

export const RULE_IDS: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));
