import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { domainOf } from '../../parsing/addresses';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { makeFinding } from '../make-finding';

/**
 * `C15` — un lien « nous écrire » qui écrit à quelqu'un d'autre.
 *
 * Variante silencieuse de `A3`. Plutôt que de falsifier `Répondre à`, ce qui laisse une trace dans
 * les en-têtes, l'attaquant place un `mailto:` dans le corps sous un libellé rassurant — « contacter
 * le service client », « signaler une erreur ». L'utilisateur qui se méfie et refuse de cliquer sur
 * un lien choisit précisément cette voie, croyant prendre la plus prudente.
 *
 * Rien n'apparaît dans les en-têtes : le message est techniquement irréprochable.
 */
export const c15MailtoHijack: Rule = {
  id: 'C15',
  category: 'c-links',
  weight: 15,
  defaultSeverity: 'medium',

  detect(email) {
    const from = email.from;
    if (from === null) return [];

    const senderDomain = registrableDomainOf(from.domain);
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      if (link.scheme !== 'mailto') continue;

      const address = link.href.replace(/^mailto:/i, '').split(/[?&]/)[0]?.trim();
      if (address === undefined || address.length === 0 || seen.has(address)) continue;

      const domain = registrableDomainOf(domainOf(address));
      if (domain.length === 0 || domain === senderDomain || isEspDomain(domain)) continue;
      seen.add(address);

      findings.push(
        makeFinding({
          ruleId: 'C15',
          category: 'c-links',
          surface: 'body-address',
          severity: 'medium',
          weight: 15,
          evidence: [
            { label: 'Expéditeur du message', value: from.address },
            { label: 'Adresse proposée dans le corps', value: address },
            ...(link.anchorText.length > 0
              ? [{ label: 'Sous le libellé', value: link.anchorText }]
              : []),
          ],
        }),
      );
    }

    return findings;
  },
};
