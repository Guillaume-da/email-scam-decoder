import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeEmail } from '../src/core/engine';
import { MAX_ANALYZED_CHARS, MAX_ANALYZED_LINKS, limitsFor, withinLimits } from '../src/core/limits';
import { parseEmail } from '../src/core/parsing/parse-email';
import { EMPTY_CONTEXT } from '../src/types/rule';
import type { AnalysisContext } from '../src/types/rule';

/**
 * Le budget de 150 ms du §9, tenu par des mesures et non par une intention.
 *
 * Ce que ces tests défendent n'est pas une valeur exacte — elle dépend de la machine — mais l'ordre
 * de grandeur, et surtout la **forme de la courbe** : le coût de l'analyse ne doit pas croître sans
 * borne avec la taille du message. Trois régressions ont motivé leur écriture, toutes mesurées :
 *
 *   - `H2` comparait chaque mot du corps à chaque cible en recalculant les squelettes : 1,8 s sur
 *     un corps de 100 ko ;
 *   - les neuf règles lexicales normalisaient le même texte chacune de leur côté ;
 *   - `H1` testait dix-neuf expressions Unicode par caractère, sans cache.
 *
 * Les seuils sont volontairement larges — trois fois le budget — pour rester verts sur une machine
 * lente ou chargée tout en cassant net si un facteur dix revenait.
 */

const FIXTURES = join(__dirname, 'fixtures');
const BUDGET_MS = 150;
/** Marge pour les machines lentes et les exécutions concurrentes de Vitest. */
const CEILING_MS = BUDGET_MS * 3;

const contacts = JSON.parse(readFileSync(join(FIXTURES, 'context/contacts.json'), 'utf8')) as {
  knownContacts: AnalysisContext['knownContacts'];
  knownSenderDomains: AnalysisContext['knownSenderDomains'];
  userAccount: { address: string; domain: string };
};

const CONTEXT: AnalysisContext = {
  ...EMPTY_CONTEXT,
  userAddress: contacts.userAccount.address,
  userDomain: contacts.userAccount.domain,
  knownContacts: contacts.knownContacts,
  knownSenderDomains: contacts.knownSenderDomains,
};

function listEml(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listEml(full);
    return name.endsWith('.eml') ? [relative(FIXTURES, full)] : [];
  });
}

function rawOf(file: string): ArrayBuffer {
  const buffer = readFileSync(join(FIXTURES, file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

const HEADERS = [
  'Delivered-To: guillaume.dubois@nova-industrie.fr',
  'Return-Path: <envoi@exemple-envoi.test>',
  'Authentication-Results: mx.google.com; dkim=pass header.i=@exemple-envoi.test;' +
    ' spf=pass smtp.mailfrom=envoi@exemple-envoi.test; dmarc=pass header.from=exemple-envoi.test',
  'From: "Lettre" <envoi@exemple-envoi.test>',
  'To: Guillaume Dubois <guillaume.dubois@nova-industrie.fr>',
  'Subject: Mesure de charge',
  'Message-ID: <charge@exemple-envoi.test>',
  'MIME-Version: 1.0',
];

function synthetic(contentType: string, body: string): ArrayBuffer {
  const raw = `${[...HEADERS, `Content-Type: ${contentType}`].join('\r\n')}\r\n\r\n${body}`;
  return new TextEncoder().encode(raw).buffer as ArrayBuffer;
}

function newsletter(links: number): ArrayBuffer {
  const anchors = Array.from(
    { length: links },
    (_, i) =>
      `<p><a href="https://suivi-${i % 50}.exemple-envoi.test/clic?id=${i}">Article ${i}</a></p>`,
  ).join('');
  return synthetic('text/html; charset="utf-8"', `<html><body>${anchors}</body></html>`);
}

function longMessage(kilobytes: number, paragraph: string): ArrayBuffer {
  const body = paragraph.repeat(Math.ceil((kilobytes * 1024) / paragraph.length));
  return synthetic('text/plain; charset="utf-8"', body);
}

/** Trois passes, la meilleure retenue : la première paie la compilation à chaud du moteur. */
async function analysisMs(raw: ArrayBuffer): Promise<number> {
  const email = await parseEmail(raw);
  let best = Number.POSITIVE_INFINITY;
  for (let pass = 0; pass < 3; pass += 1) {
    const startedAt = performance.now();
    analyzeEmail(email, CONTEXT);
    best = Math.min(best, performance.now() - startedAt);
  }
  return best;
}

describe('budget d’analyse — corpus réel', () => {
  it('analyse chaque fixture du corpus sous le budget', async () => {
    const slowest: Array<[string, number]> = [];
    for (const file of listEml(FIXTURES)) {
      slowest.push([file, await analysisMs(rawOf(file))]);
    }
    slowest.sort((a, b) => b[1] - a[1]);

    const [worstFile, worstMs] = slowest[0] as [string, number];
    expect(worstMs, `${worstFile} : ${worstMs.toFixed(0)} ms`).toBeLessThan(CEILING_MS);
  });
});

describe('budget d’analyse — messages hors norme', () => {
  const CASES: Array<[string, () => ArrayBuffer]> = [
    ['newsletter de 300 liens', () => newsletter(300)],
    ['newsletter de 5 000 liens', () => newsletter(5000)],
    [
      'corps texte de 1 Mo',
      () =>
        longMessage(
          1024,
          'Votre commande a bien ete enregistree et sera expediee sous 48h avec un suivi. ',
        ),
    ],
    [
      'corps de 500 ko en écritures mêlées',
      () => longMessage(500, 'Ваш зaказ пoдтвержден — µ𝗉𝖺𝗒𝗆𝖾𝗇𝗍 ré́̂ference 各位客户您好 '),
    ],
  ];

  it.each(CASES)('%s reste sous le plafond', async (_name, build) => {
    const ms = await analysisMs(build());
    expect(ms).toBeLessThan(CEILING_MS);
  });

  it('ne croît plus proportionnellement au volume', async () => {
    // Le point qui compte : dix fois plus de liens ne doit plus coûter dix fois plus cher, sans
    // quoi il existe toujours un message qui fait tomber le budget.
    const small = await analysisMs(newsletter(300));
    const large = await analysisMs(newsletter(3000));
    expect(large).toBeLessThan(small * 4);
  });
});

describe('bornes d’analyse', () => {
  it('laisse passer un message ordinaire sans copie ni borne', async () => {
    const email = await parseEmail(rawOf('legitimate/newsletter-sendgrid.eml'));
    expect(withinLimits(email)).toBe(email);
    expect(limitsFor(email)).toEqual({
      textTruncated: false,
      linksTruncated: false,
      analyzedLinks: email.links.length,
    });
  });

  it('borne le corps et les liens d’un message hors norme', async () => {
    const email = await parseEmail(newsletter(5000));
    const bounded = withinLimits(email);

    expect(bounded).not.toBe(email);
    expect(bounded.links).toHaveLength(MAX_ANALYZED_LINKS);
    expect(bounded.bodyText.length).toBeLessThanOrEqual(MAX_ANALYZED_CHARS);
    // Le message d'origine n'est pas modifié : les compteurs affichés portent sur le message reçu.
    expect(email.links.length).toBe(5000);
  });

  it('annonce la troncature au lieu de la taire', async () => {
    const outcome = analyzeEmail(await parseEmail(newsletter(5000)), CONTEXT);
    expect(outcome.limits.linksTruncated).toBe(true);
    expect(outcome.limits.analyzedLinks).toBe(MAX_ANALYZED_LINKS);
  });

  it('ne borne rien quand l’expéditeur est exclu — rien n’a été lu', async () => {
    const email = await parseEmail(newsletter(5000));
    const outcome = analyzeEmail(email, {
      ...CONTEXT,
      excludedAddresses: [email.from?.address ?? ''],
    });
    expect(outcome.excluded).toBe(true);
    expect(outcome.limits).toEqual({
      textTruncated: false,
      linksTruncated: false,
      analyzedLinks: 0,
    });
  });
});
