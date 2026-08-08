import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EXPLANATIONS } from '../src/core/knowledge/explanations';
import { LOCALES } from '../src/core/knowledge/locale';
import type { Locale } from '../src/core/knowledge/locale';
import { CATALOG } from '../src/core/rules/catalog';
import { Banner } from '../src/ui/Banner';
import type { BannerState } from '../src/ui/Banner';
import { textFor } from '../src/ui/levels';
import { Glossary } from '../src/ui/options/Glossary';
import { AnalysisPanel } from '../src/ui/panel/AnalysisPanel';
import { stringsFor } from '../src/ui/strings';
import type { AssessmentSummary, FindingSummary, ParseSummary } from '../src/types/messages';

/**
 * Rendu de l'interface, sans navigateur.
 *
 * Ce que ces tests défendent n'est pas l'apparence — il faudrait un vrai Chrome pour cela — mais
 * deux règles que le §8 impose et qu'un composant peut enfreindre sans que rien ne casse :
 *
 * 1. **aucun texte en dur.** Un composant qui contient une phrase française rend la même phrase en
 *    anglais, et personne ne s'en aperçoit tant qu'on ne lit pas la page traduite ;
 * 2. **le vocabulaire du §2.2.** « Aucun signal détecté » sur un message qu'on a refusé d'analyser
 *    serait une affirmation, et l'extension n'en fait aucune.
 */

const SUMMARY: ParseSummary = {
  subject: 'Validation de votre demande',
  fromDisplay: 'Assistance',
  fromAddress: 'assistance@support-bancaire-4410.top',
  fromDomain: 'support-bancaire-4410.top',
  replyToDomains: [],
  auth: { spf: 'pass', dkim: 'pass', dkimDomain: 'support-bancaire-4410.top', dmarc: 'pass', arcCount: 0 },
  counts: { headers: 20, received: 2, links: 1, hiddenLinks: 0, attachments: 0, images: 0 },
  parseMs: 12,
};

const FINDING: FindingSummary = {
  ruleId: 'E5',
  label: { fr: 'Demande de code à usage unique', en: 'One-time code request' },
  explanation: { fr: EXPLANATIONS.fr['E5']!, en: EXPLANATIONS.en['E5']! },
  category: 'e-social',
  surface: 'body',
  severity: 'critical',
  isCritical: true,
  evidence: [{ label: 'Formulations relevées', value: 'demande explicite de transmettre le code' }],
};

function assessment(overrides: Partial<AssessmentSummary> = {}): AssessmentSummary {
  return {
    level: 'danger',
    excluded: false,
    limits: { textTruncated: false, linksTruncated: false, analyzedLinks: 1 },
    score: 65,
    hasCritical: true,
    byCategory: { 'e-social': 55 },
    findings: [FINDING],
    failedRules: [],
    analysisMs: 3,
    ...overrides,
  };
}

const ready = (over: Partial<AssessmentSummary> = {}): BannerState => ({
  status: 'ready',
  summary: SUMMARY,
  assessment: assessment(over),
});

const noop = () => undefined;

describe.each(LOCALES)('pastille — %s', (locale: Locale) => {
  const strings = stringsFor(locale);

  it('annonce le niveau, le décompte et où lire la suite', () => {
    const html = renderToStaticMarkup(
      <Banner state={ready()} locale={locale} onToggle={noop} />,
    );
    expect(html).toContain(strings.panel.pillLabel(textFor('danger', locale).label, 1));
    expect(html).toContain(strings.panel.open);
  });

  it('annonce l’attente sans rien affirmer', () => {
    const html = renderToStaticMarkup(<Banner state={{ status: 'loading' }} locale={locale} />);
    expect(html).toContain(strings.banner.analyzing);
  });

  it('nomme l’échec au lieu de se taire', () => {
    const html = renderToStaticMarkup(
      <Banner state={{ status: 'unavailable', reason: 'Test.' }} locale={locale} />,
    );
    expect(html).toContain(strings.banner.unavailableTitle);
    expect(html).toContain(strings.banner.unavailableSuffix);
  });

  it('distingue un expéditeur exclu d’un message sans signal', () => {
    const html = renderToStaticMarkup(
      <Banner
        state={ready({ excluded: true, findings: [], level: 'aucun' })}
        locale={locale}
        onToggle={noop}
      />,
    );
    expect(html).toContain(strings.banner.excludedTitle);
    // Le point qui compte : on ne dit pas « aucun signal détecté » sur un message non analysé.
    expect(html).not.toContain(strings.banner.count(0, 0));
  });
});

describe('pastille — cloisonnement des langues', () => {
  it('ne laisse fuir aucune phrase française dans le rendu anglais', () => {
    const html = renderToStaticMarkup(<Banner state={ready()} locale="en" onToggle={noop} />);
    for (const french of [
      stringsFor('fr').panel.open,
      stringsFor('fr').banner.analyzing,
      'Aucun signal détecté',
    ]) {
      expect(html, `« ${french} » apparaît en anglais`).not.toContain(french);
    }
  });

  it('n’est un bouton que si l’appelant sait ouvrir le volet', () => {
    // Le §2.3 veut qu'aucune action ne soit proposée à vide.
    const html = renderToStaticMarkup(<Banner state={ready()} locale="fr" />);
    expect(html).not.toContain(stringsFor('fr').panel.open);
    expect(html).not.toContain('<button');
  });
});

describe.each(LOCALES)('volet d’analyse — %s', (locale: Locale) => {
  const strings = stringsFor(locale);

  const panel = (over: Partial<AssessmentSummary> = {}, handler = true) =>
    renderToStaticMarkup(
      <AnalysisPanel
        summary={SUMMARY}
        assessment={assessment(over)}
        locale={locale}
        onClose={noop}
        {...(handler ? { onMarkLegitimate: noop } : {})}
      />,
    );

  it('donne le verdict, les preuves et les quatre blocs', () => {
    const html = panel();
    expect(html).toContain(textFor('danger', locale).label);
    expect(html).toContain(strings.banner.count(1, 1));
    // Les valeurs réelles avant les explications : c'est l'ordre imposé par le §8.
    expect(html).toContain(strings.panel.evidence);
    expect(html).toContain(FINDING.evidence[0]?.value ?? '');
    expect(html).toContain(strings.panel.technique);
    expect(html).toContain(strings.panel.goal);
    expect(html).toContain(strings.panel.advice);
    expect(html).toContain(EXPLANATIONS[locale]['E5']?.advice ?? '');
  });

  it('nomme le ton de chaque signal, sans compter sur la couleur seule', () => {
    // Un point orange ne dit rien à un lecteur d'écran, ni à un daltonisme rouge-vert.
    expect(panel()).toContain(strings.severity.alert);
  });

  it('sans signal, dit ce qui a été fait et non ce qui est vrai', () => {
    const html = panel({ findings: [], level: 'aucun', score: 0, hasCritical: false });
    expect(html).toContain(strings.panel.emptyTitle);
    expect(html).toContain(strings.panel.emptyBody);
  });

  it('ne propose aucune action destructive', () => {
    // Principe 3 : l'extension informe. La maquette proposait « Supprimer » ; il n'y en a pas.
    const html = panel().toLowerCase();
    for (const destructive of ['supprimer', 'delete', 'bloquer', 'block']) {
      expect(html, `« ${destructive} » proposé par le volet`).not.toContain(`>${destructive}`);
    }
  });

  it('n’offre le bouton d’exclusion que si l’appelant le gère', () => {
    expect(panel({}, false)).not.toContain(strings.banner.markLegitimate);
  });
});

describe('glossaire', () => {
  it.each(LOCALES)('%s liste tout le catalogue, statuts compris', (locale: Locale) => {
    const html = renderToStaticMarkup(<Glossary locale={locale} />);
    for (const entry of CATALOG) {
      expect(html, `${entry.id} absent du glossaire`).toContain(entry.id);
    }
    expect(html).toContain(stringsFor(locale).options.ruleCount(CATALOG.length, CATALOG.length));
  });

  it('reprend les fiches du moteur, pas un résumé réécrit', () => {
    const html = renderToStaticMarkup(<Glossary locale="fr" />);
    expect(html).toContain(EXPLANATIONS.fr['A1']?.title ?? '');
    expect(html).toContain(EXPLANATIONS.fr['E5']?.advice.slice(0, 40) ?? '');
  });

  it('affiche les règles non implémentées avec leur statut', () => {
    // Le §6 les décrit comme des combines qui existent : les masquer laisserait croire l'inverse.
    const html = renderToStaticMarkup(<Glossary locale="fr" />);
    expect(html).toContain('C14');
    expect(html).toContain('prévue');
  });
});
