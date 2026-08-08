# ADR 021 — La campagne en lot, et ce qu'elle a trouvé du premier coup

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** après ADR 020 · **Poursuit l'ADR 011**

## Contexte

L'ADR 011 se termine sur une procédure qui n'a jamais été appliquée, faute d'être praticable :

> 1. installer l'extension en mode développement et lire son courrier normalement pendant une
>    semaine ;
> 2. relever chaque message légitime classé `Suspect` ou `Danger` — la console en donne le détail […]

L'étape 2 est le goulot. Elle suppose de regarder la console message après message, pendant une
semaine, et de ne rien manquer. C'est pourquoi la campagne sur du **vrai** courrier est restée « en
cours » dans le README depuis la phase 6.

Deux choses ont changé depuis. L'import manuel d'un `.eml` (ADR 019) donne une façon d'apporter du
courrier réel à l'extension. Et le moteur, lui, n'a jamais eu besoin d'un navigateur : `src/core/`
est pur par construction. Il ne manquait qu'un harnais.

## Décision

### 1. Le relevé se fait en lot

`scripts/campagne-reelle.ts` prend un dossier de `.eml` enregistrés depuis le webmail et rejoue
**exactement la boucle du service worker** : analyser d'abord, apprendre ensuite, sur un carnet de
contacts qui se remplit dans l'ordre chronologique. Cet ordre n'est pas un détail de présentation :
analyser un lot avec un carnet vide ferait partir `G1` (« premier contact ») sur chaque message, et
le relevé ne vaudrait rien.

Le script lit et n'écrit rien. Il **refuse** un dossier situé dans le dépôt : du courrier réel n'a
rien à faire dans un historique git, et `tests/fixtures/README.md` décrit l'anonymisation à appliquer
avant qu'un message n'y entre. Les preuves — adresses, liens réels — ne s'affichent que sur demande
explicite (`--evidence`).

### 2. Le carnet devient une logique pure

`learnedBook` et `contextFor` passent de `src/adapters/storage/contact-book.ts` à
`src/core/contact-book.ts`. L'adaptateur ne fait plus que persister.

Ce n'était pas un rangement : la règle d'apprentissage décide de ce que `A5`, `G1`, `G3` et `G4`
savent, et elle n'était vérifiable qu'à travers un faux `storage.local`. Elle a désormais ses propres
tests, et le harnais de campagne peut la rejouer hors navigateur.

## Ce que le premier passage a trouvé

Le harnais a été essayé sur le corpus légitime existant — 30 messages, tous censés être propres. Il
en a sorti un en **`Danger`** :

```
DANGER  60  code-2fa-legitime.eml
  A5 · Nom affiché : Banque Meridien
  A5 · Adresse habituelle de ce contact : ne-pas-repondre@banque-meridien.fr
  A5 · Adresse de ce message : securite@banque-meridien.fr
```

`A5` compare le nom affiché et l'adresse, et se déclenche dès que le couple change — **sans exempter
le même domaine**. Or une organisation écrit couramment depuis plusieurs boîtes sous un seul nom
affiché : `noreply@`, `alerte@`, `securite@`, `service-client@`. La règle étant couperet (§7), chacun
de ces messages partait directement en `Danger`.

Le cas le plus coûteux est précisément celui de la fixture : le **code de double authentification**
d'une banque. C'est le message qu'il ne faut surtout pas apprendre à ignorer, et l'extension y
collait le verdict le plus grave dont elle dispose.

### Pourquoi le corpus ne le voyait pas

La fixture interdisait déjà `A5`. Mais le carnet de test
(`tests/fixtures/context/contacts.json`) ne contenait aucun contact `banque-meridien.fr` : la règle
n'avait rien à quoi se comparer, l'interdiction ne coûtait rien, et le test passait au vert sans rien
vérifier. **Une attente qui ne peut pas échouer n'est pas une attente.** Le contact manquant a été
ajouté ; le test est passé au rouge ; la correction l'a remis au vert.

### La correction

Conformément à l'ordre de préférence de l'ADR 011 — « un bug de comparaison, un domaine manquant au
catalogue, un poids trop élevé » — c'est un bug de comparaison, donc le premier cas. `A5` ne se
déclenche plus quand l'adresse nouvelle est sur le **même domaine enregistrable** que celle du
contact connu.

L'exemption ne coûte rien à la détection. Le scénario visé est un attaquant qui écrit depuis un
domaine **qu'il contrôle** ; s'il peut émettre depuis le domaine légitime, ce n'est plus `A5` qui
protège. `A5` continue de se déclencher sur ses trois fixtures, dont
`scenario-02-bec-virement.eml`, la fraude au virement qui justifie son existence.

## Conséquences

- Un cinquième contact au carnet de test, et une attente qui vérifie enfin quelque chose.
- `src/core/contact-book.ts` et ses tests ; l'adaptateur de stockage réduit à la persistance.
- La procédure de l'ADR 011 reste la bonne — c'est son étape 2 qui devient tenable.

## Ce qui reste à faire, et qui ne peut toujours pas être fait ici

Le harnais ne remplace pas le courrier. Il a été essayé sur un corpus **synthétique**, où il a
trouvé un défaut réel ; ce qu'il dira sur de vrais messages reste à voir, et c'est là que se joue le
calibrage — notamment le poids de `C10` (ADR 020), que le corpus actuel est incapable de mesurer.

Le mode d'emploi tient en une ligne : enregistrer une trentaine de messages **légitimes** depuis son
webmail dans un dossier hors du dépôt, puis
`npx tsx scripts/campagne-reelle.ts <dossier>`.
