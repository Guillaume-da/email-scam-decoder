import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { lastExtensionOf } from '../../knowledge/attachments';
import { makeFinding } from '../make-finding';

const HTML_EXTENSIONS = new Set(['html', 'htm', 'shtml', 'xhtml', 'mhtml', 'mht', 'svg']);

/**
 * `D5` — pièce jointe HTML.
 *
 * Le kit d'hameçonnage est **dans le fichier**. Aucun lien n'apparaît dans le message, donc aucune
 * règle de la catégorie C n'a rien à analyser : la page de collecte s'ouvre depuis le disque, avec
 * une adresse locale qui ne ressemble à aucun domaine suspect.
 *
 * C'est précisément ce qui rend la combine efficace contre les filtres fondés sur les liens — et
 * pourquoi elle mérite un signal fort malgré l'apparente innocuité d'un fichier `.html`.
 */
export const d5HtmlAttachment: Rule = {
  id: 'D5',
  category: 'd-attachments',
  weight: 35,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const attachment of email.attachments) {
      const extension = lastExtensionOf(attachment.filename);
      const byMime = /^text\/html|^image\/svg/i.test(attachment.mimeType);
      if (!HTML_EXTENSIONS.has(extension) && !byMime) continue;

      findings.push(
        makeFinding({
          ruleId: 'D5',
          category: 'd-attachments',
          surface: 'attachment-filename',
          severity: 'high',
          weight: 35,
          evidence: [
            { label: 'Fichier joint', value: attachment.filename },
            { label: 'Type déclaré', value: attachment.mimeType },
            {
              label: 'Ce que cela implique',
              value:
                'la page s’ouvre depuis votre disque : aucun domaine n’apparaît et aucun lien du ' +
                'message ne peut être vérifié',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
