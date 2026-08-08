# ADR 022 — Le carnet travaillait pour l'attaquant

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** après ADR 021 · **Corrige `A5`**

## Contexte

Le harnais de campagne (ADR 021) a été relancé sur le corpus **entier**, malveillant compris, et non
plus sur les seules fixtures légitimes. C'est plus proche de la réalité : une boîte aux lettres reçoit
les deux, et le carnet apprend au fil de ce qui arrive.

Un message légitime en est ressorti classé **`Danger`** :

```
DANGER  70  legitimate/interne-collegue.eml
  A5 · Nom affiché : Sophie Marchand
  A5 · Adresse habituelle de ce contact : s.marchand.direction@gmail.com
  A5 · Adresse de ce message : sophie.marchand@nova-industrie.fr
  A5 · Messages déjà reçus de l'adresse habituelle : 1
```

Lire cette preuve suffit à voir le problème : l'extension désigne l'adresse de **l'attaquant** comme
l'adresse habituelle, et le collègue authentifié sur le domaine de l'entreprise comme l'imposteur.

## L'enchaînement

1. `malicious/a-identity/a5-known-contact-impersonation.eml` est le message d'attaque : « Sophie
   Marchand » `<s.marchand.direction@gmail.com>`, DKIM et DMARC valides sur `gmail.com` — l'attaquant
   envoie depuis un compte qui lui appartient réellement, rien n'est falsifié.
2. Le carnet est encore vide de ce nom : `A5` n'a **rien à quoi comparer** et ne se déclenche pas. Le
   message sort à `aucun`.
3. Étant authentifié et sans signal, il satisfait exactement la condition d'apprentissage — et
   **entre au carnet**.
4. Le lendemain, la vraie Sophie Marchand écrit depuis `sophie.marchand@nova-industrie.fr`. `A5`
   trouve un contact connu du même nom à une autre adresse, et l'accuse.

C'est mot pour mot ce que la documentation du carnet prétendait empêcher :

> *On n'apprend que des messages authentifiés et sans signal sérieux.* Sans ce filtre, le premier
> message d'hameçonnage reçu d'un domaine le rendrait « connu », et le second passerait sous les
> radars — le carnet travaillerait alors pour l'attaquant.

Le filtre existe, et il est insuffisant. Il suppose qu'un message d'hameçonnage se voie ; or celui-ci
ne se voit **que** par la règle dont il vient corrompre la source. Le tour est circulaire, et
l'attaquant n'a rien eu à falsifier pour l'exécuter : il lui a suffi d'écrire le premier.

L'exemption « même domaine enregistrable » de l'ADR 021 ne couvre pas ce cas — l'entrée empoisonnée
est sur un domaine tiers, ce qui est précisément la situation que `A5` est censée dénoncer.

## Décision

**Un contact ne peut accuser qu'à partir de deux messages reçus** (`MIN_SIGHTINGS = 2`).

Un attaquant peut fabriquer une apparition : un compte authentifié, un nom affiché, un message. En
soutenir plusieurs le rapproche du correspondant qu'il imite — davantage d'occasions d'être vu,
signalé, corrélé — ce qu'il cherche justement à éviter. Un vrai correspondant, lui, atteint le seuil
sans y penser.

C'est la correction de la **cause** au sens de l'ADR 011 : le carnet accordait une autorité pleine à
une observation unique. Ni le poids ni le seuil de score n'ont bougé.

## Ce que cela coûte

**Usurper quelqu'un dont on n'a reçu qu'un seul message ne se voit plus.** Le prix est réel, et il
n'est pas nul : c'est un fournisseur croisé une fois, un notaire, une école. Mais un lien établi sur
une seule observation est exactement ce qu'un attaquant sait fabriquer, et l'accusation portée sur
cette base est ce qui vient de classer `Danger` un collègue authentifié. Le principe 5 tranche : un
faux positif coûte plus cher qu'un faux négatif.

`A5` continue de se déclencher sur ses trois fixtures — dont `scenario-02-bec-virement.eml`, la
fraude au virement qui justifie son existence — dès lors que le carnet est celui d'un usage réel.

## Ce qui reste exposé

- **L'attaquant entre toujours au carnet.** Il ne peut plus accuser, il n'est pas refusé. S'il envoie
  deux messages authentifiés sans signal, il franchit le seuil. Refuser l'entrée demanderait de
  savoir dès le premier message que l'expéditeur n'est pas celui qu'il prétend — ce qui est la
  question posée, pas sa réponse.
- **Le démarrage à froid reste le moment fragile**, comme l'ADR 003 l'avait noté pour `G3` et `G4`.
  Sur le corpus rejoué depuis un carnet vide, `A5` ne se déclenche sur aucune fixture : personne n'y
  a encore écrit deux fois. C'est le comportement attendu et non un défaut — mais cela veut dire que
  la valeur de `A5` se construit avec l'usage, et qu'elle est nulle le premier jour.

## Conséquences sur le corpus

Le carnet de test porte désormais l'entrée empoisonnée — même nom affiché, domaine tiers, **un seul**
message reçu. Elle est déposée sur un domaine qu'aucune fixture n'emploie : sur `gmail.com`, elle
rendait ce domaine « connu » et éteignait `G1` sur deux fixtures d'attaque, ce qui aurait corrigé le
symptôme en cassant autre chose.

`legitimate/interne-collegue.eml` interdisait déjà `A5`. Comme pour le défaut de l'ADR 021,
l'interdiction ne coûtait rien tant que le carnet ne contenait pas de quoi la déclencher. Elle en
contient maintenant.
