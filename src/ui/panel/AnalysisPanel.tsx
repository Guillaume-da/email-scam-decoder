import { useEffect, useId, useState } from 'react';
import type { Locale } from '../../core/knowledge/locale';
import type { AssessmentSummary, ParseSummary } from '../../types/messages';
import { TechnicalDetails } from '../TechnicalDetails';
import { styleFor, textFor } from '../levels';
import { stringsFor } from '../strings';
import { RiskMeter } from './RiskMeter';
import { SignalDetail } from './SignalDetail';
import { SignalList } from './SignalList';

/**
 * Le volet d'analyse, ancré au bord de la fenêtre.
 *
 * Ce qui change par rapport à la bannière qu'il remplace tient en une phrase : **le message n'est
 * plus poussé vers le bas.** La bannière s'insérait au-dessus du courrier, en repoussait le début
 * hors de l'écran, et grandissait à chaque signal déplié — au point qu'un message à six signaux
 * disparaissait sous son propre diagnostic. Le volet vit à côté : on lit le message et l'analyse
 * en même temps, ce qui est exactement ce qu'on fait quand on vérifie un courrier douteux.
 *
 * Il est **fixé à la fenêtre, pas inséré dans la mise en page de Gmail**. L'ADR 016 explique
 * pourquoi, et ce que ce choix coûte : le volet recouvre la partie droite de l'interface au lieu
 * de la comprimer. Se glisser dans la grille de Gmail supposerait d'en modifier la mise en page,
 * ce qui l'a déjà cassée une fois.
 */
export function AnalysisPanel({
  summary,
  assessment,
  locale,
  onClose,
  onMarkLegitimate,
}: {
  summary: ParseSummary;
  assessment: AssessmentSummary;
  locale: Locale;
  onClose: () => void;
  onMarkLegitimate?: (address: string) => void;
}) {
  const [selected, setSelected] = useState(0);
  const baseId = useId();
  const strings = stringsFor(locale);
  const level = styleFor(assessment.level);
  const text = textFor(assessment.level, locale);
  const { findings } = assessment;
  const critical = findings.filter((finding) => finding.isCritical).length;
  const sender = summary.fromAddress;

  /** Un autre message est ouvert : la sélection d'avant ne désigne plus rien. */
  useEffect(() => setSelected(0), [findings]);

  /** Échap ferme le volet. C'est ce que tout panneau surimposé fait, et personne ne l'apprend. */
  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const current = findings[Math.min(selected, findings.length - 1)];
  const panelId = `${baseId}-detail`;

  return (
    <aside
      aria-label={strings.panel.region}
      className="fixed bottom-0 right-0 top-0 z-[2147483000] flex w-[436px] max-w-[92vw] flex-col border-l border-sand-300 bg-sand-50 shadow-[0_0_44px_-12px_rgba(28,27,25,0.35)] dark:border-night-300 dark:bg-night-100"
    >
      {/*
        L'en-tête reste sombre dans les deux thèmes.

        C'est le seul bloc de l'interface qui ne suit pas Gmail, et c'est délibéré : le verdict doit
        se lire au même endroit, de la même façon, quel que soit le réglage de l'utilisateur.
      */}
      <header className="flex flex-col gap-3.5 bg-ink px-6 py-5 text-sand-100">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10.5px] tracking-[0.1em] text-quill-300">
            {strings.panel.kicker}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.panel.close}
            className="-mr-1 rounded px-1 text-[17px] leading-none text-quill-300 outline-offset-2 hover:text-sand-100"
          >
            ×
          </button>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className={`text-[24px] font-semibold tracking-tight ${level.word}`}>
            {text.label}
          </span>
          {findings.length > 0 && (
            <span className="text-[13.5px] text-quill-300">
              {strings.banner.count(findings.length, critical)}
            </span>
          )}
        </div>

        {text.caption.length > 0 && (
          <p className="text-[13px] leading-relaxed text-quill-100">{text.caption}</p>
        )}

        <RiskMeter level={assessment.level} locale={locale} />
      </header>

      {findings.length > 0 && (
        <SignalList
          findings={findings}
          selected={Math.min(selected, findings.length - 1)}
          onSelect={setSelected}
          panelId={panelId}
          locale={locale}
        />
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 py-5 [overflow-wrap:anywhere]">
        {current === undefined ? (
          /*
            Pas de signal : le volet ne se tait pas pour autant.

            « Aucun signal détecté » dit ce qui a été fait, jamais ce qui est vrai. Le corps du
            message le redit en toutes lettres, parce que c'est exactement là que le §2.2 se joue —
            l'utilisateur qui ouvre le volet cherche une conclusion, et il n'y en a pas.
          */
          <div className="flex flex-col gap-2">
            <h3 className="text-[15px] font-semibold">{strings.panel.emptyTitle}</h3>
            <p className="text-[13.5px] leading-relaxed text-quill-700 dark:text-quill-300">
              {strings.panel.emptyBody}
            </p>
          </div>
        ) : (
          <SignalDetail
            finding={current}
            panelId={panelId}
            tabId={`${panelId}-tab-${Math.min(selected, findings.length - 1)}`}
            locale={locale}
          />
        )}

        <TechnicalDetails summary={summary} assessment={assessment} locale={locale} />
      </div>

      <footer className="flex flex-col gap-2.5 border-t border-sand-200 bg-white px-6 py-4 dark:border-night-300 dark:bg-night-50">
        {/*
          Une seule action, et elle n'est pas destructive (principe 3).

          La maquette proposait « Supprimer » à côté. Une extension qui explique ne supprime pas :
          elle n'a aucun moyen de savoir si elle a raison, et un faux positif effacerait un message
          légitime. L'exclusion, elle, est réversible depuis la page d'options.
        */}
        {onMarkLegitimate !== undefined && sender !== null && (
          <button
            type="button"
            onClick={() => onMarkLegitimate(sender)}
            className="rounded-lg border border-sand-300 bg-sand-100 px-3 py-2.5 text-[13px] font-medium outline-offset-2 hover:bg-sand-200 dark:border-night-400 dark:bg-night-200 dark:hover:bg-night-300"
          >
            {strings.banner.markLegitimate}
          </button>
        )}
        <span className="text-center text-[11.5px] text-quill-500 dark:text-quill-300">
          {strings.panel.privacy}
        </span>
      </footer>
    </aside>
  );
}
