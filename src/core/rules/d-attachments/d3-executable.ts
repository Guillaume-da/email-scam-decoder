import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { EXECUTABLE_EXTENSIONS, lastExtensionOf } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

/**
 * `D3` — la pièce jointe est un programme ou un script.
 *
 * Un `.exe`, `.js`, `.vbs` ou `.lnk` reçu par courrier ne s'ouvre pas : il s'exécute, avec vos
 * droits. Aucune facture, aucun devis, aucun relevé n'a jamais eu besoin de cette forme.
 *
 * Poids élevé mais sans couperet : certains échanges professionnels transportent légitimement des
 * archives ou des utilitaires, et le §2.5 rappelle qu'un faux positif coûte plus cher qu'un faux
 * négatif.
 */
export const d3Executable: Rule = {
  id: 'D3',
  category: 'd-attachments',
  weight: 40,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const extension = lastExtensionOf(attachment.filename);
      if (!EXECUTABLE_EXTENSIONS.has(extension)) continue;

      findings.push(
        makeFinding({
          ruleId: 'D3',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'high',
          weight: 40,
          evidence: [
            { label: 'Fichier joint', value: attachment.filename },
            { label: 'Extension', value: `.${extension}` },
            { label: 'Nature', value: 'programme ou script — il s’exécute, il ne s’ouvre pas' },
            { label: 'Taille', value: `${attachment.size} octets` },
          ],
        }),
      );
    }

    return findings;
  },
};
