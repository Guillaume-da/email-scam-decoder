import type { AssessmentSummary, ParseSummary } from '../types/messages';

/**
 * Onglet « détails techniques », repliable (§8).
 *
 * Destiné à qui veut vérifier par soi-même : résultats d'authentification bruts, contributions au
 * score par catégorie, et tableau de tous les liens avec leur domaine réel. Replié par défaut —
 * le §2.4 impose que tout signal soit explicable sans jargon, ce qui n'interdit pas de fournir le
 * jargon à qui le cherche, mais interdit de le mettre en premier.
 */
export function TechnicalDetails({
  summary,
  assessment,
}: {
  summary: ParseSummary;
  assessment: AssessmentSummary;
}) {
  const rows: Array<[string, string]> = [
    ['SPF', summary.auth.spf],
    ['DKIM', summary.auth.dkim + (summary.auth.dkimDomain ? ` (${summary.auth.dkimDomain})` : '')],
    ['DMARC', summary.auth.dmarc],
    ['Chaîne ARC', summary.auth.arcCount === 0 ? 'absente' : `${summary.auth.arcCount} maillon(s)`],
    ['Expéditeur', summary.fromAddress ?? '—'],
    ['Adresses de réponse', summary.replyToDomains.join(', ') || '—'],
    ['Serveurs traversés', `${summary.counts.received}`],
    ['Liens', `${summary.counts.links} dont ${summary.counts.hiddenLinks} masqué(s)`],
    ['Pièces jointes', `${summary.counts.attachments}`],
    ['Images', `${summary.counts.images}`],
    ['Score', `${assessment.score}`],
    [
      'Contributions par catégorie',
      Object.entries(assessment.byCategory)
        .map(([category, value]) => `${category} ${value}`)
        .join(' · ') || '—',
    ],
    ['Durées', `parsing ${summary.parseMs} ms · règles ${assessment.analysisMs} ms`],
  ];

  return (
    <details className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700">
      <summary className="cursor-pointer text-[13px] font-medium text-slate-600 outline-offset-2 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
        Détails techniques
      </summary>

      <dl className="mt-2 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12.5px]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="break-all font-mono">{value}</dd>
          </div>
        ))}
      </dl>

      {assessment.failedRules.length > 0 && (
        <p className="mt-2 text-[12.5px] text-red-700 dark:text-red-300">
          {assessment.failedRules.length} règle(s) n’ont pas pu s’exécuter :{' '}
          {assessment.failedRules.map((rule) => rule.ruleId).join(', ')}. L’analyse est incomplète.
        </p>
      )}
    </details>
  );
}
