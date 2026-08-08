# ADR 017 — Publier en public sur l'option A

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** 6 · **Révise l'ADR 001**

## Contexte

L'ADR 001 se termine par un engagement : « **B** est ajoutée en phase 6, avant la mise en ligne ».
L'option B, c'est l'API Gmail avec `chrome.identity` et le scope `gmail.readonly`. Elle n'est pas
implémentée, et la cible retenue avec l'utilisateur reste la **publication publique** sur le Chrome
Web Store.

Il faut donc trancher explicitement : implémenter B avant de soumettre, ou publier sur A. Laisser la
contradiction en l'état serait le pire des trois — l'ADR 001 dirait une chose, le dépôt en ferait
une autre, et personne ne saurait laquelle est la décision.

## Décision

**Publier sur l'option A.** L'option B n'est pas abandonnée : elle est conditionnée, et son critère
de déclenchement est écrit plus bas.

Trois raisons, dans l'ordre de leur poids.

**1. Le coût de B est un coût récurrent, sur un outil sans revenu.** `gmail.readonly` est un scope
restreint : publication publique = vérification OAuth par Google, puis **évaluation CASA annuelle**,
facturée, à refaire chaque année. L'ADR 001 le notait déjà en écartant l'idée reçue selon laquelle
une publication publique imposerait B — c'est l'inverse sur l'axe du coût, A n'entrant pas dans le
périmètre CASA faute de scope OAuth. Ce qui a changé depuis, c'est seulement qu'il faut payer, ou
non, maintenant.

**2. B ne supprime pas le risque, elle le déplace.** L'argument en faveur de B est opérationnel, pas
juridique : un endpoint documenté ne disparaît pas sans préavis. Mais B demande à l'utilisateur un
écran de consentement OAuth pour lire l'intégralité de sa boîte, là où A ne lit que le message déjà
ouvert à l'écran. Pour une extension dont l'argument principal est la sobriété, réclamer
`gmail.readonly` sur toute la boîte est un recul de confidentialité réel, échangé contre une
stabilité d'ingénierie.

**3. A n'invente rien.** La requête `view=om` est celle que le navigateur émet quand l'utilisateur
clique sur « Afficher l'original », avec ses propres cookies, sur son propre courrier, à son
initiative — l'ouverture d'un message. Aucune donnée ne sort de la machine, aucun contournement
d'authentification, aucun accès à ce que l'utilisateur ne pouvait pas déjà voir.

## Ce qu'on assume, sans le maquiller

- **L'endpoint n'est pas documenté.** Il peut changer ou disparaître sans préavis, et l'extension
  cesserait alors d'analyser. C'est un risque de panne, et il est déjà traité : `MessageAccessError`
  porte une raison typée, l'interface affiche « en-têtes indisponibles, message non analysé », et
  rien n'est jamais dégradé en « aucun signal détecté » (§2.2).
- **La conformité aux CGU de Google n'est pas établie par un avis formel.** Personne n'a validé que
  cet usage est autorisé pour une distribution publique. On publie en connaissance de cause, pas en
  ayant vérifié.
- **Le calibrage n'est pas terminé.** La campagne anti-faux-positifs sur du courrier réel est en
  cours (ADR 011 à 015) et a déjà fait tomber plusieurs règles. Publier fige des poids devant de
  vrais utilisateurs. C'est acceptable parce que l'outil explique et ne juge pas, et parce qu'un
  faux positif y coûte une explication de trop, pas un message perdu — l'extension n'agit sur rien.

## Mitigations déjà en place

Elles ne relèvent pas de la déclaration d'intention, elles sont dans le code :

- **Cache de 50 messages** (`raw-cache.ts`) : un même brut n'est jamais redemandé.
- **Intervalle minimal de 400 ms** entre deux requêtes (`throttle`).
- **Une requête par message ouvert**, jamais de parcours de boîte, jamais de préchargement.
- **Aucune donnée sortante.** Le volume vers Gmail est celui d'un utilisateur qui cliquerait
  « Afficher l'original » sur chaque message qu'il ouvre.
- **Échec explicite**, jamais silencieux.

La note au relecteur (`docs/store/reviewer-notes.md`) expose tout cela d'avance plutôt que de
laisser le trouver.

## Critère de bascule

Cette décision n'est pas définitive, et elle nomme d'avance ce qui la renverse. **L'un des trois
suffit :**

1. **Gmail bloque ou casse `view=om`** de façon durable — l'extension n'a plus de source runtime.
2. **Google objecte formellement**, au refus de la fiche ou après publication.
3. **La fiche est retirée** du store pour ce motif.

La réponse est alors binaire : implémenter l'option B — le budget CASA était reporté, pas évité —
ou retirer la fiche. Pas de troisième voie, et surtout pas de contournement du blocage : chercher à
rétablir un accès que Gmail a fermé sortirait du cadre que cet ADR accepte.

## Alternatives écartées

**Implémenter B avant de soumettre.** Reporte la publication de plusieurs semaines et engage un coût
annuel pour un outil qui n'a pas encore un utilisateur. Le bon moment pour payer une conformité
récurrente est celui où quelque chose en dépend.

**Publier en « non répertorié ».** Réduit l'exposition, mais ne supprime ni la revue Google ni la
question des CGU — et supprime en revanche l'essentiel de l'intérêt de publier. La cible arrêtée
avec l'utilisateur est publique.

**Renoncer aux en-têtes bruts et se contenter du DOM.** L'option C de l'ADR 001, écartée pour la
raison qui n'a pas bougé : le DOM de Gmail fournit une version déjà réécrite du message, et une
analyse fondée là-dessus décrit la transformation, pas le message.
