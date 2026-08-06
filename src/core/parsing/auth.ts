import type {
  ArcResult,
  AuthResult,
  AuthVerdict,
  DkimSignature,
  EmailAuth,
  RawHeader,
} from '../../types/parsed-email';
import { findAll, parseTagValue, splitOutsideGroups, stripComments } from './headers';

/**
 * Lecture de l'authentification.
 *
 * SPF, DKIM et DMARC ne sont pas vérifiés ici — l'extension n'a ni le réseau ni les clés pour le
 * faire. On lit le verdict que le serveur de réception a déjà rendu et consigné dans
 * `Authentication-Results`. C'est aussi ce que fait Gmail derrière son bouton « Afficher l'original ».
 *
 * Deux pièges, tous deux rencontrés sur des messages réels :
 *
 * - les commentaires entre parenthèses contiennent des points-virgules, donc un `split(';')` naïf
 *   coupe les valeurs en deux ;
 * - un message relayé par un ESP porte **plusieurs** `DKIM-Signature`, celle de l'expéditeur et
 *   celle du routeur. `B5` doit chercher la signature *alignée* sur le `From`, pas prendre la
 *   première. Voir ADR 003.
 */

const NONE: AuthResult = { verdict: 'none', domain: null, raw: null };

const VERDICTS = new Set<AuthVerdict>([
  'pass',
  'fail',
  'softfail',
  'neutral',
  'none',
  'temperror',
  'permerror',
]);

function toVerdict(value: string): AuthVerdict {
  const normalized = value.toLowerCase().trim();
  return VERDICTS.has(normalized as AuthVerdict) ? (normalized as AuthVerdict) : 'unknown';
}

/**
 * Le domaine sur lequel porte le verdict, selon le mécanisme.
 *
 * DKIM le porte dans `header.i` ou `header.d`, DMARC dans `header.from`, SPF dans `smtp.mailfrom`
 * ou `smtp.helo`. Chercher un seul de ces attributs perdrait la moitié des cas.
 */
function extractDomain(segment: string): string | null {
  const patterns = [
    /header\.i=@?([^\s;]+)/i,
    /header\.d=([^\s;]+)/i,
    /header\.from=([^\s;]+)/i,
    /smtp\.mailfrom=["']?([^\s;"']+)/i,
    /smtp\.helo=([^\s;]+)/i,
  ];
  for (const pattern of patterns) {
    const found = pattern.exec(segment)?.[1];
    if (found) {
      const at = found.lastIndexOf('@');
      return (at === -1 ? found : found.slice(at + 1)).toLowerCase().replace(/[>,;]+$/, '');
    }
  }
  return null;
}

/** Extrait `spf=`, `dkim=` ou `dmarc=` d'une valeur `Authentication-Results`. */
export function parseAuthenticationResults(value: string): {
  spf: AuthResult;
  dkim: AuthResult;
  dmarc: AuthResult;
} {
  const result = { spf: { ...NONE }, dkim: { ...NONE }, dmarc: { ...NONE } };

  for (const segment of splitOutsideGroups(value, ';')) {
    const match = /^(spf|dkim|dmarc)\s*=\s*([A-Za-z]+)/i.exec(stripComments(segment).trim());
    if (!match?.[1] || !match[2]) continue;

    const method = match[1].toLowerCase() as 'spf' | 'dkim' | 'dmarc';
    const candidate: AuthResult = {
      verdict: toVerdict(match[2]),
      domain: extractDomain(segment),
      raw: segment.trim(),
    };

    // Plusieurs segments peuvent porter le même mécanisme — une signature DKIM par domaine
    // signataire, par exemple. On garde le premier verdict non neutre, qui est le plus informatif.
    if (result[method].verdict === 'none' || result[method].verdict === 'unknown') {
      result[method] = candidate;
    }
  }

  return result;
}

export function parseDkimSignature(raw: string): DkimSignature {
  const tags = parseTagValue(raw);
  return {
    domain: tags.get('d')?.toLowerCase() ?? null,
    selector: tags.get('s') ?? null,
    raw,
  };
}

/** `i=1; a=rsa-sha256; …` en tête d'un `ARC-Authentication-Results`. */
function parseArcInstance(value: string): number {
  return Number(/(?:^|;)\s*i=(\d+)/i.exec(value)?.[1] ?? '0');
}

export function parseAuth(headers: RawHeader[]): EmailAuth {
  const authHeaders = findAll(headers, 'authentication-results');
  const primary = authHeaders[0]?.value;
  const base = primary
    ? parseAuthenticationResults(primary)
    : { spf: { ...NONE }, dkim: { ...NONE }, dmarc: { ...NONE } };

  // Un second `Authentication-Results` complète parfois le premier plutôt que de le répéter.
  for (const header of authHeaders.slice(1)) {
    const extra = parseAuthenticationResults(header.value);
    for (const method of ['spf', 'dkim', 'dmarc'] as const) {
      if (base[method].verdict === 'none' && extra[method].verdict !== 'none') {
        base[method] = extra[method];
      }
    }
  }

  const arc: ArcResult[] = findAll(headers, 'arc-authentication-results').map((header) => ({
    instance: parseArcInstance(header.value),
    ...parseAuthenticationResults(header.value),
  }));

  return {
    ...base,
    dkimSignatures: findAll(headers, 'dkim-signature').map((header) =>
      parseDkimSignature(header.value),
    ),
    arc: arc.sort((a, b) => a.instance - b.instance),
  };
}
