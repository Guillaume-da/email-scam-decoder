import type { Evidence, Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { BRANDS } from '../../knowledge/brands';
import { deceptiveCharactersIn, skeleton, tokenize } from '../../knowledge/confusable';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';
import { DOMAIN_SURFACES, surfacesOf } from './surfaces';

/**
 * `H2` — le squelette est celui d'une cible connue, la chaîne ne l'est pas.
 *
 * « Confusable + différent = usurpation » (§H.1). C'est la primitive la plus utile du sous-système :
 * elle transforme la question floue « ce domaine ressemble-t-il à PayPal ? » en une égalité exacte
 * entre squelettes.
 *
 * **Les cibles, par gravité décroissante (§H.4)** :
 *   1. le domaine de l'utilisateur — le cas le plus dangereux, la victime reconnaît le sien ;
 *   2. les marques du catalogue ;
 *   3. les contacts et domaines du carnet appris ;
 *   4. les autres domaines du même message — un message contenant `banque-meridien.fr` et son
 *      sosie trahit l'attaque par sa propre incohérence.
 *
 * **La gravité dépend de la surface** (ADR 002). Sur un domaine, c'est couperet. Sur un sujet ou
 * dans le corps, non : une newsletter qui écrit sa marque en Unicode décoratif partirait sinon en
 * `danger` à chaque envoi.
 */
export const h2ConfusableTarget: Rule = {
  id: 'H2',
  category: 'h-charset',
  weight: 45,
  defaultSeverity: 'high',

  detect(email, context) {
    const targets = indexTargetsBySkeleton(collectTargets(email, context));
    if (targets.size === 0) return [];

    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const surface of surfacesOf(email)) {
      /**
       * Sur un domaine, la cible est le domaine enregistrable. Ailleurs, c'est **le mot** : un nom
       * affiché comme « PаyPаl Service » ne sera jamais confusable avec « paypal » pris en entier,
       * alors que son premier mot l'est. Sans ce découpage, `H2` ne verrait la marque usurpée que
       * lorsqu'elle est seule dans le champ.
       */
      const candidates = DOMAIN_SURFACES.has(surface.surface)
        ? [registrableDomainOf(surface.value), surface.value]
        : [surface.value, ...tokenize(surface.value)];

      for (const candidate of candidates) {
        const match = confusableTarget(candidate, targets);
        if (match === undefined) continue;

        const key = `${surface.surface}:${candidate}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const isDomain = DOMAIN_SURFACES.has(surface.surface);
        const deceptive = deceptiveCharactersIn(candidate);

        const evidence: Evidence[] = [
          { label: 'Ce qui est affiché', value: candidate },
          { label: 'Ce que cela imite', value: match.value },
          { label: 'Nature de la cible', value: match.kind },
          { label: 'Où', value: surface.origin },
        ];
        if (surface.encoded !== undefined) {
          evidence.push({ label: 'Forme réellement transmise', value: surface.encoded });
        }
        for (const hit of deceptive.slice(0, 3)) {
          evidence.push({
            label: `Caractère trompeur « ${hit.character} »`,
            value: `${hit.codePoint} — attendu : « ${hit.expected} »`,
          });
        }

        findings.push(
          makeFinding({
            ruleId: 'H2',
            category: 'h-charset',
            surface: surface.surface,
            severity: isDomain ? 'critical' : 'high',
            weight: 45,
            ...(isDomain ? { isCritical: true } : {}),
            evidence,
          }),
        );
        break;
      }
    }

    return findings;
  },
};

type Target = { value: string; kind: string };

/**
 * Les cibles, rangées par squelette.
 *
 * « Confusable + différent » se décide par une égalité de squelettes : une table de hachage répond
 * donc en temps constant là où un parcours coûtait une comparaison par cible. Sur un corps de
 * 100 ko — quinze mille mots contre une centaine de cibles — la règle passe de 1,8 s à quelques
 * millisecondes, sans changer un seul verdict.
 *
 * La première cible enregistrée l'emporte, comme le faisait le parcours : l'ordre de
 * `collectTargets` porte la hiérarchie de gravité du §H.4, le domaine de l'utilisateur d'abord.
 */
function indexTargetsBySkeleton(targets: readonly Target[]): Map<string, Target[]> {
  const index = new Map<string, Target[]>();
  for (const target of targets) {
    const key = skeleton(target.value);
    const bucket = index.get(key);
    if (bucket === undefined) index.set(key, [target]);
    else bucket.push(target);
  }
  return index;
}

/**
 * La cible imitée par ce candidat, s'il en existe une.
 *
 * Reproduit `isConfusableWith` : même squelette, mais chaîne différente. La comparaison de
 * différence reste insensible à la casse — `LinkedIn` et `linkedin` ont le même squelette sans que
 * l'un usurpe l'autre.
 */
function confusableTarget(candidate: string, targets: Map<string, Target[]>): Target | undefined {
  const bucket = targets.get(skeleton(candidate));
  if (bucket === undefined) return undefined;

  // Une chaîne n'usurpe pas ce qu'elle est déjà : on cherche la première cible qui en diffère,
  // exactement ce que faisait le parcours linéaire.
  const lowered = candidate.toLowerCase();
  return bucket.find((target) => target.value.toLowerCase() !== lowered);
}

function collectTargets(
  email: Parameters<Rule['detect']>[0],
  context: Parameters<Rule['detect']>[1],
): Target[] {
  const targets: Target[] = [];

  if (context.userDomain !== null) {
    targets.push({ value: registrableDomainOf(context.userDomain), kind: 'votre propre domaine' });
  }
  for (const brand of BRANDS) {
    for (const domain of brand.domains) targets.push({ value: domain, kind: `marque ${brand.name}` });
    for (const alias of brand.aliases) targets.push({ value: alias, kind: `marque ${brand.name}` });
  }
  for (const contact of context.knownContacts) {
    targets.push({ value: contact.address, kind: 'contact connu' });
    targets.push({ value: contact.displayName, kind: 'contact connu' });
  }
  for (const known of context.knownSenderDomains) {
    targets.push({ value: known.domain, kind: 'domaine dont vous recevez habituellement' });
  }
  // Cible 4 : les autres domaines du message lui-même.
  for (const link of email.links) {
    if (link.hrefDomain !== null) {
      const registrable = registrableDomainOf(link.hrefDomain);
      if (!targets.some((target) => target.value === registrable)) {
        targets.push({ value: registrable, kind: 'autre domaine du même message' });
      }
    }
  }

  // Une cible dont le squelette est vide ne peut rien départager.
  return targets.filter((target) => skeleton(target.value).length > 0);
}
