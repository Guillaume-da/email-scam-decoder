import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/**
 * `B1` — le serveur émetteur n'est pas autorisé par le domaine.
 *
 * SPF, en une phrase sans jargon : un domaine publie la liste des serveurs autorisés à envoyer en
 * son nom. Ce message vient d'un serveur absent de cette liste.
 *
 * **Poids faible, et c'est délibéré.** Un échec SPF isolé est fréquent en relais légitime : une
 * liste de diffusion réexpédie un message sans être dans le SPF de l'expéditeur d'origine. Le
 * signal ne devient sérieux qu'associé à un échec DMARC — voir `B3`.
 */
export const b1SpfFail: Rule = {
  id: 'B1',
  category: 'b-auth',
  weight: 10,
  defaultSeverity: 'low',

  detect(email) {
    const spf = email.auth.spf;
    if (spf.verdict !== 'fail' && spf.verdict !== 'softfail') return [];

    return [
      makeFinding({
        ruleId: 'B1',
        category: 'b-auth',
        surface: 'sender-domain',
        severity: 'low',
        weight: 10,
        evidence: [
          { label: 'Vérification SPF', value: spf.verdict },
          { label: 'Domaine contrôlé', value: spf.domain ?? email.from?.domain ?? '—' },
          ...(spf.raw === null ? [] : [{ label: 'Verdict du serveur de réception', value: spf.raw }]),
        ],
      }),
    ];
  },
};
