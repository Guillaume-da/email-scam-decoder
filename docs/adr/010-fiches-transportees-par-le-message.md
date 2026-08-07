# ADR 010 — Les fiches pédagogiques voyagent avec le signal

**Statut :** accepté · **Date :** 2026-08-07 · **Phase :** 5

## Contexte

Depuis la phase 3, `FindingCard` appelait `explanationFor(ruleId)` : le content script importait le
catalogue pédagogique et y lisait la fiche correspondant à chaque signal. Un seul catalogue, en
français, cela passait.

La phase 5 en ajoute un second. Mesuré sur le bundle, à la première construction :

| Contenu de `content.js` | Taille |
|---|---|
| Phase 3 — catalogue français importé | 68,4 ko |
| Phase 5 — deux catalogues importés | **120,7 ko** |

Le §Stack de `CLAUDE.md` est explicite : « le content script doit rester léger : pas de dépendance
lourde côté injection ». 120 ko injectés dans chaque page Gmail, à chaque chargement, dont la moitié
sont des textes que l'utilisateur ne lira jamais — il ne lit qu'une langue, et seulement les fiches
des règles qui se sont déclenchées.

## Décision

**Le service worker joint les fiches aux signaux qu'il renvoie.** `FindingSummary` porte désormais
`explanation: Record<Locale, Explanation> | null`, et `FindingCard` affiche ce qu'elle reçoit au
lieu d'aller le chercher.

C'est le prolongement direct de l'ADR 004 : le content script récupère le brut et affiche, le
service worker parse, applique les règles et fournit ce qu'il faut afficher. La fiche pédagogique
appartient à la seconde catégorie.

| Après | Taille |
|---|---|
| `content.js` | **62,3 ko** |
| `background.js` | 382,3 ko |

Le content script est plus léger qu'avant la phase 5 — les textes français n'y sont plus non plus.
Le service worker grossit d'autant, sans conséquence : il n'est pas injecté dans une page, il
démarre à la demande, et il porte déjà `postal-mime`.

## Pourquoi les deux langues et pas seulement celle en cours

Un message contient rarement plus de dix signaux : la fiche double pèse quelques kilo-octets, contre
76 ko pour les deux catalogues complets. En échange, changer de langue dans les options met la
bannière à jour sans relancer l'analyse — le service worker n'a pas à connaître la langue de
l'interface, et l'interface n'a pas à redemander une analyse pour un changement d'affichage.

## Conséquences

- Le glossaire, lui, importe bien le catalogue complet : c'est une page d'extension, pas un script
  injecté, et il doit pouvoir tout afficher, y compris les règles qui ne se déclenchent jamais.
- `explanation` vaut `null` quand une règle n'a pas de fiche dans les deux langues. Ce cas ne se
  produit pas pour les règles implémentées — `tests/explanations.test.ts` l'interdit — mais le type
  ne le suppose pas.
- Une fiche modifiée ne s'applique qu'à la prochaine analyse. Acceptable : les textes changent au
  rythme des versions, pas des messages.

## Alternative écartée

**Charger dynamiquement la langue nécessaire dans le content script.** WXT produit un fichier unique
par content script ; un `import()` obligerait à passer par `web_accessible_resources` et à charger
au moment précis où l'utilisateur attend la bannière. Le même raisonnement que l'ADR 006 sur le
panneau différé : le gain ne justifie pas le chemin de chargement supplémentaire.
