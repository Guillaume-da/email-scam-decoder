import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { decodePunycodeHost, hasPunycodeLabel } from '../../knowledge/punycode';
import { makeFinding } from '../make-finding';

/**
 * `H7` — le domaine est encodé en punycode.
 *
 * Un domaine contenant des caractères non ASCII est transmis sous une forme encodée, `xn--…`, que
 * le navigateur réaffiche en Unicode. Le procédé est parfaitement légitime — il existe pour que le
 * monde entier puisse enregistrer des domaines dans son écriture.
 *
 * **Faible seul** (§H.2), mais c'est lui qui déclenche le décodage sans lequel `H1` et `H2` ne
 * verraient rien : sans décodage préalable, `xn--pypal-4ve.com` n'est qu'une chaîne ASCII où
 * aucune règle ne trouvera jamais d'homoglyphe.
 */
export const h7PunycodeDomain: Rule = {
  id: 'H7',
  category: 'h-charset',
  weight: 8,
  defaultSeverity: 'info',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    const hosts: Array<{ host: string; origin: string }> = [];
    if (email.from !== null) hosts.push({ host: email.from.domain, origin: 'expéditeur' });
    email.links.forEach((link, index) => {
      if (link.hrefDomain !== null) {
        hosts.push({ host: link.hrefDomain, origin: `lien n°${index + 1}` });
      }
    });

    for (const { host, origin } of hosts) {
      if (!hasPunycodeLabel(host) || seen.has(host)) continue;
      seen.add(host);

      findings.push(
        makeFinding({
          ruleId: 'H7',
          category: 'h-charset',
          surface: origin === 'expéditeur' ? 'sender-domain' : 'link-domain',
          severity: 'info',
          weight: 8,
          evidence: [
            { label: 'Où', value: origin },
            { label: 'Forme réellement transmise', value: host },
            { label: 'Ce que le navigateur affichera', value: decodePunycodeHost(host) },
          ],
        }),
      );
    }

    return findings;
  },
};
