# Décodeur d'arnaques par e-mail

Extension Chrome qui **explique** les techniques de fraude présentes dans l'e-mail Gmail ouvert.

Ce n'est pas un filtre anti-spam et elle ne rend pas de verdict binaire. Gmail sait déjà trier le
spam ; ce que personne ne fait, c'est montrer *quelle* combine est employée, avec les valeurs
réelles du message — le nom affiché face à l'adresse réelle, le texte du lien face à sa destination,
le caractère cyrillique qui se fait passer pour un `a`.

L'analyse est **entièrement locale**. Aucun contenu de message ne quitte le navigateur, et aucun
serveur tiers n'est contacté. L'extension émet une seule requête, vers Gmail lui-même : celle que le
navigateur fait déjà quand on clique « Afficher l'original ». Elle sert à récupérer le message brut,
et son contenu ne va nulle part ailleurs — voir [Confidentialité](#confidentialité).

---

## Ce qu'elle fait

Une pastille s'ajoute dans l'en-tête du message ouvert : un niveau, un décompte, un lien vers
l'analyse.

![Pastille au niveau Danger, huit signaux, avec un lien « Voir l'analyse »](docs/screenshots/pastille.png)

Le détail vit dans un **volet latéral**, au bord de la fenêtre — le message reste lisible pendant
qu'on lit le diagnostic. Le volet liste les signaux et détaille celui qu'on sélectionne, en quatre
blocs : ce qui a été détecté (les valeurs réelles), la combine, ce que cherche l'attaquant, et une
action concrète. Un onglet technique donne les résultats SPF/DKIM/DMARC, les contributions au score
et le détail des liens. Le volet s'ouvre de lui-même à partir du niveau `Suspect` ; en dessous, la
pastille suffit. Voir [`docs/adr/016-volet-lateral.md`](docs/adr/016-volet-lateral.md).

<img src="docs/screenshots/volet.png" alt="Volet latéral : verdict Danger, liste des huit signaux, et le détail du signal sélectionné avec ses preuves" width="436">

Le niveau le plus bas ne dit pas que le message est sûr — il dit ce qui a été fait, et rien de plus.

![Pastille au niveau le plus bas : « Aucun signal détecté »](docs/screenshots/aucun-signal.png)

**57 règles** réparties en huit catégories : usurpation de l'expéditeur, authentification technique,
domaines et liens, pièces jointes, ingénierie sociale, évasion des filtres, contexte relationnel,
caractères trompeurs. La page d'options contient le glossaire complet, consultable hors contexte —
il en annonce **59**, et les deux chiffres sont justes : 57 règles actives, plus `C14` prévue et
`E10` écartée, que le glossaire liste pour ne pas laisser croire à un oubli.

<img src="docs/screenshots/glossaire.png" alt="Glossaire de la page d'options : recherche, compte de combines, et les fiches A1 à A3 détaillées" width="860">

La même page permet de **déposer un message enregistré** (`.eml`) pour l'examiner : mêmes règles,
même volet, aucune requête réseau, et le fichier n'est pas conservé. C'est la voie pour un courrier
venu d'une boîte que l'extension ne lit pas — un examen ponctuel sur un fichier que vous avez
exporté, pas une surveillance de cette boîte. Voir
[`docs/adr/019-import-eml-manuel.md`](docs/adr/019-import-eml-manuel.md).

> Ces captures sont **produites par le projet**, pas retouchées : `npm run build:screenshots` fait
> passer une fixture du corpus au moteur et rend l'interface réelle avec la feuille de style du
> paquet. Les valeurs affichées — niveau, signaux, preuves — sortent de `analyzeEmail`. Si une règle
> change d'avis, l'image change avec elle.
>
> Elles montrent l'interface **hors de Gmail**, sur fond neutre. Dans l'usage réel, la pastille
> s'insère dans l'en-tête du message et le volet se fixe au bord de la fenêtre.

### Ce qu'elle ne fait jamais

- **Elle n'affirme pas qu'un message est sûr.** Le niveau le plus bas est « aucun signal détecté »,
  suivi de « cela ne garantit pas la légitimité de ce message ». Un message qu'elle n'a pas pu lire
  est annoncé comme tel, jamais présenté comme propre.
- **Elle n'agit pas.** Pas de suppression, pas de blocage, pas de réponse automatique, pas de
  déplacement. Elle informe.
- **Elle ne contacte aucun tiers.** Sa seule requête va à Gmail lui-même, pour lire le message
  ouvert. Les données Unicode et la liste des suffixes publics sont récupérées à la construction et
  versionnées dans le dépôt, jamais au runtime.

---

## Installation (développement)

```bash
npm install
npm run dev          # lance Chrome avec l'extension chargée
```

Pour une construction distribuable :

```bash
npm run build        # produit .output/chrome-mv3/
npm run zip          # archive prête pour le Chrome Web Store
```

Puis `chrome://extensions` → « Charger l'extension non empaquetée » → `.output/chrome-mv3`.

**Si rien ne s'affiche sur un message :** vérifier l'accès au site. Sur la carte de l'extension,
« Détails » → « Accès au site » doit être sur **Automatiquement sur mail.google.com**. Chrome place
parfois ce réglage sur « Lorsque vous cliquez sur l'extension », auquel cas le script n'est injecté
qu'après un clic sur l'icône dans la barre d'outils — et la pastille semble simplement absente.

L'extension ne s'active que sur `https://mail.google.com/*`, interface bureau. Les versions mobile
(`/mail/mu/`) et HTML simplifié (`/mail/h/`) ne sont pas prises en charge : leurs sélecteurs
diffèrent, et l'extension le dit en console plutôt que de rester muette.

## Développement

```bash
npm test             # moteur, corpus et interface — le décompte exact est dans la sortie
npm run compile      # tsc --noEmit
npm run build:data   # régénère les données Unicode et la liste des suffixes publics
```

Le corpus de test — 96 messages `.eml`, dont 30 légitimes — est documenté dans
[`tests/fixtures/README.md`](tests/fixtures/README.md). Les décisions structurantes sont dans
[`docs/adr/`](docs/adr/).

### Architecture en une phrase

Le content script récupère le message brut et affiche ; le service worker parse, applique les
règles et renvoie ce qu'il faut afficher. Une règle est un fichier, une fonction pure, sans accès
au DOM ni aux API Chrome — ce qui la rend testable avec un `.eml` en entrée.

---

## Comment le message brut est obtenu

Gmail n'expose pas les en-têtes d'authentification dans son DOM. Sans eux, la moitié des règles
disparaît. L'extension fait donc une requête **same-origin** vers l'URL « Afficher l'original »
(`view=om`), avec les cookies de la session en cours — la même requête que le navigateur fait quand
vous cliquez sur ce menu.

Conséquence assumée : cet endpoint n'est pas documenté et peut changer sans préavis. L'échec est
alors explicite — « en-têtes indisponibles, message non analysé » — jamais dégradé en silence.
L'alternative, l'API Gmail avec OAuth, imposerait des scopes restreints et une évaluation de
sécurité annuelle. Le raisonnement complet est dans
[`docs/adr/001-acces-message.md`](docs/adr/001-acces-message.md).

## Confidentialité

- Aucune donnée d'e-mail ne quitte le navigateur, à aucun moment.
- Aucun serveur tiers n'est contacté, ni pendant l'analyse ni en dehors. **Une** requête réseau est
  émise, et une seule : vers `mail.google.com`, en same-origin, pour lire le message brut que Gmail
  n'expose pas dans son DOM. C'est la requête que le navigateur fait déjà quand on clique
  « Afficher l'original » ; elle n'envoie rien d'autre que l'identifiant du message ouvert, le jeton
  de session que Gmail place dans sa propre page — jamais conservé — et les cookies de la session en
  cours. Dire « aucune requête réseau » serait plus court et faux.
- Ce qui est stocké localement, via `storage.local` et jamais `storage.sync` : le carnet de
  contacts appris (adresse, nom affiché, domaine d'authentification, nombre de messages), les
  expéditeurs que vous avez marqués comme légitimes, la langue choisie, et un cache des messages
  bruts récemment analysés — contenu complet, en-têtes, corps et pièces jointes, borné à 50 entrées,
  7 jours, 4 Mo au total et 512 Ko par message. Le détail est dans
  [`docs/privacy.md`](docs/privacy.md).
- `storage.sync` est écarté délibérément : il relaie les données par les serveurs du navigateur, et
  une liste d'expéditeurs est une liste de correspondants.
- Tout se supprime depuis la page d'options, bouton « Effacer les données locales », ou en
  désinstallant l'extension. Les exclusions se retirent aussi une par une.

### Permissions demandées, et pourquoi

| Permission | Raison |
|---|---|
| `host_permissions: https://mail.google.com/*` | injecter l'interface et récupérer le message brut en same-origin |
| `storage` | carnet appris, exclusions, langue, cache des bruts — tout en local |

Aucune permission d'accès aux onglets, à l'historique, ni au réseau tiers.

---

## Limites connues

**Ce que l'extension ne voit pas.**

- Un message très volumineux n'est analysé qu'en partie : 64 ko de texte et 300 liens au maximum,
  pour tenir le budget de 150 ms. La troncature est **toujours affichée** dans les détails
  techniques — une analyse partielle ne se présente jamais comme complète.
- Une règle du catalogue reste à l'état de projet : `C14` (QR code dans une image). Elle exigerait
  une requête réseau, que le principe de localité interdit.
- `E10` (qualité de langue) est écartée : le critère produit des biais et beaucoup de faux positifs.

**Un seul webmail.** L'analyse automatique ne fonctionne que sur Gmail. Outlook Web a été mesuré et
écarté : son plan de données n'est pas authentifié par les cookies mais par un jeton OAuth que seule
sa page détient, et le reprendre reviendrait à usurper le client de Microsoft — les endpoints
répondent 401 avec les seuls cookies de session. Il n'existe pas d'équivalent du « Afficher
l'original » de Gmail. Le raisonnement complet et les mesures sont dans
[`docs/adr/018-acces-message-outlook.md`](docs/adr/018-acces-message-outlook.md) ; l'import manuel
d'un `.eml` est ce qui reste, et il suffit pour examiner un message précis.

**Ce que le calibrage ne garantit pas.** Les poids tiennent sur 96 messages, dont 30 légitimes, en
grande majorité synthétiques. La campagne anti-faux-positifs de la phase 6 a déjà fait tomber cinq
règles sur du courrier légitime réaliste — un avis d'imposition authentique sortait en `Danger`.
La campagne sur du **vrai** courrier est en cours, et chaque message relevé en corrige d'autres :
une notification de la DGFiP sortait en `Danger` avec six signaux, un reçu Stripe en `Suspect`
avec quatre, une lettre d'assureur en `Suspect` sur sa mention légale, une notification Google en
`Suspect` sur son préheader. C'est elle qui décidera si ces poids survivent. La procédure est
décrite dans [`docs/adr/011-durcissement.md`](docs/adr/011-durcissement.md), les relevés dans les
ADR [012](docs/adr/012-courrier-reel-premier-releve.md),
[013](docs/adr/013-courrier-reel-deuxieme-releve.md),
[014](docs/adr/014-c4-routeur-opaque.md) et
[015](docs/adr/015-preheader-et-texte-non-rendu.md).

Un exemple de limite assumée : un message frauduleux authentifié sur son propre domaine jetable, qui
ne fait qu'annoncer un remboursement, est lexicalement indiscernable d'un vrai courrier d'assureur.
L'extension le classe `Prudence`, pas `Suspect`. Ce qui les sépare est l'âge et le TLD du domaine.
`C10` lit désormais le TLD et creuse l'écart de dix points, sans franchir le seuil ; l'âge d'un
domaine demanderait une requête WHOIS, que le principe de localité interdit. L'ADR
[020](docs/adr/020-c10-tld-a-risque.md) dit pourquoi le poids n'a pas été gonflé pour fermer
l'écart.

---

## Publication

Le dossier de soumission est préparé : [`docs/store/`](docs/store/) contient les textes de fiche en
français et en anglais, la justification de chaque permission, les réponses au formulaire d'usage
des données, la note au relecteur et le scénario des captures d'écran. La liste de contrôle est dans
[`docs/store/README.md`](docs/store/README.md).

Ce qui était listé ici comme non résolu l'est désormais, sauf un point :

- ✅ politique de confidentialité — [`docs/privacy.md`](docs/privacy.md), FR et EN, publiable par
  GitHub Pages ;
- ✅ déclaration d'usage des données — [`docs/store/data-usage.md`](docs/store/data-usage.md) ;
- ✅ nom et description du manifeste en français **et** en anglais, par `_locales/` — l'ADR 009 a
  été rouvert pour ces deux chaînes seulement, et un test interdit aux deux sources de diverger ;
- ⚠️ **la conformité de l'accès `view=om` aux conditions d'utilisation de Google n'est établie par
  aucun avis formel.** Elle ne le sera pas avant de soumettre. La décision de publier quand même,
  ses raisons, ses mitigations et son critère de bascule sont dans
  [l'ADR 017](docs/adr/017-publication-publique-sur-option-a.md). L'ADR 001 avait promis
  l'implémentation de l'option B avant la mise en ligne ; l'ADR 017 revient sur cet engagement et
  dit ce qui le réactiverait.

Reste à faire hors dépôt : créer le dépôt public, activer Pages, prendre les captures d'écran,
ouvrir le compte développeur.

## Licence

MIT — voir [`LICENSE`](LICENSE). L'argument principal de cette extension est qu'on peut vérifier ce
qu'elle fait ; une licence permissive est la moindre des choses.

### Données tierces

Deux jeux de données sont récupérés au build, committés, et **conservent leur licence d'origine** —
la MIT du projet ne s'y substitue pas. Les notices intégrales sont dans [`NOTICE`](NOTICE).

| Donnée | Fichier généré | Licence |
|---|---|---|
| [Public Suffix List](https://publicsuffix.org/) | `src/core/knowledge/generated/public-suffix.ts` | **MPL-2.0** |
| [Unicode UTS #39](https://www.unicode.org/reports/tr39/), tables de confusables | `src/core/knowledge/generated/confusables.ts` | **Unicode License v3** |

La MPL est un copyleft *par fichier* : elle couvre le module dérivé, pas le reste du projet.

### Dépendances embarquées

Trois paquets seulement partent dans le bundle : `postal-mime` (MIT-0), `preact` (MIT) et `zod`
(MIT). `react` et `react-dom` sont aliasés vers `preact/compat` au moment du bundle et ne sont pas
embarqués ([ADR 006](docs/adr/006-runtime-de-l-interface.md)).

`npm audit --omit=dev` ne remonte **aucune vulnérabilité**. Les alertes visibles sur le dépôt
concernent l'outillage de build — `vitest`, `wxt` et leurs dépendances — qui ne part jamais chez un
utilisateur.
