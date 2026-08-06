import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { DISK_IMAGE_EXTENSIONS, lastExtensionOf } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

/**
 * `D6` — image disque en pièce jointe.
 *
 * Windows appose une marque de provenance sur tout fichier venu d'internet, et c'est elle qui
 * déclenche l'avertissement à l'ouverture. Les fichiers extraits d'un `.iso` monté ne la portent
 * pas : le système les traite comme s'ils venaient du disque local, et l'avertissement disparaît.
 *
 * Aucune raison légitime d'envoyer une image disque par courrier à un particulier.
 */
export const d6DiskImage: Rule = {
  id: 'D6',
  category: 'd-attachments',
  weight: 35,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const extension = lastExtensionOf(attachment.filename);
      if (!DISK_IMAGE_EXTENSIONS.has(extension)) continue;

      findings.push(
        makeFinding({
          ruleId: 'D6',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'high',
          weight: 35,
          evidence: [
            { label: 'Fichier joint', value: attachment.filename },
            { label: 'Format', value: `image disque .${extension}` },
            {
              label: 'Ce que cela implique',
              value:
                'les fichiers qu’elle contient perdent la marque « venu d’internet », donc ' +
                'l’avertissement de sécurité de Windows',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
