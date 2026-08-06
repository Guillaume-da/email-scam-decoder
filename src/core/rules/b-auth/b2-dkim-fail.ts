import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/**
 * `B2` — la signature cryptographique du domaine manque ou ne colle pas.
 *
 * DKIM, sans jargon : le domaine signe ses messages avec une clé que lui seul possède ; le serveur
 * de réception vérifie la signature avec la clé publique publiée dans le DNS. Une signature absente
 * ou invalide signifie que le message n'a pas été émis par l'infrastructure du domaine, ou qu'il a
 * été modifié en route.
 *
 * Poids faible pour la même raison que `B1` : de nombreux domaines ne signent toujours pas, et un
 * relais qui reformate le message casse la signature sans intention malveillante.
 */
export const b2DkimFail: Rule = {
  id: 'B2',
  category: 'b-auth',
  weight: 10,
  defaultSeverity: 'low',

  detect(email) {
    const dkim = email.auth.dkim;
    if (dkim.verdict !== 'fail' && dkim.verdict !== 'none') return [];

    return [
      makeFinding({
        ruleId: 'B2',
        category: 'b-auth',
        surface: 'sender-domain',
        severity: 'low',
        weight: 10,
        evidence: [
          {
            label: 'Signature DKIM',
            value: dkim.verdict === 'none' ? 'absente' : 'invalide',
          },
          { label: 'Domaine attendu', value: email.from?.domain ?? '—' },
          ...(dkim.raw === null
            ? []
            : [{ label: 'Verdict du serveur de réception', value: dkim.raw }]),
        ],
      }),
    ];
  },
};
