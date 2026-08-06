# ADR 005 — Calibrage du scoring et corrections du corpus

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 2

## Contexte

Les seuils du §7 (`0-14 aucun`, `15-39 prudence`, `40-69 suspect`, `70+ danger`) et les niveaux
attendus par `expectations.json` forment ensemble un système d'inégalités. Les poids des règles n'ont
donc pas été choisis puis vérifiés : ils ont été **dérivés du contrat**, fixture par fixture, puis
confirmés par la suite de tests.

## Poids retenus

| Règle | Poids | Justification |
|---|---|---|
| `A1` | 25 | une marque citée par quelqu'un d'autre : sérieux mais fréquent en marketing maladroit |
| `A2` | 60, **couperet** | aucun usage légitime d'une adresse dans un champ prévu pour un nom |
| `A3` | 20 | la réponse part ailleurs : mécanisme direct, mais des services légitimes séparent envoi et réponse |
| `A4` | 8 | divergence d'enveloppe — **présente sur cinq fixtures légitimes** |
| `A5` | 60, **couperet** | usurpation d'un contact connu, sans anomalie technique détectable |
| `A6` | 40 | usurpation du domaine de l'utilisateur, avec échec d'authentification à l'appui |
| `A7` | 6 | très bruyant, valeur uniquement combinatoire |
| `B1` `B2` | 10 | un échec isolé est courant en relais légitime |
| `B3` | 25, **couperet si marque** | violation d'une politique publiée par la marque elle-même |
| `B4` | 8 | indices structurels seulement, chacun avec des contre-exemples |
| `B5` | 25 | alignement rompu : signature valide au nom de quelqu'un d'autre |
| `C1` | 25 | domaine sosie |
| `C3` | 45 | marque en décor devant le domaine réel |
| `C4` | 45 | le texte annonce une destination, le lien mène ailleurs |
| `C5` | 25 | signal contextuel qui donne du poids aux autres |
| `C6` `C7` | 15 | opacité, pas malveillance — `C7` apparaît sur une newsletter légitime |
| `C8` | 40 | faux domaine avant l'arobase, sans usage contemporain |
| `C9` | 30 | adresse IP nue |
| `C11` | 15 | non chiffré **et** page de saisie |
| `C12` | 60, **couperet** | `data:` contient la page, `javascript:` exécute du code |
| `C13` | 30 | page de collecte sur hébergeur gratuit |
| `C15` | 15 | `mailto:` vers un tiers |

### Plafonds par catégorie

`a-identity` 60 · `b-auth` 40 · `c-links` 75 · `d-attachments` 60 · `e-social` 30 · `f-evasion` 25 ·
`g-context` 20 · `h-charset` 60.

`b-auth` est le plus bas parce que ses signaux ne sont pas indépendants : SPF, DKIM et DMARC
échouent ensemble par construction, et les additionner reviendrait à compter trois fois un seul
fait. `c-links` est le plus haut pour la raison inverse — une adresse IP nue, un faux domaine avant
l'arobase et un texte d'ancre mensonger décrivent trois tromperies distinctes.

## Corrections apportées au corpus

Trois attentes se sont révélées insatisfiables. Aucune n'a été contournée en tordant une règle.

### `c3-brand-in-subdomain` attendait `C5` — retiré

Le domaine du lien et celui de l'expéditeur sont **le même** (`espace-remboursement.top`). Faire
passer `C5` imposerait de comparer les noms d'hôtes complets au lieu des domaines enregistrables —
ce qui déclencherait la règle sur `transporteur-livraison.eml` (`www.colis-express-transport.fr`
contre `colis-express-transport.fr`), dont le plafond est `aucun`. Les deux attentes sont
incompatibles ; la comparaison par domaine enregistrable est la bonne.

La fixture atteint `danger` sans `C5` : `C3` 45 + `A1` 25 = 70.

### `A4` : `emoji-zwj-sequences` et `saas-facture` sont indiscernables

Les deux ont un `Return-Path` en `mail.cadence-app.com` pour un `From` en `cadence-app.com`. La
première n'attend aucune règle, la seconde attend `A4`. Aucune implémentation ne peut les séparer.

Résolu par le **poids**, pas par la règle : `A4` se déclenche dans les deux cas, et ses 8 points
laissent `emoji-zwj-sequences` au niveau `aucun`. Un `expectedRules` vide n'interdit rien — seul le
plafond compte.

### `admin-fiscal-legit` interdit ce que `e6-too-good` attend

`e6-too-good` attend `A1` sur le nom affiché « Remboursement Fiscal ». `admin-fiscal-legit`, dont le
plafond est `aucun`, affiche « Administration Fiscale ». Tout alias de marque assez large pour
attraper le premier attrape le second.

Aucune correction appliquée : `e6` a pour règle primaire `E6`, de la phase 4, et le test la diffère.
**Le conflit reste ouvert** et devra être tranché en phase 4 — vraisemblablement en retirant `A1`
des attentes de `e6`, le nom affiché ne citant aucune marque mais un motif d'ingénierie sociale.

### Les fixtures de la catégorie H attendaient des règles A/B/C indétectables sans H

`h1-mixed-script-token` attend `A1` sur « PаyPаl » écrit en cyrillique ; `h2-confusable-link-domain`
attend `C4` alors que son ancre et son `href` désignent la **même** destination une fois le
punycode appliqué. Exiger ces règles maintenant reviendrait à tordre A/B/C pour compenser l'absence
de la catégorie H.

Le test différencie donc deux cas : les fixtures dont toutes les attentes sont implémentées sont
vérifiées intégralement ; les autres doivent au minimum déclencher leur règle primaire dès qu'elle
existe. La liste des fixtures différées est affichée à chaque exécution — jamais masquée.

## Ce que le calibrage ne garantit pas encore

Les seuils tiennent sur 68 fixtures synthétiques et un seul corpus légitime de 12 messages. Le §9
prévoit une campagne anti-faux-positifs en phase 6, sur du courrier réel : c'est elle qui décidera
si ces poids survivent. Les deux premiers messages réels analysés ont déjà déplacé deux hypothèses
— ARC et les jeux de caractères hérités — et il faut s'attendre à ce que d'autres suivent.
