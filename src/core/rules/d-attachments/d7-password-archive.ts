import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { ARCHIVE_EXTENSIONS, lastExtensionOf, mentionsPassword } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

/**
 * `D7` — archive protégée par mot de passe, mot de passe donné dans le message.
 *
 * Une archive chiffrée ne peut pas être inspectée par un antivirus. Fournir le mot de passe juste
 * à côté annule tout le bénéfice supposé du chiffrement : la protection ne vise pas un tiers qui
 * intercepterait le message, elle vise l'analyse automatique. C'est cette **contradiction** qui est
 * le signal, pas l'archive.
 *
 * La détection croise donc deux faits : une archive jointe **et** un mot de passe mentionné dans le
 * corps. Une archive seule ne déclenche rien.
 */
export const d7PasswordArchive: Rule = {
  id: 'D7',
  category: 'd-attachments',
  weight: 35,
  defaultSeverity: 'high',

  detect(email) {
    if (!mentionsPassword(email.bodyText)) return [];

    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const extension = lastExtensionOf(attachment.filename);
      if (!ARCHIVE_EXTENSIONS.has(extension)) continue;

      findings.push(
        makeFinding({
          ruleId: 'D7',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'high',
          weight: 35,
          evidence: [
            { label: 'Archive jointe', value: attachment.filename },
            { label: 'Mot de passe', value: 'communiqué dans le corps du message' },
            {
              label: 'Ce que cela implique',
              value:
                'le chiffrement empêche votre antivirus d’inspecter le contenu, sans protéger de ' +
                'qui que ce soit puisque la clé accompagne le fichier',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
