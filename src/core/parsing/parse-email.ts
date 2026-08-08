import PostalMime from 'postal-mime';
import type { AttachmentMeta, ParsedEmail, RawHeader } from '../../types/parsed-email';
import { parseReferences, stripAngles, toAddress, toAddressList } from './addresses';
import { parseAuth } from './auth';
import { rawValueOf, stripHeaderName, valueOf } from './headers';
import { extractImages } from './images';
import { extractLinks } from './links';
import { parseReceived } from './received';
import { parsedEmailSchema } from './schema';

/**
 * `raw` → `ParsedEmail`. Point d'entrée de la phase 1.
 *
 * Fonction pure au sens du projet : aucun DOM, aucune API Chrome, aucun réseau. Elle tourne dans le
 * service worker (ADR 004) et dans les tests, sur les mêmes fixtures.
 *
 * Le résultat est validé par Zod avant d'être rendu : c'est ici qu'entrent des données écrites par
 * un attaquant, et c'est ici que le contrat avec le moteur doit être garanti. En aval, les règles
 * ne revalident rien.
 */

type PostalHeader = { key: string; originalKey?: string; value: string };
type PostalHeaderLine = { key: string; line: string };

/**
 * Réunit la valeur décodée et la ligne brute d'un même en-tête.
 *
 * `postal-mime` expose les deux séparément : `headers` porte les valeurs décodées et dépliées,
 * `headerLines` les lignes telles qu'elles sont arrivées. La catégorie H a besoin des deux, et un
 * en-tête pouvant être répété, on apparie par file d'attente et par nom plutôt que par index —
 * un décalage entre les deux listes attribuerait la mauvaise ligne brute à la mauvaise valeur.
 */
function mergeHeaders(headers: PostalHeader[], lines: PostalHeaderLine[]): RawHeader[] {
  const queues = new Map<string, PostalHeader[]>();
  for (const header of headers) {
    const key = header.key.toLowerCase();
    const queue = queues.get(key);
    if (queue) queue.push(header);
    else queues.set(key, [header]);
  }

  return lines.map(({ key, line }) => {
    const decoded = queues.get(key.toLowerCase())?.shift();
    return {
      key: key.toLowerCase(),
      originalKey: decoded?.originalKey ?? /^([^:]*)/.exec(line)?.[1]?.trim() ?? key,
      value: decoded?.value ?? stripHeaderName(line),
      line,
    };
  });
}

/** `postal-mime` rend le contenu en `string`, `ArrayBuffer` ou `Uint8Array` selon l'encodage. */
type AttachmentContent = ArrayBuffer | ArrayBufferView | string | undefined;

type PostalAttachment = {
  filename?: string | null | undefined;
  mimeType?: string | undefined;
  disposition?: string | null | undefined;
  related?: boolean | undefined;
  contentId?: string | null | undefined;
  content?: AttachmentContent;
};

function toAttachments(attachments: PostalAttachment[]): AttachmentMeta[] {
  return attachments.map((attachment) => ({
    // Le nom est décodé (RFC 2047) mais **non normalisé** : un U+202E y survit, et `H4` en dépend.
    filename: attachment.filename ?? '',
    // `postal-mime` n'expose pas les en-têtes bruts des parties MIME : la version non décodée du
    // nom n'est pas récupérable sans reparser le message. Le champ reste `null` en attendant.
    filenameRaw: null,
    mimeType: attachment.mimeType ?? 'application/octet-stream',
    size: sizeOf(attachment.content),
    isInline: attachment.related === true || attachment.disposition === 'inline',
    contentId: stripAngles(attachment.contentId ?? null),
  }));
}

function sizeOf(content: AttachmentContent): number {
  if (content === undefined) return 0;
  return typeof content === 'string' ? content.length : content.byteLength;
}

/** Les octets d'un `Uint8Array` peuvent être une vue partielle : on ne passe que la tranche utile. */
function toParserInput(raw: string | ArrayBuffer | Uint8Array): string | ArrayBuffer {
  if (typeof raw === 'string' || raw instanceof ArrayBuffer) return raw;
  return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
}

export async function parseEmail(raw: string | ArrayBuffer | Uint8Array): Promise<ParsedEmail> {
  const parsed = await new PostalMime().parse(toParserInput(raw));

  const headers = mergeHeaders(
    (parsed.headers ?? []) as PostalHeader[],
    (parsed.headerLines ?? []) as PostalHeaderLine[],
  );

  const bodyText = parsed.text ?? '';
  const bodyHtml = parsed.html ?? null;
  const rawFrom = rawValueOf(headers, 'from');
  // Les images sont extraites d'abord : la partie texte cite leurs adresses, et le balayage des
  // URL nues doit savoir les reconnaître pour ne pas les compter comme des liens.
  const images = extractImages(bodyHtml);

  const email: ParsedEmail = {
    headers,

    from: parsed.from ? toAddress(parsed.from, rawFrom) : null,
    replyTo: toAddressList(parsed.replyTo, rawValueOf(headers, 'reply-to')),
    returnPath: stripAngles(valueOf(headers, 'return-path')),
    deliveredTo: valueOf(headers, 'delivered-to'),
    to: toAddressList(parsed.to, rawValueOf(headers, 'to')),
    cc: toAddressList(parsed.cc, rawValueOf(headers, 'cc')),

    subject: parsed.subject ?? '',
    subjectRaw: rawValueOf(headers, 'subject'),

    messageId: stripAngles(parsed.messageId ?? null),
    inReplyTo: stripAngles(valueOf(headers, 'in-reply-to')),
    references: parseReferences(valueOf(headers, 'references')),
    listId: valueOf(headers, 'list-id'),
    listUnsubscribe: valueOf(headers, 'list-unsubscribe'),
    date: toTimestamp(parsed.date),

    auth: parseAuth(headers),
    received: parseReceived(headers),

    bodyText,
    bodyHtml,

    links: extractLinks(bodyHtml, bodyText, images),
    attachments: toAttachments(parsed.attachments ?? []),
    images,
  };

  return parsedEmailSchema.parse(email) as ParsedEmail;
}

function toTimestamp(date: string | undefined): number | null {
  if (date === undefined) return null;
  const parsed = Date.parse(date);
  return Number.isNaN(parsed) ? null : parsed;
}
