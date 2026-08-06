import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { MACRO_EXTENSIONS, lastExtensionOf } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

/**
 * `D4` — document Office pouvant contenir des macros.
 *
 * Une macro est un programme logé dans le document. Les formats en `m` — `.docm`, `.xlsm` — le
 * déclarent explicitement ; les formats hérités — `.doc`, `.xls` — le permettent sans le dire.
 *
 * Poids modéré : ces formats restent utilisés en entreprise pour des raisons légitimes, et la
 * présence d'une macro ne dit rien de son contenu. Le signal se lit avec le contexte — un `.docm`
 * d'un collègue habituel n'est pas un `.docm` d'un premier contact.
 */
export const d4MacroOffice: Rule = {
  id: 'D4',
  category: 'd-attachments',
  weight: 35,
  defaultSeverity: 'medium',

  detect(email) {
    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const extension = lastExtensionOf(attachment.filename);
      if (!MACRO_EXTENSIONS.has(extension)) continue;

      const declared = extension.endsWith('m');

      findings.push(
        makeFinding({
          ruleId: 'D4',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'medium',
          weight: 35,
          evidence: [
            { label: 'Fichier joint', value: attachment.filename },
            {
              label: 'Format',
              value: declared
                ? `.${extension} — format déclarant contenir des macros`
                : `.${extension} — format hérité, peut contenir des macros sans le déclarer`,
            },
            {
              label: 'Ce qu’est une macro',
              value: 'un programme logé dans le document, exécuté à l’ouverture si vous l’autorisez',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
