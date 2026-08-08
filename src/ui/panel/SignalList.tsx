import type { Locale } from '../../core/knowledge/locale';
import type { FindingSummary } from '../../types/messages';
import { toneLabelFor, toneStyleFor } from '../severity';
import { stringsFor } from '../strings';

/**
 * La liste des signaux : une ligne par signal, une seule sélectionnée.
 *
 * La bannière repliable qui précédait empilait les fiches complètes les unes sous les autres. Sur
 * un message à six signaux, cela faisait un mur : on ne savait plus combien il y en avait, ni où
 * l'on en était. La liste sépare les deux questions — **combien, et lesquels** d'abord, **pourquoi**
 * ensuite, dans le détail.
 *
 * Le clavier fonctionne comme un jeu d'onglets ARIA, parce que c'est ce que le motif est : des
 * boutons `tab` qui commandent un même panneau. Les flèches y déplacent la sélection.
 */
export function SignalList({
  findings,
  selected,
  onSelect,
  panelId,
  locale,
}: {
  findings: FindingSummary[];
  selected: number;
  onSelect: (index: number) => void;
  panelId: string;
  locale: Locale;
}) {
  const strings = stringsFor(locale);

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    const delta = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (delta === 0) return;
    event.preventDefault();
    onSelect((selected + delta + findings.length) % findings.length);
  }

  return (
    <div
      role="tablist"
      aria-label={strings.panel.signals}
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
      className="flex flex-col gap-0.5 border-b border-sand-200 p-3 dark:border-night-300"
    >
      {findings.map((finding, index) => {
        const tone = toneStyleFor(finding.severity);
        const active = index === selected;

        return (
          <button
            key={`${finding.ruleId}-${index}`}
            type="button"
            role="tab"
            id={`${panelId}-tab-${index}`}
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(index)}
            className={`flex items-center gap-3 rounded-lg border-l-[3px] px-3 py-2.5 text-left outline-offset-2 ${
              active
                ? 'border-l-ink bg-sand-200 dark:border-l-sand-100 dark:bg-night-200'
                : 'border-l-transparent hover:bg-sand-100 dark:hover:bg-night-200/60'
            }`}
          >
            <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${tone.dot}`} />
            <span className="flex-1 text-[13.5px] font-medium leading-snug">
              {finding.label[locale]}
            </span>
            {/*
              L'étiquette est lue, pas seulement vue : la couleur du point ne dit rien à un lecteur
              d'écran, et rien non plus à un daltonisme rouge-vert.
            */}
            <span className={`shrink-0 font-mono text-[10px] tracking-[0.06em] ${tone.tag}`}>
              {toneLabelFor(finding.severity, locale)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
