import type { Locale } from '../../core/knowledge/locale';
import { LEVEL_RUNGS, styleFor } from '../levels';
import { stringsFor } from '../strings';

/**
 * L'échelle de risque de l'en-tête : trois barreaux, allumés jusqu'au niveau atteint.
 *
 * Elle ne mesure pas le score. Le score est une somme de poids, il n'a pas de maximum, et le
 * montrer en jauge laisserait croire à une précision que le §7 ne revendique pas. Ce que l'échelle
 * montre est le **palier** — la même information que le mot du niveau, sous une forme qu'on saisit
 * sans lire. C'est une redondance assumée, pas une seconde mesure.
 *
 * Le score exact reste disponible, dans les détails techniques, pour qui veut vérifier.
 */
export function RiskMeter({ level, locale }: { level: string; locale: Locale }) {
  const { rungs } = styleFor(level);
  const strings = stringsFor(locale);
  const filled = ['bg-level-caution', 'bg-level-suspect', 'bg-level-danger'];

  return (
    <div className="flex items-center gap-3">
      <div
        className="flex flex-1 gap-1"
        role="img"
        aria-label={strings.panel.meter(rungs, LEVEL_RUNGS)}
      >
        {Array.from({ length: LEVEL_RUNGS }, (_, index) => (
          <span
            key={index}
            className={`h-1 flex-1 rounded-full ${
              index < rungs ? (filled[index] ?? 'bg-level-danger') : 'bg-ink-line'
            }`}
          />
        ))}
      </div>
      <span className="whitespace-nowrap font-mono text-[10.5px] text-ink-mute" aria-hidden="true">
        {rungs}/{LEVEL_RUNGS}
      </span>
    </div>
  );
}
