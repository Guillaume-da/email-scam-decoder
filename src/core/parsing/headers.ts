import type { RawHeader } from '../../types/parsed-email';

/**
 * Accès aux en-têtes.
 *
 * Deux règles tiennent tout ce fichier. Un en-tête peut être **répété** — plusieurs `Received`,
 * plusieurs `DKIM-Signature` — donc l'accès par défaut rend une liste. Et chaque en-tête porte sa
 * valeur décodée **et** sa ligne brute, parce que la catégorie H analyse ce qui est arrivé, pas ce
 * qui s'affiche.
 */

export function findAll(headers: RawHeader[], key: string): RawHeader[] {
  const wanted = key.toLowerCase();
  return headers.filter((header) => header.key === wanted);
}

export function findFirst(headers: RawHeader[], key: string): RawHeader | null {
  return findAll(headers, key)[0] ?? null;
}

export function valueOf(headers: RawHeader[], key: string): string | null {
  return findFirst(headers, key)?.value ?? null;
}

/** Valeur brute, non décodée, avec le nom d'en-tête et le pliage retirés. */
export function rawValueOf(headers: RawHeader[], key: string): string | null {
  const line = findFirst(headers, key)?.line;
  return line === undefined ? null : stripHeaderName(line);
}

/** `Subject: =?UTF-8?B?…?=` → `=?UTF-8?B?…?=`, pliage déplié. */
export function stripHeaderName(line: string): string {
  return unfold(line).replace(/^[^:]*:[ \t]*/, '');
}

/** Le pliage RFC 5322 : un retour à la ligne suivi d'une espace fait partie de la même valeur. */
export function unfold(line: string): string {
  return line.replace(/\r?\n[ \t]+/g, ' ').trim();
}

/**
 * Découpe une valeur d'en-tête sur un séparateur, en ignorant ceux qui sont entre parenthèses ou
 * entre guillemets.
 *
 * `Authentication-Results` en a besoin : ses commentaires contiennent des points-virgules
 * (`spf=pass (google.com: domain of … designates …)`), et un `split(';')` naïf les coupe en deux.
 */
export function splitOutsideGroups(value: string, separator: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quoted = false;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i] as string;

    if (quoted) {
      current += char;
      if (char === '"' && value[i - 1] !== '\\') quoted = false;
      continue;
    }

    if (char === '"') {
      quoted = true;
      current += char;
      continue;
    }
    if (char === '(') depth += 1;
    if (char === ')' && depth > 0) depth -= 1;

    if (char === separator && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }

  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

/** Retire les commentaires entre parenthèses d'une valeur d'en-tête. */
export function stripComments(value: string): string {
  let out = '';
  let depth = 0;
  for (const char of value) {
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) out += char;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** `v=1; a=rsa-sha256; d=exemple.fr` → `Map { v => 1, a => rsa-sha256, d => exemple.fr }`. */
export function parseTagValue(value: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const part of splitOutsideGroups(value, ';')) {
    const match = /^([A-Za-z][A-Za-z0-9_.-]*)\s*=\s*([\s\S]*)$/.exec(part);
    if (match?.[1] !== undefined && match[2] !== undefined) {
      tags.set(match[1].toLowerCase(), match[2].trim().replace(/^"|"$/g, ''));
    }
  }
  return tags;
}
