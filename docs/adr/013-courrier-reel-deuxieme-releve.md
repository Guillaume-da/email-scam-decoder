# ADR 013 — Deuxième relevé sur du courrier réel : la chaîne de facturation

Statut : accepté · Date : 2026-08-08 · Suite de l'ADR 012

## Contexte

Deuxième message relevé en usage réel : un reçu Stripe authentique pour un abonnement Anthropic.
SPF, DKIM et DMARC en `pass`, DMARC en `p=REJECT`. Classé **`Suspect`, quatre signaux, score 69**,
dont 65 sur la seule catégorie `c-links`.

Le message est représentatif d'une chaîne d'expédition à trois étages, qui est la norme dans le
courrier transactionnel moderne : **Anthropic** facture, **Stripe** émet le reçu et trace les
clics, **Amazon SES** transporte. Trois organismes, trois domaines, et le moteur raisonnait comme
si un message légitime n'en avait qu'un.

Fixture : `tests/fixtures/legitimate/stripe-recu-anthropic.eml`, anonymisée sur le seul
destinataire, pièces jointes remplacées par des PDF témoins. Elle reproduisait les quatre signaux
et le score à l'unité près — vérifié en annulant les correctifs avant de les appliquer.

## Décision

### 1. `C7` — un routeur qui renvoie chez lui n'encode rien

`C7` signalait `58.email.stripe.com/CL0/https:%2F%2Fpay.stripe.com%2F…`. Il y a bien une URL dans
une autre, mais les deux sont sous `stripe.com`.

La combine que la règle décrit — « faire apparaître un domaine rassurant au début de l'adresse
alors que la destination réelle est cachée plus loin » — suppose deux parties : une façade et une
destination qui en diffère. Quand les deux domaines enregistrables coïncident, il n'y a pas de
façade, il y a un compteur de clics chez l'opérateur qui envoie déjà le message. La règle exige
désormais que les deux domaines diffèrent.

### 2. `C5` — Stripe entre au catalogue de marques

Stripe encaisse pour une part considérable du commerce en ligne et signe ses reçus depuis ses
propres domaines. Sans entrée au catalogue, chaque reçu de chaque éditeur de logiciel compte comme
un lien menant « chez quelqu'un d'autre ».

Même raisonnement que pour les réseaux sociaux à l'ADR 012 : un domaine du catalogue n'est contrôlé
par aucun attaquant, et les imitations restent traitées par `C1`, `C3` et `H2`. Stripe est par
ailleurs une marque massivement imitée — la fausse facture avec bouton de paiement est un gabarit
courant — donc `C1`, `C3` et `B3` y gagnent aussi.

### 3. `A7` — la liste des ESP existait, la règle ne la lisait pas

Le `Message-ID` est émis sur `email.amazonses.com`, qui figure dans `ESP_DOMAINS` depuis la
phase 2. `C5` consulte cette liste depuis toujours, pour exactement la même raison : un domaine de
prestataire d'envoi n'est pas une divergence, c'est le fonctionnement nominal.

Trois fixtures légitimes du corpus déclaraient `A7` en règle attendue — leurs `Message-ID` sont
émis sur `sendgrid.net`. Elles la déclarent maintenant en règle **interdite** : le contrat du
corpus enregistre l'amélioration au lieu de la contredire. `A7` reste couverte par sa fixture
malveillante, où l'identifiant est émis sur un domaine sans rapport ni statut d'ESP.

### 4. L'adresse d'une image n'est pas une destination

`C5` signalait `stripe-images.s3.amazonaws.com`. La preuve affichait, comme « lien complet »,
l'URL d'un fichier `.png`.

La partie texte d'un message HTML est générée automatiquement et rend les images sous la forme
`invoice illustration [https://…/invoices_invoice_illustration.png]`. `extractLinksFromText`
balaie les URL nues de cette partie : elle y voyait un lien, que plus rien ne distinguait ensuite
d'une destination cliquable. L'utilisateur, lui, n'a aucun lien — il a une illustration.

`extractLinks` reçoit désormais les images du message et exclut leurs adresses du balayage du
texte. Le domaine d'une image a son propre traitement, `F6` pour le pixel espion et `F4` pour le
message tout en image ; c'est là qu'il doit être jugé, avec les explications qui vont avec.

Conséquence sur l'ordre du parsing : les images sont extraites avant les liens, dans
`parse-email.ts`, puisque les seconds dépendent des premières.

## Conséquences

Le message sort à `aucun signal détecté`, score 0. 1069 tests verts, 91 fixtures dont 27 légitimes.

Ce relevé ajoute un motif au précédent. L'ADR 012 notait que le pied de page est l'angle mort du
corpus synthétique ; celui-ci montre que **la chaîne d'expédition en est un autre**. Les fixtures
écrites à la main ont un expéditeur ; le courrier transactionnel réel en a trois, et chaque étage
laisse une trace — un domaine de suivi, un `Message-ID` de transporteur, un domaine de facturation
— que le moteur lisait comme une divergence.

Les listes qui décident des faux positifs (`ESP_DOMAINS`, le catalogue de marques) sont bonnes ;
ce sont les règles qui ne les consultaient pas toutes. À vérifier ailleurs dans le registre : quelle
règle compare des domaines sans passer par ces listes ?
