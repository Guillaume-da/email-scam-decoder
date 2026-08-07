import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EXPLANATIONS } from '../src/core/knowledge/explanations';
import { LOCALES } from '../src/core/knowledge/locale';
import type { Locale } from '../src/core/knowledge/locale';
import { CATALOG } from '../src/core/rules/catalog';
import { Banner } from '../src/ui/Banner';
import type { BannerState } from '../src/ui/Banner';
import { Glossary } from '../src/ui/options/Glossary';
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

describe.each(LOCALES)('bannière — %s', (locale: Locale) => {
  const strings = stringsFor(locale);

  it('affiche le niveau et le décompte dans la langue demandée', () => {
    const html = renderToStaticMarkup(<Banner state={ready()} locale={locale} />);
    expect(html).toContain(strings.banner.count(1, 1));
    expect(html).toContain(strings.banner.expand);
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
      <Banner state={ready({ excluded: true, findings: [], level: 'aucun' })} locale={locale} />,
    );
    expect(html).toContain(strings.banner.excludedTitle);
    // Le point qui compte : on ne dit pas « aucun signal détecté » sur un message non analysé.
    expect(html).not.toContain(strings.banner.count(0, 0));
  });
});

describe('bannière — cloisonnement des langues', () => {
  it('ne laisse fuir aucune phrase française dans le rendu anglais', () => {
    const html = renderToStaticMarkup(<Banner state={ready()} locale="en" />);
    for (const french of [
      stringsFor('fr').banner.expand,
      stringsFor('fr').banner.analyzing,
      stringsFor('fr').banner.markLegitimate,
      'Aucun signal détecté',
    ]) {
      expect(html, `« ${french} » apparaît en anglais`).not.toContain(french);
    }
  });

  it('n’offre le bouton d’exclusion que si l’appelant le gère', () => {
    // L'exclusion est une action, et le §2.3 veut qu'aucune action ne soit proposée à vide.
    const withoutHandler = renderToStaticMarkup(<Banner state={ready()} locale="fr" />);
    expect(withoutHandler).not.toContain(stringsFor('fr').banner.markLegitimate);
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
