import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/** Adresse plausible dans un nom affiché. Volontairement strict : un faux positif ici est couperet. */
const EMAIL_IN_DISPLAY = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

/**
 * `A2` — le nom affiché est lui-même une adresse e-mail, différente de l'adresse réelle.
 *
 * Règle couperet (§7). Elle exploite le fait que la plupart des clients n'affichent que le nom :
 * l'utilisateur lit `service-client@laposte.fr` et croit voir l'expéditeur, alors qu'il lit une
 * chaîne de caractères arbitraire, tandis que l'adresse réelle est ailleurs.
 *
 * Aucun usage légitime connu : personne n'écrit une adresse dans le champ prévu pour un nom, sauf
 * pour tromper. C'est ce qui justifie le couperet malgré le coût d'un faux positif.
 */
export const a2DisplayNameIsEmail: Rule = {
  id: 'A2',
  category: 'a-identity',
  weight: 60,
  defaultSeverity: 'critical',

  detect(email) {
    const from = email.from;
    if (from === null || from.display === null) return [];

    const embedded = EMAIL_IN_DISPLAY.exec(from.display)?.[0];
    if (embedded === undefined) return [];
    if (embedded.toLowerCase() === from.address.toLowerCase()) return [];

    return [
      makeFinding({
        ruleId: 'A2',
        category: 'a-identity',
        surface: 'display-name',
        severity: 'critical',
        weight: 60,
        isCritical: true,
        evidence: [
          { label: 'Adresse affichée', value: embedded },
          { label: 'Adresse réelle de l’expéditeur', value: from.address },
        ],
      }),
    ];
  },
};
