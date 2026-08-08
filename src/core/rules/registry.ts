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
import { c10RiskyTld } from './c-links/c10-risky-tld';
import { c11InsecureFormLink } from './c-links/c11-insecure-form-link';
import { c12DangerousScheme } from './c-links/c12-dangerous-scheme';
import { c13FreeHosting } from './c-links/c13-free-hosting';
import { c15MailtoHijack } from './c-links/c15-mailto-hijack';

import { d1DoubleExtension } from './d-attachments/d1-double-extension';
import { d3Executable } from './d-attachments/d3-executable';
import { d4MacroOffice } from './d-attachments/d4-macro-office';
import { d5HtmlAttachment } from './d-attachments/d5-html-attachment';
import { d6DiskImage } from './d-attachments/d6-disk-image';
import { d7PasswordArchive } from './d-attachments/d7-password-archive';
import { e1Urgency } from './e-social/e1-urgency';
import { e2Credentials } from './e-social/e2-credentials';
import { e3BankDetails } from './e-social/e3-bank-details';
import { e4GiftCards } from './e-social/e4-gift-cards';
import { e5OtpRequest } from './e-social/e5-otp-request';
import { e6TooGood } from './e-social/e6-too-good';
import { e7GenericGreeting } from './e-social/e7-generic-greeting';
import { e8Secrecy } from './e-social/e8-secrecy';
import { e9Threat } from './e-social/e9-threat';
import { f1InvisibleText } from './f-evasion/f1-invisible-text';
import { f4ImageOnly } from './f-evasion/f4-image-only';
import { f5ObfuscatedHtml } from './f-evasion/f5-obfuscated-html';
import { f6TrackingPixel } from './f-evasion/f6-tracking-pixel';
import { g1FirstContact } from './g-context/g1-first-contact';
import { g2ThreadHijack } from './g-context/g2-thread-hijack';
import { g3BrandNewDomain } from './g-context/g3-brand-new-domain';
import { g4UnusualInfrastructure } from './g-context/g4-unusual-infrastructure';
import { g5UnsubscribeMismatch } from './g-context/g5-unsubscribe-mismatch';
import { h1MixedScript } from './h-charset/h1-mixed-script';
import { h2ConfusableTarget } from './h-charset/h2-confusable-target';
import { h3InvisibleCharacters } from './h-charset/h3-invisible-characters';
import { h4BidiOverride } from './h-charset/h4-bidi-override';
import { h5TagCharacters } from './h-charset/h5-tag-characters';
import { h6DecorativeUnicode } from './h-charset/h6-decorative-unicode';
import { h7PunycodeDomain } from './h-charset/h7-punycode-domain';
import { h8CombiningMarks } from './h-charset/h8-combining-marks';

export { CATALOG, CATALOG_IDS, RETIRED_RULE_IDS, catalogEntry } from './catalog';

/**
 * Registre des règles implémentées.
 *
 * Catégories A à H. Seule `C14` (QR code) reste au catalogue avec le statut `planned` — décoder un
 * QR code exigerait une requête réseau que le §2.1 interdit, voir ADR 003. `E10` est écartée de la
 * v1. `C10` était `planned` avec elle jusqu'à l'ADR 020 ; elle est implémentée plus bas.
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
  c10RiskyTld,
  c11InsecureFormLink,
  c12DangerousScheme,
  c13FreeHosting,
  c15MailtoHijack,

  d1DoubleExtension,
  d3Executable,
  d4MacroOffice,
  d5HtmlAttachment,
  d6DiskImage,
  d7PasswordArchive,

  e1Urgency,
  e2Credentials,
  e3BankDetails,
  e4GiftCards,
  e5OtpRequest,
  e6TooGood,
  e7GenericGreeting,
  e8Secrecy,
  e9Threat,

  f1InvisibleText,
  f4ImageOnly,
  f5ObfuscatedHtml,
  f6TrackingPixel,

  g1FirstContact,
  g2ThreadHijack,
  g3BrandNewDomain,
  g4UnusualInfrastructure,
  g5UnsubscribeMismatch,

  h1MixedScript,
  h2ConfusableTarget,
  h3InvisibleCharacters,
  h4BidiOverride,
  h5TagCharacters,
  h6DecorativeUnicode,
  h7PunycodeDomain,
  h8CombiningMarks,
];

export const RULE_IDS: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));
