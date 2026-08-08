# ADR 001 — Accès au message brut

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 0

## Contexte

Toute la valeur du produit dépend de l'accès aux en-têtes bruts. Le DOM de Gmail ne les expose pas,
et il fait pire que les omettre : il réécrit les liens (`data-saferedirecturl`), proxifie les images
et normalise l'affichage. Les catégories B, G et H raisonnent sur les octets exacts avant toute
normalisation — le DOM en fournit une version déjà transformée.

Cible retenue avec l'utilisateur : **publication publique sur le Chrome Web Store**, avec **analyse
automatique** à l'ouverture de chaque message.

## Options évaluées

| Option | Principe | Coût de conformité | Fragilité |
|---|---|---|---|
| **A** `view=om` | requête same-origin vers « Afficher l'original », cookies de session | aucun scope OAuth, donc ni vérification Google ni CASA | endpoint non documenté |
| **B** Gmail API | `chrome.identity` + `gmail.readonly`, `format=raw` | scope **restreint** : vérification OAuth + évaluation CASA annuelle payante | nulle, API documentée |
| **C** DOM seul | scraping du rendu Gmail | aucun | fausse les preuves |
| **D** fichier `.eml` | brut fourni directement | aucun | hors ligne, pas de source runtime |

`gmail.metadata` a été écarté : il donne les en-têtes et les labels, **pas le corps ni les pièces
jointes**. Il ferait tomber les catégories C, D, E, F et six des huit surfaces de la catégorie H.

Une lecture répandue veut qu'une publication publique impose l'option B. C'est l'inverse sur l'axe
du coût : A n'utilise aucun scope OAuth et n'entre donc pas dans le périmètre CASA. L'argument en
faveur de B n'est pas financier, il est opérationnel — voir ci-dessous.

## Décision

**D d'abord, A en source runtime v1, B implémentée avant la publication publique**, les trois
derrière une interface `MessageSource` (`src/types/message-source.ts`).

- **D** (`src/core/message-source/eml-source.ts`) rend les phases 1 et 2 développables et testables
  sans Gmail, alimente le corpus, et sert de recours utilisateur si A cesse de fonctionner.
- **A** (`src/adapters/gmail/view-om-source.ts`) est la source runtime de la v1.
- **B** est ajoutée en phase 6, avant la mise en ligne. Le budget CASA est reporté, pas évité.

Le moteur ne connaît que `MessageSource` : la bascule d'une source à l'autre ne le touche pas.

## Conséquences

**Analyse automatique = garde-fous obligatoires.** Un `fetch` par ouverture de message, multiplié
par une base publique, n'est pas tenable. `src/adapters/gmail/raw-cache.ts` implémente un cache par
`permmsgid` dans `storage.local` (50 entrées, éviction du plus ancien) et un intervalle minimal de
400 ms entre requêtes.

**Échec explicite, jamais muet.** `MessageAccessError` porte une raison typée et remonte toujours
jusqu'à l'interface, qui affichera « en-têtes indisponibles ». Une dégradation silencieuse vers une
analyse DOM partielle produirait « aucun signal détecté » sur un message dont on n'a pas lu les
en-têtes — ce que le §2.2 interdit.

**Point de rupture identifié.** `ik` vit dans `window.GLOBALS`, monde page, invisible depuis le
monde isolé. Deux voies dans `src/adapters/gmail/ik.ts` : un content script `world: 'MAIN'`
(`src/entrypoints/main-world.content/`) qui répond par `postMessage`, et un repli par lecture du
source de la page. Ce script est le seul du projet à s'exécuter dans le monde de la page ; il ne lit
que `GLOBALS` et ne touche à aucun contenu de message.

**Hypothèse non vérifiée à confirmer par la matrice.** `data-legacy-message-id` est supposé
hexadécimal et converti en décimal pour former `msg-f:<id>`. La forme attendue par `view=om` n'est
pas documentée.

## Matrice de validation

À dérouler sur un compte Gmail réel. Le résultat est consigné ici.

| Cas | Vérifie | Résultat |
|---|---|---|
| message seul | chemin nominal | ✅ 2026-08-06 — RFC 822 complet, `Received`, `Authentication-Results`, `ARC-*` et double `DKIM-Signature` présents |
| fil de 5+ messages | on récupère le message *ouvert*, pas le premier du fil | ⏭ écarté 2026-08-06 — **risque ouvert**, voir ci-dessous |
| pièce jointe lourde | taille du brut, latence, mémoire | ✅ indirectement — la latence ne dépend pas de la taille |
| 2e compte (`/u/1/`) | `ik` et index corrects | ⏭ écarté 2026-08-06 |
| message en fenêtre popup | point d'injection différent | ⏭ écarté 2026-08-06 |
| e-mail punycode / non latin | l'encodage survit au transport | ⏭ écarté 2026-08-06 — couvert autrement par la phase 1 |
| interface non bureau (`/mail/mu/`, `/mail/h/`) | l'adaptateur le dit au lieu de se taire | ✅ 2026-08-06 — cas ajouté après découverte, voir ci-dessous |

Le premier cas valide d'un coup les trois maillons de l'option A : extraction de `permmsgid` depuis
le DOM, récupération de `ik` par le monde page, et requête `view=om`. C'est le risque principal de
la phase 0, et il est levé.

**Critère d'arrêt : échec sur 2 cas ou plus → bascule anticipée vers l'option B.** Dans ce cas la
phase 1 démarre quand même sur la source `.eml` pendant que B est mise en place.

## Clôture de la phase 0

Le chemin nominal est validé de bout en bout : extraction de `permmsgid` depuis le DOM,
récupération de `ik` par le monde page, requête `view=om`, déballage, RFC 822 complet avec
`Received`, `Authentication-Results`, `ARC-*` et signatures DKIM multiples. **L'option A tient.**

Quatre cas de la matrice ont été écartés sur décision de l'utilisateur pour ne pas retarder la
phase 1. Trois sont des vérifications de forme. Le quatrième ne l'est pas.

### Risque ouvert : le fil de plusieurs messages

`findOpenMessage()` retient le **dernier** élément du fil dont le corps (`.a3s`) est monté. Si Gmail
laisse plusieurs messages montés, ou si l'ordre du DOM ne suit pas l'ordre d'affichage, on récupère
le brut d'un autre message que celui affiché.

Ce n'est pas une dégradation partielle : l'extension attribuerait à un message les preuves d'un
autre — nom affiché, liens, en-têtes d'authentification. Le §8 impose d'afficher les valeurs
réelles ; les afficher sous le mauvais message est pire qu'une absence d'analyse.

Le défaut est silencieux par nature : aucune erreur n'est levée, le brut récupéré est valide, il
n'est simplement pas le bon. **À vérifier avant la phase 3**, où les preuves deviennent visibles.
Le sujet est désormais loggé pour rendre ce test réalisable en un coup d'œil.

## Risque assumé : le multi-compte n'est pas testé

Le cas `/mail/u/1/` a été écarté de la matrice faute de second compte disponible. `readAccountIndex()`
et la mémoïsation de `ik` restent donc non vérifiées hors du compte principal.

Deux points concrets à reprendre avant la publication publique, où le multi-compte est courant :

- `ik` est mémorisé pour la durée de la session. S'il diffère d'un compte à l'autre et que Gmail
  bascule sans recharger la page, le jeton mémorisé devient celui du mauvais compte. `forgetIk()`
  existe mais n'est appelé que sur rejet de la requête.
- ~~Le cache est indexé par `permmsgid` seul, sans l'index de compte. Une collision est improbable
  mais rien ne l'empêche par construction.~~ **Clos le 2026-08-08**, voir ci-dessous.

### Le cache, clos avant la publication — 2026-08-08

La clé de cache porte désormais l'index de compte : `cacheKey(accountIndex, permMsgId)` dans
`src/adapters/gmail/raw-cache.ts` est la seule à la construire, et `view-om-source.ts` l'utilise
aussi bien pour le cache que pour le `messageKey` rendu à l'interface — deux formes auraient fini
par diverger.

Le mot « improbable » ci-dessus était trop indulgent. `permmsgid` n'est unique qu'à l'intérieur d'un
compte : la collision n'était pas un aléa, c'était le comportement attendu de deux comptes ouverts
côte à côte. Et elle est silencieuse par construction — brut valide, aucune erreur, simplement le
mauvais message — donc de la même famille que le risque du fil de discussion décrit plus haut.

`tests/raw-cache.test.ts` la reproduit sans compte Gmail : deux écritures sur le même `permmsgid`
avec deux index de compte, relues à travers un module réinitialisé pour forcer le chemin persistant.

L'index de cache passe à `raw-index-v2`. Les bruts écrits par les versions précédentes sont
inatteignables — rien ne sait plus reconstruire leur clé — donc rien ne les évincerait jamais :
`forgetLegacyCache()` les efface au premier chargement, avec leur index. Laisser dans
`storage.local` le contenu intégral de cinquante messages sans moyen d'y revenir n'aurait été
descriptible dans aucune politique de confidentialité.

Le premier point, `ik` mémorisé et non invalidé au changement de compte, **reste ouvert**.

Aucun des deux n'est bloquant pour les phases 1 à 5, qui n'utilisent qu'un compte.

## Latence mesurée, et sa conséquence sur l'interface

Mesures sur Gmail réel, 2026-08-06, ventilation par étape.

| Étape | Première version | Après optimisation |
|---|---|---|
| lecture du cache | 63–176 ms | 0 |
| résolution de `ik` | 123–193 ms | 6 ms une fois, puis 0 |
| `fetch view=om` | 222–506 ms | 222–289 ms |
| déballage | 0–1 ms | 0–1 ms |
| écriture du cache | 2–237 ms | hors chemin critique |
| **total à froid** | **471–622 ms** | **261–296 ms** |
| **total en cache mémoire** | — | **0 ms** |
| **total en cache persistant** | 87 ms | **87 ms** |

Le cache mémoire est propre à la page : après un rechargement de Gmail, la première relecture d'un
message connu repasse par `storage.local` et coûte ses ~87 ms. Trois régimes, donc : 0 ms dans la
session courante, ~87 ms après rechargement, ~260 ms pour un message jamais vu.

Trois causes, toutes évitables, et aucune n'était le réseau :

- `storage.local` et `postMessage` repassent par la boucle d'événements, où ils attendent derrière
  le rendu de Gmail. D'où un cache mémoire devant le cache persistant, et un `ik` résolu une seule
  fois par session.
- Chaque message jamais vu payait une lecture `storage.local` pour apprendre qu'il n'y avait rien.
  Un index `{clé: horodatage}` chargé au démarrage répond seul.
- `evictOldest()` appelait `storage.local.get(null)`, rechargeant jusqu'à 50 bruts de plusieurs
  dizaines de kilo-octets pour ne lire que des horodatages. Remplacé par le même index.
- L'écriture du cache était attendue alors que le brut était déjà en mémoire et déjà retourné.

**La latence ne dépend pas de la taille** : 21 793 octets en 275 ms, 67 019 octets en 266 ms.
`view=om` est borné par la latence, pas par le débit. Le cas « pièce jointe lourde » de la matrice
en est allégé d'autant.

**Conséquence sur la phase 3, non prévue par la spécification.** Les ~250 ms restants sont un
aller-retour réseau incompressible. Le §8 décrit une bannière qui affiche un niveau de risque ; elle
ne peut pas attendre le brut pour apparaître. Elle doit se monter immédiatement dans un état neutre
— ni « aucun signal », ni un niveau quelconque, ce qui violerait le §2.2 — puis se remplir. Le cache
rend la relecture instantanée, donc ce coût n'est payé qu'à la première ouverture d'un message.

## Gmail sert plusieurs interfaces sous le même domaine

Découvert pendant le spike : `mail.google.com` répond sur `/mail/u/N/` (bureau), `/mail/mu/`
(mobile) et `/mail/h/` (HTML simplifié). Les sélecteurs de `dom-probe.ts` ne valent que pour la
première. Le mode appareil de DevTools suffit à basculer sur la version mobile, et un utilisateur
peut le faire délibérément.

`detectInterface()` identifie le cas et l'adaptateur le signale explicitement. Sans ce test, une
interface non prise en charge se manifestait par « 0 élément trouvé », ce qui se lit comme un
sélecteur périmé et envoie le débogage dans la mauvaise direction.

Un adaptateur mobile n'est pas prévu en v1. La bannière devra dire pourquoi elle ne s'affiche pas.

## Signaux de rupture en production

À surveiller une fois publié : taux de `MessageAccessError` par raison. `identifiers-unavailable`
signale une évolution de `GLOBALS` ou du DOM, `unexpected-response` une évolution du format de
réponse. L'un ou l'autre déclenche la bascule vers B.

## À traiter avant publication

Politique de confidentialité obligatoire sur le Chrome Web Store, déclaration d'usage des données,
justification de `host_permissions` sur `mail.google.com`. Si B est retenue, s'y ajoutent la
vérification OAuth et l'évaluation CASA annuelle.
