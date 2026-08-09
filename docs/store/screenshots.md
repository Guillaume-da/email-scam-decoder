# Captures d'écran

Le store accepte de une à cinq captures, en **1280 × 800** ou **640 × 400**, au format PNG ou JPEG
24 bits, sans transparence. Une seule est obligatoire ; en dessous de trois, la fiche paraît vide.

Les cinq sont produites par `npm run build:screenshots`, dans
[`docs/store/screenshots/`](screenshots/). Elles sortent toutes en 1280 × 800 exactement, sans
transparence, et **ne se prennent pas à la main** : les relancer suffit à les remettre à jour.

| Fichier | Ce qu'il montre |
|---|---|
| `01-pastille.png` | La pastille au repos, sur un message classé `Danger` |
| `02-volet.png` | Le volet ouvert : niveau, liste des signaux, début du détail |
| `03-technique.png` | Le bloc technique déplié, sur un message dont DMARC échoue |
| `04-glossaire.png` | Le glossaire, recherche pré-remplie pour montrer le filtrage |
| `05-aucun-signal.png` | Ce que l'extension refuse d'affirmer sur un message légitime |

## Pourquoi elles ne montrent pas Gmail

Une capture de fiche gagnerait à montrer l'extension en situation, dans Gmail, parce que c'est la
question que se pose l'utilisateur — « à quoi ça ressemble chez moi ». Cette voie a été tentée puis
abandonnée, et il vaut mieux écrire pourquoi que de la voir reproposée à chaque fois.

Elle demande une session Gmail connectée. Le seul compte disponible est une **boîte personnelle
réelle**, où la liste des messages laisse voir des correspondants, des objets et des relations
bancaires identifiables. Or une capture de fiche est publiée mondialement et indexée, et les deux
issues sont fermées : publier ces données n'est pas envisageable, et les masquer non plus — une
capture repeinte qui ne correspond pas au produit livré est un motif de rejet, et un mensonge à
l'utilisateur.

Un compte de test dédié lèverait l'obstacle. Il faudrait alors y déposer les fixtures **par IMAP**,
en configurant le compte dans un client comme Thunderbird et en glissant les `.eml` dans un
dossier : le dépôt conserve les octets tels quels, donc les résultats SPF, DKIM et DMARC restent
ceux du message d'origine. Se faire suivre les fixtures ne marche pas — le transfert réécrit les
en-têtes, et la moitié des signaux disparaît avec eux.

Ce que les captures actuelles perdent, il faut le nommer : le contexte. Elles montrent le produit,
pas le produit *dans* Gmail. C'est un vrai manque, assumé faute de compte propre.

## Ce qu'elles ne sont pas

Ce ne sont ni des maquettes, ni des montages. Chaque image sort des **composants du paquet livré**,
avec la feuille de style du paquet, alimentés par `analyzeEmail` sur une vraie fixture du corpus.
Les valeurs affichées — niveau, score, signaux, preuves, résultats d'authentification — sont
calculées, pas écrites à la main. Si une règle change d'avis, l'image change avec elle.

Deux composants acceptent une propriété qui n'existe que pour ces captures, parce qu'une image fixe
ne peut pas recevoir d'événement : `Glossary` prend `initialQuery`, `TechnicalDetails` prend
`defaultOpen`. Ni la page d'options ni le volet ne les passent ; leur comportement est inchangé.

## Le cadrage

Deux compositions, selon la forme du composant.

- **Cadre centré, rendu en 640 × 400 à un facteur d'échelle de 2.** La pastille et le bloc technique
  sont larges et courts : dans 1280 × 800 rendus à l'échelle 1, ils se perdent au milieu du vide.
  Rendus dans un cadre CSS deux fois plus petit à double densité, ils sortent au même format
  d'image en occupant deux fois plus de place. C'est le même composant à une autre échelle de
  rendu, jamais une image agrandie.
- **Cadre aligné à droite, en 1280 × 800 à l'échelle 1.** Le volet est ancré au bord de la fenêtre
  dans Gmail, et il est plus haut que 800 pixels : il est collé à droite et débordé vers le bas,
  ce qui est exactement ce qu'on voit à l'écran.

## Éléments graphiques facultatifs

- **Petite tuile promotionnelle**, 440 × 280 : améliore le classement dans les listes. À défaut de
  visuel dédié, l'icône 128 sur le fond encre `#1c1b19` avec le nom en sable clair suffit.
- **Tuile marquee**, 1400 × 560 : réservée aux mises en avant éditoriales. Inutile ici.
