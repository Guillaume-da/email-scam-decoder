import type { Locale } from '../core/knowledge/locale';
import type { AssessmentSummary, ParseSummary } from '../types/messages';
import { stringsFor } from './strings';

/**
 * Onglet « détails techniques », repliable (§8).
 *
 * Destiné à qui veut vérifier par soi-même : résultats d'authentification bruts, contributions au
 * score par catégorie, et tableau de tous les liens avec leur domaine réel. Replié par défaut —
 * le §2.4 impose que tout signal soit explicable sans jargon, ce qui n'interdit pas de fournir le
 * jargon à qui le cherche, mais interdit de le mettre en premier.
 *
 * Les valeurs restent telles quelles, en clair : SPF, DKIM et DMARC ne se traduisent pas, et les
 * afficher autrement qu'à l'identique interdirait de les recopier dans une recherche.
 */
export function TechnicalDetails({
  summary,
  assessment,
  locale,
  defaultOpen = false,
}: {
  summary: ParseSummary;
  assessment: AssessmentSummary;
  locale: Locale;
  /**
   * Déplie le bloc au premier rendu. N'existe que pour les captures
   * (`scripts/build-screenshots.ts`) : sur une image fixe, un bloc replié ne montre rien de ce
   * qu'il contient. Le volet ne le passe pas — le §2.4 veut le jargon disponible, jamais en premier.
   */
  defaultOpen?: boolean;
}) {
  const { technical } = stringsFor(locale);
  const { rows: labels, none } = technical;

  const rows: Array<[string, string]> = [
    [labels.spf, summary.auth.spf],
    [
      labels.dkim,
      summary.auth.dkim + (summary.auth.dkimDomain ? ` (${summary.auth.dkimDomain})` : ''),
    ],
    [labels.dmarc, summary.auth.dmarc],
    [
      labels.arc,
      summary.auth.arcCount === 0 ? technical.arcAbsent : technical.arcLinks(summary.auth.arcCount),
    ],
    [labels.sender, summary.fromAddress ?? none],
    [labels.replyTo, summary.replyToDomains.join(', ') || none],
    [labels.hops, `${summary.counts.received}`],
    [labels.links, technical.linksDetail(summary.counts.links, summary.counts.hiddenLinks)],
    [labels.attachments, `${summary.counts.attachments}`],
    [labels.images, `${summary.counts.images}`],
    [labels.score, `${assessment.score}`],
    [
      labels.byCategory,
      Object.entries(assessment.byCategory)
        .map(([category, value]) => `${category} ${value}`)
        .join(' · ') || none,
    ],
    [labels.timings, technical.timings(summary.parseMs, assessment.analysisMs)],
  ];

  return (
    <details open={defaultOpen} className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700">
      <summary className="cursor-pointer text-[13px] font-medium text-slate-600 outline-offset-2 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
        {technical.summary}
      </summary>

      {/* Même gabarit que les preuves : la valeur passe sous son libellé quand la place manque. */}
      <dl className="mt-2 space-y-1 text-[12.5px]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap gap-x-3">
            <dt className="shrink-0 text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="min-w-0 flex-1 basis-56 break-words font-mono">{value}</dd>
          </div>
        ))}
      </dl>

      {(assessment.limits.textTruncated || assessment.limits.linksTruncated) && (
        // Une analyse partielle le dit. « Aucun signal détecté » sur un message à moitié lu serait
        // l'affirmation que le §2.2 interdit.
        <p className="mt-2 text-[12.5px] text-amber-800 dark:text-amber-200">
          {technical.partial(
            assessment.limits.analyzedLinks,
            summary.counts.links,
            assessment.limits.textTruncated,
          )}
        </p>
      )}

      {assessment.failedRules.length > 0 && (
        <p className="mt-2 text-[12.5px] text-red-700 dark:text-red-300">
          {technical.failedRules(
            assessment.failedRules.length,
            assessment.failedRules.map((rule) => rule.ruleId).join(', '),
          )}
        </p>
      )}
    </details>
  );
}
