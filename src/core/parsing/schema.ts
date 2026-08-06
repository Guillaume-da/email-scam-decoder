import { z } from 'zod';

/**
 * Schéma de `ParsedEmail`, appliqué **à la frontière uniquement**.
 *
 * Il garde le point où des données non maîtrisées entrent dans le moteur : un message est écrit par
 * un attaquant, et le parseur en amont peut changer de version. En aval, les règles travaillent sur
 * un type déjà garanti et ne revalident rien — elles doivent rester pures et rapides.
 *
 * Voir docs/adr/004-parseur-et-lieu-du-parsing.md, décision 3.
 */

const addressSchema = z.object({
  display: z.string().nullable(),
  displayRaw: z.string().nullable(),
  address: z.string(),
  domain: z.string(),
});

const authResultSchema = z.object({
  verdict: z.enum([
    'pass',
    'fail',
    'softfail',
    'neutral',
    'none',
    'temperror',
    'permerror',
    'unknown',
  ]),
  domain: z.string().nullable(),
  raw: z.string().nullable(),
});

const dkimSignatureSchema = z.object({
  domain: z.string().nullable(),
  selector: z.string().nullable(),
  raw: z.string(),
});

const arcResultSchema = z.object({
  instance: z.number().int(),
  spf: authResultSchema,
  dkim: authResultSchema,
  dmarc: authResultSchema,
});

const receivedHopSchema = z.object({
  index: z.number().int().nonnegative(),
  from: z.string().nullable(),
  by: z.string().nullable(),
  ip: z.string().nullable(),
  timestamp: z.number().nullable(),
  raw: z.string(),
});

const extractedLinkSchema = z.object({
  anchorText: z.string(),
  href: z.string(),
  hrefDomain: z.string().nullable(),
  scheme: z.string(),
  isVisible: z.boolean(),
  source: z.enum(['html', 'text']),
});

const attachmentMetaSchema = z.object({
  filename: z.string(),
  filenameRaw: z.string().nullable(),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  isInline: z.boolean(),
  contentId: z.string().nullable(),
});

const imageMetaSchema = z.object({
  src: z.string(),
  domain: z.string().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  isInline: z.boolean(),
});

const rawHeaderSchema = z.object({
  key: z.string(),
  originalKey: z.string(),
  value: z.string(),
  line: z.string(),
});

export const parsedEmailSchema = z.object({
  headers: z.array(rawHeaderSchema),
  from: addressSchema.nullable(),
  replyTo: z.array(addressSchema),
  returnPath: z.string().nullable(),
  deliveredTo: z.string().nullable(),
  to: z.array(addressSchema),
  cc: z.array(addressSchema),
  subject: z.string(),
  subjectRaw: z.string().nullable(),
  messageId: z.string().nullable(),
  inReplyTo: z.string().nullable(),
  references: z.array(z.string()),
  listId: z.string().nullable(),
  listUnsubscribe: z.string().nullable(),
  date: z.number().nullable(),
  auth: z.object({
    spf: authResultSchema,
    dkim: authResultSchema,
    dmarc: authResultSchema,
    dkimSignatures: z.array(dkimSignatureSchema),
    arc: z.array(arcResultSchema),
  }),
  received: z.array(receivedHopSchema),
  bodyText: z.string(),
  bodyHtml: z.string().nullable(),
  links: z.array(extractedLinkSchema),
  attachments: z.array(attachmentMetaSchema),
  images: z.array(imageMetaSchema),
});
