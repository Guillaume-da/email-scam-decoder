# Journal des versions

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).
Versions selon [SemVer](https://semver.org/lang/fr/) — avant `1.0.0`, une version mineure peut
changer un comportement.

## 0.4.1 — 2026-08-09

Version de soumission au Chrome Web Store. Une seule correction visible dans le produit ; le reste
prépare le dossier.

### Corrigé

- **Du balisage Markdown s'affichait tel quel dans les fiches pédagogiques.** `C4`, `D5` et `B5`
  portaient des astérisques d'emphase — `**dans le fichier**`, `*quelqu'un*` — alors que le volet et
  le glossaire rendent du texte nu. Les trois sont reformulées de manière à garder l'accent sans
  balisage. Un test par langue interdit le retour de l'emphase ; les accents graves autour d'un nom
  de fichier restent, c'est une convention de citation lisible telle quelle.

### Ajouté

- **Les cinq captures de la fiche du store**, produites par `npm run build:screenshots` en
  1280 × 800, depuis les composants du paquet alimentés par le vrai moteur.
  `docs/store/screenshots.md` dit pourquoi elles sont rendues hors de Gmail et ce que ça coûte.
- **`Glossary` accepte `initialQuery`, `TechnicalDetails` accepte `defaultOpen`.** Uniquement pour
  le rendu statique des captures, où aucun événement de saisie ne peut être joué. Ni la page
  d'options ni le volet ne les passent : leur comportement est inchangé.

### Sécurité

- **Les treize fixtures tirées de courrier réel sont épinglées par empreinte SHA-256.** Le commit
  `d1774ab` réparait deux lignes de sujet abîmées par une passe de masquage trop gourmande, et avait
  restauré quatre de ces fichiers dans leur état d'avant masquage — ramenant un lien signé par
  destinataire. Aucun motif ne pouvait détecter ça : le masquage conserve longueur et classes de
  caractères, donc un jeton masqué a trait pour trait l'allure d'un jeton vivant. Seule l'identité
  du contenu approuvé est vérifiable. Le résidu est masqué et l'historique a été réécrit.

## 0.4.0 — 2026-08-08

Préparation de l'adaptateur par webmail annoncé au §5 de `docs/PROJET.md`. Aucune règle ne change,
aucun webmail n'est ajouté : c'est le point de montage qui cesse de connaître Gmail.

### Sécurité

- **Déni de service par le message, dans l'extraction des liens.** Trois balayages de
  `core/parsing/links.ts` coûtaient le carré de la taille du corps, tous sur la même faute : une
  fermeture cherchée depuis chaque ouverture, et relancée depuis la suivante quand elle manque.
  Mesuré sur 1 Mo de corps — 53 s pour des `<div style="display:none">` imbriqués, 7 s pour des
  ancres jamais fermées, 265 s pour des commentaires jamais fermés. Un expéditeur choisit le corps
  de son message, et le parsing s'exécute **avant** `withinLimits` : `MAX_ANALYZED_CHARS` borne ce
  que les règles voient, jamais ce que le parseur lit. Le moteur tourne dans le service worker, qui
  est mono-thread, et le brut est mis en cache : chaque réouverture du message rejouait le blocage.
  Les trois balayages sont désormais linéaires — un seul passage, un curseur qui n'avance jamais en
  arrière — pour 135 ms, 67 ms et 10 ms sur les mêmes entrées. Aucun verdict ne change.
  `tests/parsing-hostile.test.ts` tient la forme de la courbe, que `performance.test.ts` ne pouvait
  pas voir : il mesure `analyzeEmail` et appelle `parseEmail` hors de la boucle chronométrée.
- **Le brut reçu du webmail n'avait aucun plafond de taille.** Le dépôt de fichier refusait au-delà
  de dix mégaoctets ; le même message reçu dans la boîte passait. La chaîne binaire puis sa
  sérialisation JSON font payer trois fois la taille du message en mémoire. Plafond désormais commun
  aux sources, appliqué sur le `Content-Length` annoncé quand il existe — ce qu'on refuse n'entre
  alors jamais en mémoire — et après lecture sinon. Le refus est nommé dans la bannière, jamais
  confondu avec « aucun signal détecté ».
- **La frontière du service worker était franchie sur parole.** `runtime.onMessage` retypait ce qui
  arrivait sans rien vérifier. L'expéditeur est maintenant contrôlé, et la forme validée par Zod
  comme l'est `ParsedEmail` un cran plus bas — le champ `origin` décide seul d'une écriture
  persistante dans le carnet de contacts.
- **L'index du cache des bruts est construit sans prototype.** Ses clés viennent de `storage.local`
  et servaient d'index dans un objet ordinaire. Non atteignable par un message forgé ; supprimé
  quand même.

### Corrigé

- **Le carnet de contacts travaillait pour l'attaquant** (ADR 022). Le message d'usurpation est
  authentifié sur son propre compte ; tant que le vrai contact n'est pas connu, `A5` n'a rien à quoi
  le comparer, il sort à `aucun` — et **entre au carnet**. Le message suivant du vrai correspondant
  était alors accusé, l'interface désignant l'adresse de l'attaquant comme « adresse habituelle de
  ce contact ». Trouvé par la campagne en lot sur le corpus entier. Un contact ne peut désormais
  accuser qu'à partir de deux messages reçus : une apparition se fabrique, plusieurs se soutiennent
  mal. Prix assumé — usurper quelqu'un dont on n'a reçu qu'un seul message ne se voit plus.
- **`A5` sortait `Danger` sur les codes de double authentification des banques** (ADR 021). La règle
  se déclenchait dès que le nom affiché connu arrivait d'une autre adresse, **sans exempter le même
  domaine** — or une organisation écrit couramment depuis `noreply@`, `alerte@` puis `securite@`
  sous un seul nom. Règle couperet, donc verdict le plus grave, sur le message qu'il ne faut surtout
  pas apprendre à ignorer. `A5` exige désormais un domaine enregistrable différent ; elle continue de
  se déclencher sur la fraude au virement.
  - Le corpus ne pouvait pas le voir : la fixture interdisait `A5`, mais le carnet de test ne
    contenait aucun contact de cette banque. Une attente qui ne peut pas échouer n'est pas une
    attente — le contact manquant a été ajouté.

### Ajouté

- **Campagne anti-faux-positifs en lot** (ADR 021). `scripts/campagne-reelle.ts` rejoue la boucle du
  service worker — analyser d'abord, apprendre ensuite, carnet rempli dans l'ordre chronologique —
  sur un dossier de `.eml` enregistrés depuis un webmail. Il rend tenable l'étape que l'ADR 011
  laissait à une semaine de lecture de console. Il lit et n'écrit rien, et refuse un dossier situé
  dans le dépôt. C'est lui qui a trouvé le défaut de `A5` ci-dessus, au premier passage.
- **`C10` — extension de domaine à risque** (ADR 020). L'ADR 011 avait laissé un couple que rien ne
  séparait : un message frauduleux authentifié sur son propre domaine jetable, lexicalement
  indiscernable d'un vrai courrier d'assureur. Ce qui les distingue tient en trois caractères —
  `.top` contre `.fr`. La liste est construite à l'envers du réflexe : non pas « quelles extensions
  sont les plus abusées » mais « lesquelles n'apparaissent jamais dans du courrier légitime », ce
  qui en écarte délibérément `.xyz`, `.online`, `.site`, `.shop` et six autres, verrouillées par une
  fixture légitime. Poids faible, sévérité informative, jamais couperet. Mesure sur le corpus :
  43 fixtures malveillantes touchées, **zéro légitime**, score légitime maximum inchangé.
  L'écart de l'ADR 011 est réduit de dix points sans franchir le seuil, et le poids n'a **pas** été
  gonflé pour le fermer — le corpus ne contient aucun message légitime sur une extension de la
  liste, il ne peut donc pas mesurer ce que cela coûterait.
- **Import manuel d'un fichier `.eml`** dans la page d'options (ADR 019). L'utilisateur enregistre
  un message depuis son webmail et le dépose ; il est analysé par les mêmes règles, affiché dans le
  même volet, puis oublié — rien n'est mis en cache, aucune requête n'est émise. C'est la seule voie
  restante pour un courrier venu d'une boîte que l'extension ne lit pas, et l'interface dit que
  c'est un examen ponctuel, pas une surveillance.
  - **Un fichier importé n'alimente pas le carnet de contacts.** L'usage évident est de soumettre un
    message suspect : en apprendre l'expéditeur enseignerait que l'attaquant est un correspondant
    connu, et ferait taire `G1` sur l'attaque suivante. `AnalyzeRequest` porte désormais `origin`.
  - Trois refus nommés avant l'analyse — fichier vide, au-delà de 10 Mo, ne commençant pas comme un
    message — pour qu'une erreur de fichier ne se présente pas comme une panne de l'extension.

### Décidé

- **Pas d'analyse automatique dans Outlook Web** (ADR 018). Mesuré, pas supposé : le plan de données
  d'`outlook.live.com` n'est pas authentifié par les cookies. Toutes ses requêtes portent un jeton
  OAuth MSAL détenu par la page ; rejouées en same-origin avec les seuls cookies, l'API REST, EWS et
  `service.svc` répondent 401. Il n'existe aucun équivalent du `view=om` de Gmail. Reprendre le
  jeton de la page serait usurper le client first-party de Microsoft — refusé. La cible reste Gmail.

### Modifié

- **Interface `WebmailAdapter`** (`src/types/webmail-adapter.ts`) et registre
  (`src/adapters/registry.ts`). Gmail en est la seule implémentation
  (`src/adapters/gmail/adapter.ts`). Le point de montage ne choisit plus rien : il demande
  l'adaptateur qui reconnaît l'emplacement, et n'importe plus aucun fichier `adapters/gmail/`.
- **Une seule lecture du DOM par message.** Le point de montage cherchait l'élément d'ancrage et la
  source recherchait l'identifiant de son côté, séparés par un `await` dans une page que Gmail
  réécrit en continu. Rien ne garantissait qu'elles voient le même message — le §2.2 interdit
  d'attribuer à un message les preuves d'un autre.
- **Clé de cache préfixée par le fournisseur** (`gmail:0:msg-f:…`). Le cache est commun à tous les
  adaptateurs : la séparation ne peut pas reposer sur le fait que deux webmails ne choisiront jamais
  la même forme d'identifiant. L'index passe en `raw-index-v3` et **les bruts mis en cache par la
  0.3.0 sont effacés** au premier démarrage — leurs clés ne sont plus reconstructibles, les laisser
  reviendrait à abandonner du courrier dans `storage.local` sans date de péremption.
- **Ligne de confidentialité de la page d'options** : elle nommait Gmail en dur, elle nomme
  désormais les webmails déclarés au registre, avec l'intitulé exact du menu qui montre le brut.
- **Rangements.** `unwrap-view-om.ts` quitte `src/core/` pour `src/adapters/gmail/` (le format de la
  réponse `view=om` est propre à Gmail) ; seule la reconnaissance d'un message RFC 822 reste commune
  (`src/core/message-source/rfc822.ts`). `raw-cache.ts` quitte `src/adapters/gmail/` pour
  `src/adapters/cache/`, ce qui supprime l'import de la couche stockage vers l'adaptateur Gmail.

## 0.3.0 — 2026-08-08

Première version en état d'être soumise au Chrome Web Store. Aucune règle du catalogue ne change :
tout ce qui suit relève de l'emballage et de deux corrections d'honnêteté.

### Ajouté

- **Icônes** 16, 32, 48 et 128. Le manifeste n'en avait aucune ; Chrome affichait la pièce de
  puzzle grise et le store refuse une soumission sans 128 × 128. La source est un SVG versionné,
  rasterisé par `npm run build:icons`, et les PNG sont committés — la construction de l'extension ne
  doit dépendre ni du réseau ni d'un binaire natif.
- **Nom et description du manifeste en anglais**, par `_locales/`. Un test refuse la divergence avec
  les libellés de l'interface, la description au-delà de 132 caractères, et toute promesse de
  sûreté.
- **Politique de confidentialité** en français et en anglais, page d'aide, licence MIT.
- **Dossier de soumission** au Chrome Web Store dans `docs/store/`.
- **Bouton « Effacer les données locales »** dans la page d'options. Jusqu'ici la seule voie
  complète était la désinstallation : on demandait à qui veut retirer ses données de renoncer
  d'abord à l'outil. Les trois espaces — cache, carnet, exclusions — partent ensemble.
- **Trois bornes sur le cache des bruts** : 7 jours, 512 Ko par message, 4 Mo au total.
  `MAX_ENTRIES` limitait le nombre de messages, jamais leur taille, et rien n'expirait.
- **`tests/raw-cache.test.ts` et `tests/erase.test.ts`** — ni le cache des bruts ni l'effacement
  n'étaient couverts par un test.

### Corrigé

- **Deux comptes Gmail pouvaient se voir répondre le brut l'un de l'autre.** `permmsgid` n'est
  unique qu'à l'intérieur d'un compte, et la clé de cache ne portait que lui. Le défaut était
  silencieux par construction : brut valide, aucune erreur, simplement pas le bon message — donc une
  analyse attribuant à un message les preuves d'un autre. La clé porte désormais l'index de compte.
  Risque laissé ouvert par l'ADR 001 faute d'un second compte ; il se teste sans compte du tout.
- **La page d'options affirmait que l'extension n'émettait aucune requête réseau.** C'était faux :
  la lecture du message brut passe par une requête vers Gmail. La formulation dit maintenant ce qui
  est vrai et ce qui compte — aucun serveur tiers, une seule requête, vers Gmail lui-même.

### Changé

- L'index du cache des bruts passe à `raw-index-v2`. Les entrées écrites par les versions
  précédentes sont inatteignables, donc jamais évincées : elles sont effacées au premier chargement
  plutôt qu'abandonnées dans `storage.local`.
- **La trace par message ouvert ne sort plus en production.** Elle ne portait aucun contenu de
  message, mais écrivait une ligne par message — donc la liste de ce qui a été lu et du verdict
  rendu. Le témoin du monde page se tait aussi : c'était le seul journal écrit dans la console de
  Gmail elle-même, lisible par n'importe quel script de la page. Les quatre lignes de diagnostic
  restent, ce sont celles que la page d'aide demande de joindre à un signalement.
- **Le corpus a été anonymisé une seconde fois avant le dépôt public.** Les fixtures tirées de
  courrier réel avaient un destinataire remplacé, mais leurs corps gardaient des liens signés
  encore valides, des identifiants de suivi, des données de facturation et un compte GitHub réel.
  Deux d'entre eux avaient aussi fuité dans un ADR et dans des commentaires de règles.
  **L'historique git a été réécrit** pour les retirer de tous les commits. La règle est désormais
  écrite dans [`tests/fixtures/README.md`](tests/fixtures/README.md).
- L'ADR 009 est rouvert pour le seul couple nom + description du manifeste. Le reste de l'interface
  n'utilise toujours pas `chrome.i18n`.

### Décidé

- [ADR 017](docs/adr/017-publication-publique-sur-option-a.md) — publier en public sur l'option A,
  avec son critère de bascule vers l'option B. Revient sur l'engagement de l'ADR 001.

## 0.2.0 — 2026-08-08

Entrée rétrospective, écrite en 0.3.0 : le journal n'existait pas encore.

### Ajouté

- **Le volet latéral remplace la bannière** ([ADR 016](docs/adr/016-volet-lateral.md)). La bannière
  s'insérait au-dessus du courrier et le repoussait hors de l'écran ; le volet laisse le message
  lisible pendant qu'on lit le diagnostic. Une pastille dans l'en-tête annonce le niveau et le
  décompte, le volet porte le détail, un signal à la fois.

### Corrigé

Campagne anti-faux-positifs sur du courrier réel, phase 6 — un avis d'imposition authentique
sortait en `Danger` :

- cinq faux positifs sur une notification authentique de la DGFiP
  ([ADR 012](docs/adr/012-courrier-reel-premier-releve.md)) ;
- quatre faux positifs sur un reçu Stripe authentique
  ([ADR 013](docs/adr/013-courrier-reel-deuxieme-releve.md)) ;
- `C4` affirmait connaître une destination qu'elle ignorait
  ([ADR 014](docs/adr/014-c4-routeur-opaque.md)) ;
- le CSS d'un gabarit comptait comme du texte affiché
  ([ADR 015](docs/adr/015-preheader-et-texte-non-rendu.md)).

## Avant 0.2.0

Phases 0 à 6 du découpage de [`docs/PROJET.md`](docs/PROJET.md) : accès au message brut, parsing,
moteur de règles et catégories A à H, interface, options et glossaire, internationalisation FR/EN,
durcissement. Les décisions sont documentées une par une dans [`docs/adr/`](docs/adr/).
