import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { findDoubleExtension } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

/**
 * `D1` — double extension.
 *
 * Règle couperet (§7). `facture.pdf.exe` s'affiche `facture.pdf` sur un Windows par défaut, qui
 * masque les extensions connues. L'utilisateur croit ouvrir un document, il lance un programme.
 *
 * Aucun usage légitime : personne ne nomme un fichier avec deux extensions dont la dernière est
 * exécutable.
 */
export const d1DoubleExtension: Rule = {
  id: 'D1',
  category: 'd-attachments',
  weight: 60,
  defaultSeverity: 'critical',

  detect(email) {
    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const found = findDoubleExtension(attachment.filename);
      if (found === null) continue;

      findings.push(
        makeFinding({
          ruleId: 'D1',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'critical',
          weight: 60,
          isCritical: true,
          evidence: [
            { label: 'Nom complet du fichier', value: attachment.filename },
            { label: 'Ce que vous croyez ouvrir', value: `un fichier .${found.decoy}` },
            { label: 'Ce que c’est réellement', value: `un fichier .${found.real}` },
            { label: 'Type déclaré', value: attachment.mimeType },
          ],
        }),
      );
    }

    return findings;
  },
};
