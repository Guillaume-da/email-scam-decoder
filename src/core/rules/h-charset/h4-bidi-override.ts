import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { findBidiOverrides, unmask } from '../../knowledge/invisible';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/**
 * `H4` — un contrôle bidirectionnel inverse le sens de lecture.
 *
 * `U+202E` force l'affichage de droite à gauche : le nom de fichier `facture‮fdp.exe` s'affiche
 * `factureexe.pdf`. L'extension réelle est `.exe`, celle que vous lisez est `.pdf`, et rien ne
 * distingue les deux à l'écran.
 *
 * **Cette règle absorbe et généralise l'ancienne `D2`** (ADR 002). Le même caractère s'applique aux
 * noms de pièces jointes **et** au corps du message — l'attaque dite *Trojan Source*. Une seule
 * implémentation, deux surfaces.
 *
 * **Couperet sur un nom de pièce jointe**, ce qui préserve la sévérité que `D2` portait au §7 : là,
 * la tromperie porte directement sur ce que l'utilisateur va ouvrir. Ailleurs, gravité haute.
 *
 * À ne pas confondre avec les isolats `U+2066`–`U+2069`, mécanisme moderne et correct pour mêler
 * des écritures de sens opposé, jamais signalés (§H.5).
 */
export const h4BidiOverride: Rule = {
  id: 'H4',
  category: 'h-charset',
  weight: 45,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const surface of surfacesOf(email)) {
      const hits = findBidiOverrides(surface.value);
      if (hits.length === 0) continue;

      const onFilename = surface.surface === 'attachment-filename';

      findings.push(
        makeFinding({
          ruleId: 'H4',
          category: 'h-charset',
          surface: surface.surface,
          severity: onFilename ? 'critical' : 'high',
          weight: 45,
          ...(onFilename ? { isCritical: true } : {}),
          evidence: [
            { label: 'Où', value: surface.origin },
            { label: 'Ce qui s’affiche', value: surface.value },
            { label: 'Ce qui est réellement écrit', value: unmask(surface.value) },
            {
              label: 'Contrôle employé',
              value: hits.map((hit) => `${hit.codePoint} (${hit.name})`).join(', '),
            },
            ...(onFilename
              ? [
                  {
                    label: 'Extension réelle',
                    value: realExtension(surface.value),
                  },
                ]
              : []),
          ],
        }),
      );
    }

    return findings;
  },
};

/** L'extension telle qu'elle est stockée, une fois les contrôles d'affichage retirés. */
function realExtension(filename: string): string {
  const stripped = [...filename].filter((character) => !/[‪-‮]/.test(character)).join('');
  const dot = stripped.lastIndexOf('.');
  return dot === -1 ? '(aucune)' : stripped.slice(dot);
}
