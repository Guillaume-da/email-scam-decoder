# Captures d'écran

Le store accepte de une à cinq captures, en **1280 × 800** ou **640 × 400**, au format PNG ou JPEG
24 bits, sans transparence. Une seule est obligatoire ; en dessous de trois, la fiche paraît vide.
Le 1280 × 800 est le bon choix — c'est le format affiché en grand.

**Ne pas confondre avec les captures du README.** `npm run build:screenshots` produit déjà quatre
images de l'interface réelle, rendues hors de Gmail sur fond neutre
([`docs/screenshots/`](../screenshots/)). Elles conviennent au dépôt, **pas à la fiche du store** :
celle-ci doit montrer l'extension en situation, dans Gmail, sinon elle ne répond pas à la question
que se pose l'utilisateur — « à quoi ça ressemble chez moi ». Les captures du store demandent donc
Gmail ouvert dans un vrai navigateur, avec un vrai message.

Ce document décrit exactement quoi montrer et comment obtenir chaque cas.

## Avant de commencer

- Fenêtre à **1280 × 800** exactement, sinon la capture sera rééchantillonnée et les textes
  baveront. Dans les outils de développement de Chrome, mode appareil, dimensions personnalisées.
- **Thème clair.** Le volet a un thème sombre, mais la fiche se lit mieux en clair et c'est ce que
  la majorité des comptes affiche.
- **Anonymiser.** Aucune adresse réelle, aucun nom réel, aucune photo de contact, aucun objet de
  message identifiable dans la liste de gauche. Le plus simple est un compte Gmail de test dédié.
- **Ne rien retoucher d'autre.** Une capture repeinte qui ne correspond pas au produit livré est un
  motif de rejet, et un mensonge à l'utilisateur.

## Comment obtenir un message qui déclenche les signaux voulus

Les fixtures du corpus (`tests/fixtures/`) sont des `.eml` complets, en-têtes compris. Se les
**faire suivre** ne marche pas : le transfert réécrit les en-têtes, et les résultats SPF, DKIM et
DMARC deviennent ceux du transfert, pas ceux du message d'origine — donc la moitié des signaux
disparaît.

La bonne méthode est de **déposer le message brut par IMAP**, qui conserve les octets tels quels :
configurer le compte de test dans un client comme Thunderbird, puis glisser le fichier `.eml` dans
un dossier. Gmail l'affichera avec ses en-têtes d'origine, et `view=om` les rendra intacts.

À défaut, les captures 1, 2 et 3 peuvent être prises sur de vrais messages douteux reçus sur le
compte de test — c'est le matériau de la campagne des ADR 012 à 015. La capture 4 ne demande aucun
message.

---

## Capture 1 — La pastille dans le message *(la plus importante)*

**Ce qu'elle montre :** l'extension au repos, discrète, dans l'en-tête d'un message ouvert.
C'est la vignette que verront les gens ; elle doit répondre à « à quoi ça ressemble chez moi ».

- Message au niveau **Prudence** ou **Suspect**, volet fermé.
- Cadrer sur l'en-tête du message et le début du corps. La pastille doit être nette et centrale.
- Fixture suggérée : `tests/fixtures/legitimate/transporteur-livraison.eml` pour un cas sobre, ou
  `malicious/scenarios/scenario-01-colis-laposte.eml` pour un cas parlant.

## Capture 2 — Le volet ouvert sur un signal expliqué

**Ce qu'elle montre :** le produit réel — l'explication en quatre blocs, avec les valeurs du
message.

- Volet ouvert, un signal sélectionné dans la liste, ses quatre blocs visibles : ce qui a été
  détecté, la combine, ce que cherche l'attaquant, l'action.
- Choisir un signal **visuellement évident** : un nom affiché qui usurpe une marque (`A1`) ou un
  lien dont le texte ment sur la destination (`C1`). Éviter un signal purement technique, illisible
  sur une image.
- Le message doit rester visible à gauche : c'est l'argument du volet latéral.
- Fixture suggérée : `malicious/scenarios/scenario-03-impots-remboursement.eml`.

## Capture 3 — L'onglet technique

**Ce qu'elle montre :** qu'il y a de la matière sous l'explication, pour le public qui se demande
sur quoi elle repose.

- Onglet technique du volet : résultats SPF, DKIM et DMARC, contributions au score, détail des
  liens.
- Un message dont l'authentification **échoue** est plus parlant qu'un message qui passe.
- Fixture suggérée : `malicious/b-auth/` — n'importe laquelle des règles `B`.

## Capture 4 — Le glossaire *(aucun message nécessaire)*

**Ce qu'elle montre :** le versant pédagogique, et qu'on peut consulter tout le catalogue hors de
tout message. Ne pas réécrire le compte à la main ici : le glossaire l'affiche depuis `CATALOG`.

- Page d'options, section glossaire, avec une recherche saisie pour montrer le filtrage.
- Se prend directement sur `chrome-extension://<id>/options.html`, sans Gmail.

## Capture 5 — L'absence de signal *(optionnelle, et honnête)*

**Ce qu'elle montre :** ce que l'extension refuse de dire. C'est un argument de confiance rare sur
une fiche de store.

- Un message légitime, avec « Aucun signal détecté » et sa légende « cela ne garantit pas la
  légitimité de ce message ».
- Fixture suggérée : `tests/fixtures/legitimate/interne-collegue.eml`.

---

## Où les ranger

Dans `docs/store/screenshots/`, nommées `01-pastille.png` … `05-aucun-signal.png`. Le dossier n'est
pas publié par GitHub Pages (`docs/_config.yml` exclut `store/`).

## Éléments graphiques facultatifs

- **Petite tuile promotionnelle**, 440 × 280 : améliore le classement dans les listes. À défaut de
  visuel dédié, l'icône 128 sur le fond encre `#1c1b19` avec le nom en sable clair suffit.
- **Tuile marquee**, 1400 × 560 : réservée aux mises en avant éditoriales. Inutile ici.
