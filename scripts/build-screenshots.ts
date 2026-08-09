/**
 * Rend l'interface en images, à partir d'une vraie fixture passée au vrai moteur.
 *
 *   npm run build          # les feuilles de style construites sont nécessaires
 *   npm run build:screenshots
 *
 * Pourquoi passer par le moteur plutôt que par des données écrites à la main : une capture qui
 * illustre un produit doit montrer ce que le produit produit. Les valeurs affichées — score,
 * signaux, preuves — sortent ici de `analyzeEmail`, sur un message du corpus. Si une règle change
 * d'avis, l'image change avec elle.
 *
 * Le rendu se fait dans un vrai Shadow DOM, avec la feuille de style du paquet et le nom d'hôte de
 * production : c'est le seul moyen que les sélecteurs `:host(...)` s'appliquent comme dans Gmail.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { analyzeEmail } from '../src/core/engine';
import { EXPLANATIONS } from '../src/core/knowledge/explanations';
import type { Explanation } from '../src/core/knowledge/explanations';
import { LOCALES } from '../src/core/knowledge/locale';
import type { Locale } from '../src/core/knowledge/locale';
import { parseEmail } from '../src/core/parsing/parse-email';
import { catalogEntry } from '../src/core/rules/registry';
import type { AssessmentSummary, ParseSummary } from '../src/types/messages';
import type { ParsedEmail } from '../src/types/parsed-email';
import { Banner } from '../src/ui/Banner';
import { TechnicalDetails } from '../src/ui/TechnicalDetails';
import { Glossary } from '../src/ui/options/Glossary';
import { AnalysisPanel } from '../src/ui/panel/AnalysisPanel';

const ROOT = join(import.meta.dirname, '..');
const OUTPUT_DIR = join(ROOT, 'docs/screenshots');
const BUILD_DIR = join(ROOT, '.output/chrome-mv3');
const WORK_DIR = join(ROOT, '.output/screenshots');

/**
 * Captures destinées à la fiche du Chrome Web Store, distinctes de celles du dépôt.
 *
 * Le store impose 1280 × 800 exactement, sans transparence — donc un facteur d'échelle de 1, là où
 * les images du README sont rendues à 2 pour rester nettes sur un écran dense. Voir
 * `docs/store/screenshots.md` : les captures 1, 2, 3 et 5 y sont décrites dans Gmail et ne peuvent
 * pas être produites ici, faute de session Gmail. La 4 ne demande aucun message.
 */
const STORE_DIR = join(ROOT, 'docs/store/screenshots');

/** Chromium de Playwright, déjà présent sur la machine. Aucune dépendance ajoutée au projet. */
const CHROME = join(
  process.env['HOME'] ?? '',
  '.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',
);

/**
 * Reprend `summarize` et `summarizeAssessment` du service worker.
 *
 * Dupliqué plutôt qu'importé : `src/entrypoints/background/index.ts` est un point d'entrée WXT,
 * qui appelle `defineBackground` au chargement du module. Les types font le garde-fou — une
 * divergence de forme ne compile pas.
 */
function summarize(email: ParsedEmail, parseMs: number): ParseSummary {
  return {
    subject: email.subject,
    fromDisplay: email.from?.display ?? null,
    fromAddress: email.from?.address ?? null,
    fromDomain: email.from?.domain ?? null,
    replyToDomains: email.replyTo.map((address) => address.domain),
    auth: {
      spf: email.auth.spf.verdict,
      dkim: email.auth.dkim.verdict,
      dkimDomain: email.auth.dkim.domain,
      dmarc: email.auth.dmarc.verdict,
      arcCount: email.auth.arc.length,
    },
    counts: {
      headers: email.headers.length,
      received: email.received.length,
      links: email.links.length,
      hiddenLinks: email.links.filter((link) => !link.isVisible).length,
      attachments: email.attachments.length,
      images: email.images.length,
    },
    parseMs,
  };
}

function explanationsFor(ruleId: string): Readonly<Record<Locale, Explanation>> | null {
  const entries = LOCALES.map((locale) => [locale, EXPLANATIONS[locale][ruleId]] as const);
  if (entries.some(([, explanation]) => explanation === undefined)) return null;
  return Object.fromEntries(entries) as Record<Locale, Explanation>;
}

function summarizeAssessment(outcome: ReturnType<typeof analyzeEmail>): AssessmentSummary {
  return {
    level: outcome.level,
    excluded: outcome.excluded,
    limits: outcome.limits,
    score: outcome.score,
    hasCritical: outcome.hasCritical,
    byCategory: outcome.byCategory,
    findings: outcome.findings.map((finding) => ({
      ruleId: finding.ruleId,
      label: catalogEntry(finding.ruleId)?.label ?? { fr: finding.ruleId, en: finding.ruleId },
      explanation: explanationsFor(finding.ruleId),
      category: finding.category,
      surface: finding.surface,
      severity: finding.severity,
      isCritical: finding.isCritical === true,
      evidence: finding.evidence,
    })),
    failedRules: outcome.failedRules,
    analysisMs: outcome.analysisMs,
  };
}

async function analyzeFixture(
  relative: string,
): Promise<{ summary: ParseSummary; assessment: AssessmentSummary }> {
  const raw = readFileSync(join(ROOT, 'tests/fixtures', relative));
  const email = await parseEmail(new Uint8Array(raw));
  // Contexte vierge : aucun carnet appris, aucune exclusion. Les captures montrent donc ce que
  // voit une installation neuve, jamais un état personnel.
  const outcome = analyzeEmail(email, {
    userAddress: 'guillaume.dubois@nova-industrie.fr',
    userDomain: 'nova-industrie.fr',
    knownContacts: [],
    knownSenderDomains: [],
    excludedAddresses: [],
    excludedDomains: [],
  });
  return { summary: summarize(email, 12), assessment: summarizeAssessment(outcome) };
}

function readCss(name: string): string {
  const path = join(BUILD_DIR, name);
  if (!existsSync(path)) {
    throw new Error(`${path} manquant — lancer \`npm run build\` d'abord.`);
  }
  return readFileSync(path, 'utf8');
}

/**
 * Page qui monte le balisage dans un Shadow DOM, sous le nom d'hôte de production.
 *
 * `bare` sert la page d'options, qui n'est pas dans un Shadow DOM dans l'extension non plus.
 */
function page(options: {
  host: string;
  css: string;
  markup: string;
  width: number;
  background: string;
  bare?: boolean;
  /** Le volet est ancre a la fenetre : toute marge autour de lui serait du vide. */
  flush?: boolean;
  /**
   * Cadre dans lequel le composant est place, aux dimensions CSS de la capture.
   *
   * `center` centre sur les deux axes — c'est ce que demandent la pastille et le bloc technique.
   * `right` colle le composant au bord droit et le laisse deborder vers le bas : le volet est
   * ancre a la fenetre dans Gmail, et il est plus haut que la capture.
   *
   * Les dimensions sont en pixels CSS, pas en pixels de l'image : une capture rendue en 640 x 400
   * a un facteur d'echelle de 2 sort en 1280 x 800, avec un contenu deux fois plus grand.
   */
  frame?: { align: 'center' | 'right'; width: number; height: number };
}): string {
  const body = options.bare
    ? `<div id="root">${options.markup}</div><style>${options.css}</style>`
    : `<${options.host} id="host"></${options.host}>
<script>
  const host = document.getElementById('host');
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = ${JSON.stringify(`<style>${options.css}</style>${options.markup}`)};
</script>`;

  const frame = options.frame;
  const wrap =
    frame === undefined
      ? `#wrap { width: ${options.width}px; padding: ${options.flush === true ? 0 : 24}px; box-sizing: border-box; }`
      : `#frame { width: ${frame.width}px; height: ${frame.height}px; overflow: hidden; display: flex;
       align-items: ${frame.align === 'right' ? 'flex-start' : 'center'};
       justify-content: ${frame.align === 'right' ? 'flex-end' : 'center'}; }
     #wrap { width: ${options.width}px; box-sizing: border-box; }`;

  const framed =
    options.frame === undefined
      ? `<div id="wrap">${body}</div>`
      : `<div id="frame"><div id="wrap">${body}</div></div>`;

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<style>
  body { margin: 0; background: ${options.background}; font-family: Roboto, Arial, sans-serif; }
  ${wrap}
</style></head>
<body>${framed}</body></html>`;
}

function shoot(name: string, html: string, size: string, target?: 'store', scale?: number): void {
  const htmlPath = join(WORK_DIR, `${name}.html`);
  const dir = target === 'store' ? STORE_DIR : OUTPUT_DIR;
  writeFileSync(htmlPath, html, 'utf8');
  execFileSync(
    CHROME,
    [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      `--force-device-scale-factor=${scale ?? (target === 'store' ? 1 : 2)}`,
      `--window-size=${size}`,
      `--screenshot=${join(dir, `${name}.png`)}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'pipe' },
  );
  console.log(`écrit ${target === 'store' ? 'docs/store/screenshots' : 'docs/screenshots'}/${name}.png`);
}

async function main(): Promise<void> {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  mkdirSync(WORK_DIR, { recursive: true });

  const contentCss = readCss('content-scripts/content.css');
  const optionsCssName = readdirSync(join(BUILD_DIR, 'assets')).find((f) => f.endsWith('.css'));
  if (optionsCssName === undefined) throw new Error('feuille de style des options introuvable');
  const optionsCss = readCss(join('assets', optionsCssName));

  // Un scénario du corpus : hameçonnage fiscal, plusieurs signaux, niveau élevé.
  const scenario = await analyzeFixture('malicious/scenarios/scenario-03-impots-remboursement.eml');

  shoot(
    'pastille',
    page({
      host: 'email-scam-decoder-pill',
      css: contentCss,
      width: 560,
      background: '#ffffff',
      markup: renderToStaticMarkup(
        createElement(Banner, {
          state: { status: 'ready', ...scenario },
          locale: 'fr',
          open: false,
          // Sans `onToggle`, la pastille n'est plus un bouton et perd son lien « Voir l'analyse ».
          onToggle: () => undefined,
        }),
      ),
    }),
    '604,104',
  );

  shoot(
    'volet',
    page({
      host: 'email-scam-decoder-panel',
      css: contentCss,
      width: 436,
      background: '#f6f8fc',
      flush: true,
      markup: renderToStaticMarkup(
        createElement(AnalysisPanel, { ...scenario, locale: 'fr', onClose: () => undefined }),
      ),
    }),
    '436,1180',
  );

  shoot(
    'glossaire',
    page({
      host: 'div',
      bare: true,
      css: optionsCss,
      width: 860,
      background: '#ffffff',
      markup: renderToStaticMarkup(createElement(Glossary, { locale: 'fr' })),
    }),
    '860,1120',
  );

  // Le niveau le plus bas, sur un message légitime : ce que l'extension refuse d'affirmer.
  const legitime = await analyzeFixture('legitimate/interne-collegue.eml');
  shoot(
    'aucun-signal',
    page({
      host: 'email-scam-decoder-pill',
      css: contentCss,
      width: 560,
      background: '#ffffff',
      markup: renderToStaticMarkup(
        createElement(Banner, {
          state: { status: 'ready', ...legitime },
          locale: 'fr',
          open: false,
          onToggle: () => undefined,
        }),
      ),
    }),
    '604,104',
  );

  // ------------------------------------------------------------------------------------------
  // Les captures de la fiche du store, toutes en 1280 x 800 exactement.
  //
  // Meme moteur, memes composants, meme feuille de style que le paquet livre : seul le cadre
  // change. `docs/store/screenshots.md` dit pourquoi elles sont rendues hors de Gmail.
  // ------------------------------------------------------------------------------------------

  // La pastille est large et courte : dans 1280 x 800 rendus a l'echelle 1, elle se perd. Rendue
  // dans un cadre CSS de 640 x 400 a un facteur d'echelle de 2, elle sort au meme format d'image
  // en occupant deux fois plus de place. C'est le meme composant, pas un agrandissement d'image.
  shoot(
    '01-pastille',
    page({
      host: 'email-scam-decoder-pill',
      css: contentCss,
      width: 420,
      background: '#ffffff',
      frame: { align: 'center', width: 640, height: 400 },
      markup: renderToStaticMarkup(
        createElement(Banner, {
          state: { status: 'ready', ...scenario },
          locale: 'fr',
          open: false,
          onToggle: () => undefined,
        }),
      ),
    }),
    '640,400',
    'store',
    2,
  );

  shoot(
    '02-volet',
    page({
      host: 'email-scam-decoder-panel',
      css: contentCss,
      width: 436,
      background: '#f6f8fc',
      frame: { align: 'right', width: 1280, height: 800 },
      markup: renderToStaticMarkup(
        createElement(AnalysisPanel, { ...scenario, locale: 'fr', onClose: () => undefined }),
      ),
    }),
    '1280,800',
    'store',
  );

  // L'authentification en echec est plus parlante qu'une authentification qui passe : le bloc
  // montre alors ce qu'il sert a montrer. `b3` casse DMARC sur une marque usurpee.
  const authFail = await analyzeFixture('malicious/b-auth/b3-dmarc-fail-brand.eml');
  shoot(
    '03-technique',
    page({
      host: 'email-scam-decoder-panel',
      css: contentCss,
      width: 560,
      background: '#ffffff',
      frame: { align: 'center', width: 640, height: 400 },
      markup: renderToStaticMarkup(
        createElement(TechnicalDetails, { ...authFail, locale: 'fr', defaultOpen: true }),
      ),
    }),
    '640,400',
    'store',
    2,
  );

  // Le volet plutot que la pastille : c'est lui qui porte la phrase que cette capture existe pour
  // montrer — « cela ne garantit pas la legitimite de ce message ». La pastille se contente de
  // « Aucun signal detecte », ce qui, seul, se lit comme un satisfecit.
  shoot(
    '05-aucun-signal',
    page({
      host: 'email-scam-decoder-panel',
      css: contentCss,
      width: 436,
      background: '#f6f8fc',
      frame: { align: 'right', width: 1280, height: 800 },
      markup: renderToStaticMarkup(
        createElement(AnalysisPanel, { ...legitime, locale: 'fr', onClose: () => undefined }),
      ),
    }),
    '1280,800',
    'store',
  );

  // Capture 4 de `docs/store/screenshots.md`, au format exigé par le store. Même composant, mêmes
  // fiches, même feuille de style que la page d'options du paquet ; seul le cadre change.
  //
  // La recherche est pré-remplie, comme la spec le demande : sur une image fixe, un champ vide ne
  // dit pas que le glossaire se filtre. « pièce jointe » ne retient que la catégorie D — le compte
  // affiché passe donc à 4 sur l'ensemble du catalogue, et l'effet du filtre se lit d'un coup.
  shoot(
    '04-glossaire',
    page({
      host: 'div',
      bare: true,
      css: optionsCss,
      width: 1280,
      background: '#ffffff',
      markup: renderToStaticMarkup(
        createElement(Glossary, { locale: 'fr', initialQuery: 'pièce jointe' }),
      ),
    }),
    '1280,800',
    'store',
  );

  console.log(
    `\nniveau du scénario : ${scenario.assessment.level} · ` +
      `${scenario.assessment.findings.length} signaux · score ${scenario.assessment.score}`,
  );
  console.log(
    `message légitime   : ${legitime.assessment.level} · ` +
      `${legitime.assessment.findings.length} signaux`,
  );
}

await main();
