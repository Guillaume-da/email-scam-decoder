# ADR 007 — Catégories D à H, carnet appris et corrections du corpus

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 4

## Le sous-système H

Le §H.0 le dit : ce n'est pas une règle, c'est un sous-système. L'implémentation suit l'addendum
sans raccourci.

**Données générées au build** (`scripts/build-confusables.ts`), jamais récupérées au runtime :
Unicode 17.0.0, table élaguée aux caractères dont le squelette tombe dans `[a-z0-9.-]` — le seul
répertoire dans lequel un domaine ou une marque peut être imité. 1 561 caractères et 5 séquences
pour 43 ko, plus les 1 649 plages d'identifiants autorisés.

**Punycode décodé à la main.** Aucune API du navigateur ne fait `xn--` → Unicode : `new URL()` rend
l'hôte encodé, et le module `punycode` de Node est déprécié et absent du navigateur. Sans ce
décodage, `xn--pypal-4ve.com` reste une chaîne ASCII ordinaire où aucune règle `H` ne verrait jamais
rien — l'ordre « décoder, analyser, normaliser » du §H.3 serait rompu dès la première étape.

**Les huit surfaces** du §H.3 sont extraites par un module dédié. « Ne regarder que les domaines »
est l'erreur que l'addendum signale, et elle est évitée par construction : c'est la même liste qui
alimente les huit règles.

**Les exclusions du §H.5 sont testées comme le reste.** Un ZWJ entre deux emoji, un ZWNJ persan, un
trait d'union conditionnel de gabarit : les trois sont écartés **en contexte**, pas par une liste
figée. Sans elles, la catégorie serait désinstallée en une journée.

### Un défaut trouvé par le corpus légitime

`isConfusableWith` comparait les chaînes brutes pour établir leur différence, alors que le squelette
abaisse la casse. `LinkedIn` et l'alias `linkedin` étaient donc jugés *différents* avec des
squelettes *égaux* — soit, par définition, une usurpation. Trois fixtures légitimes tombaient ainsi,
et la règle la plus précise du catalogue serait devenue sa principale source de faux positifs.

## Le carnet appris

Deux règles d'apprentissage, et aucune des deux n'est neutre :

1. **On analyse avant d'apprendre.** Enregistrer l'expéditeur puis le juger rendrait `G1`
   définitivement muette — tout message serait connu au moment de son évaluation.
2. **On n'apprend que des messages authentifiés et sans signal sérieux.** Sans ce filtre, le premier
   message d'hameçonnage reçu d'un domaine le rendrait « connu » et le second passerait sous les
   radars : le carnet travaillerait pour l'attaquant.

Conséquence assumée, déjà consignée en ADR 003 : `A5`, `G1`, `G3` et `G4` sont muettes à
l'installation et montent en charge avec l'usage.

## `E5` devient une règle couperet

Le §7 ne la listait pas parmi les règles couperet. Elle le devient, pour la même raison que `A2` et
`C12` : **aucun service, jamais, ne demande le code reçu par SMS.** La combine n'a pas de version
innocente, et son contexte habituel — un message par ailleurs banal, envoyé pendant qu'une connexion
frauduleuse est en cours — la rendrait invisible dans une somme pondérée.

## Corrections du corpus

Quatre attentes se sont révélées structurellement insatisfiables. Aucune n'a été contournée en
tordant une règle ; toutes relèvent de la même famille que celles de l'ADR 005.

| Fixture | Attente retirée | Pourquoi |
|---|---|---|
| `d7-password-protected-archive` | `D6` | la pièce jointe est un `.zip`, pas une image disque |
| `h2-confusable-brand-domain` | `C5` | le domaine du lien **est** celui de l'expéditeur |
| `e6-too-good` | `A1` | conflit ouvert en ADR 005, tranché ici — voir ci-dessous |
| `scenario-02-bec-virement` | `E1` | paire miroir indissociable — voir ci-dessous |

### `e6-too-good` et `admin-fiscal-legit`

`e6` attendait `A1` sur le nom affiché « Remboursement Fiscal ». `admin-fiscal-legit`, dont le
plafond est `aucun`, affiche « Administration Fiscale ». Tout alias de marque assez large pour
attraper le premier attrape le second.

Tranché comme l'ADR 005 l'anticipait : **`A1` retirée de `e6`**. « Remboursement Fiscal » ne cite
aucune marque, c'est un motif d'ingénierie sociale — que `E6` détecte, et qui reste sa règle primaire.

### `scenario-02` et `interne-collegue` : la paire miroir

Le corpus construit ces deux fixtures comme un couple mesurant « la finesse du moteur, pas sa
sensibilité » : même personne, urgence réelle contre urgence usurpée. Leurs formulations sont
volontairement quasi identiques — « urgent », une échéance dans la journée.

`interne-collegue` **interdit** `E1` et plafonne à `aucun` ; `scenario-02` l'attendait. Aucun lexique
ne peut déclencher la règle sur l'une sans l'autre : c'est le principe même de la paire.

Ce qui les sépare est `A5` — l'usurpation d'un contact connu — et c'est elle qui départage,
correctement, en forçant `scenario-02` à `danger`. **`E1` retirée de `scenario-02`.** La paire remplit
exactement son office : elle a montré qu'un lexique ne peut pas faire le travail du carnet.

## Calibrage

Les poids ont été dérivés du contrat, comme en phase 2. Trois plafonds de catégorie ont dû monter —
`e-social` 30 → 60, `f-evasion` 25 → 40, `g-context` 20 → 45 : les valeurs initiales avaient été
fixées quand ces catégories n'existaient pas, et elles écrasaient des signaux indépendants.

La pondération par confiance des règles lexicales a été retirée. Elle multipliait un poids déjà
choisi par un ratio dérivé du seuil, ce qui rendait le calibrage illisible pour un gain nul : le
seuil décide du déclenchement, le poids décide de la contribution.

## Reste ouvert

`C10` (TLD à risque) et `C14` (QR code) restent au catalogue avec le statut `planned` — la seconde
définitivement bornée aux images inline par le §2.1. `E10` est écartée de la v1.

Aucune fixture ne couvre `E4`, `E7`, `E9`, `F5`, `G3`, `G4`, `G5` : ces règles sont implémentées et
testées unitairement, mais sans cas positif dans le corpus. Le principe 5 de `CLAUDE.md` demande un
contre-exemple par règle — il reste à écrire pour elles.
