# ADR 018 — Accès au message brut chez Outlook Web

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** adaptateur par webmail · **Complète l'ADR 001**

## Contexte

Le §5 de `docs/PROJET.md` annonce depuis l'origine « un adaptateur par webmail pour ajouter Outlook
Web plus tard ». L'interface `WebmailAdapter` existe désormais et Gmail en est la première
implémentation. Reste la question qui décide de tout : **peut-on obtenir le RFC 822 livré chez
Outlook sans violer le principe 1** — 100 % local, une seule requête, vers le webmail lui-même, en
same-origin, celle que le navigateur fait déjà ?

Chez Gmail, la réponse était `view=om` : une URL, les cookies de session, un `fetch` same-origin,
aucun jeton (ADR 001). L'hypothèse de travail était qu'Outlook aurait un équivalent, l'API interne
OWA `service.svc` avec son jeton anti-CSRF `X-OWA-CANARY`.

## Ce qui a été mesuré

Spike du 2026-08-08 sur `outlook.live.com`, compte grand public, Chrome 151 piloté par CDP, profil
vierge, session ouverte à la main. Observations reproduites plusieurs fois.

**1. L'entrée « Afficher la source du message » n'existe plus.** Le débordement du volet de lecture
propose `Descargar` / `Download`, qui télécharge un `.eml`. Le fichier obtenu est le **message
livré** : CRLF, chaîne `Received` complète sur quatre sauts, `Authentication-Results`
(`spf=pass`, deux `dkim=pass`, `dmarc=pass`), `Received-SPF`, `Return-Path` d'enveloppe distinct du
`From`, les deux `DKIM-Signature` intactes, structure MIME complète. 16,6 Ko pour un message dont le
volet n'affichait que le corps. **Les catégories A et B fonctionneraient sur cette matière.**

**2. Ce téléchargement ne passe par aucune requête réseau observable.** L'URL de téléchargement est
une URL `blob:`, donc fabriquée par le code de la page. En interceptant `URL.createObjectURL` on
retrouve le Blob — 17 013 octets, `application/octet-stream`, commençant par
`Received: from SJ0PR19MB6774…` — fabriqué par `owa.80993.m.js`. Au moment du clic, **aucune**
requête ne porte le MIME : ni dans le domaine Network de la page, ni dans celui des deux Web Workers
`blob:`, ni dans celui du service worker `/mail/sw.js`, ni dans `fetch`/`XHR` instrumentés depuis
`evaluateOnNewDocument`, y compris en décodant les suites base64 des réponses JSON. Le brut vient
d'un cache client alimenté plus tôt.

**3. Le point décisif : le plan de données d'Outlook n'est pas authentifié par les cookies.** Toutes
les requêtes d'OWA portent un en-tête `authorization` d'environ 1 456 caractères — un jeton d'accès
MSAL — accompagné de `x-anchormailbox`, `x-owa-sessionid`, `x-owa-urlpostdata`. Rejouées en
same-origin avec les seuls cookies, elles échouent toutes :

| Requête rejouée avec `credentials: 'same-origin'` | Réponse |
|---|---|
| `GET /api/beta/me/messages/{id}/$value` | **401** |
| `GET /api/v2.0/me/messages/{id}/$value` | **401** |
| `POST /owa/0/service.svc?action=GetItem` (`IncludeMimeContent`) | **401** |
| `POST /owa/service.svc?action=GetItem` | **401** |
| `GET /api/beta/me` | **401** |
| `GET /EWS/Exchange.asmx` | **401** |
| `GET /owa/?ItemID=…&exvsurl=1&viewmodel=ReadMessageItem` | 200, mais c'est la coquille HTML du SPA |

**4. Il n'y a pas de jeton anti-CSRF lisible.** `document.cookie` ne contient aucun `X-OWA-CANARY` :
l'hypothèse de départ était fausse pour ce build. Les cookies présents (`MSPAuth`, `MSPProf`,
`WLSSC`, `__Host-MSAAUTHP`, `msal.cache.encryption`…) servent à *obtenir* un jeton, pas à appeler
l'API.

C'est la différence de fond avec Gmail, et elle n'est pas de degré : chez Gmail la session **est**
l'autorisation ; chez Outlook la session sert à émettre une autorisation OAuth que seul le code de
la page détient.

## Options

**A — Reprendre le jeton MSAL de la page.** Un script en monde page pourrait tenter de lire le cache
MSAL. Rejetée, et pas pour sa fragilité : ce serait s'emparer d'un jeton d'accès OAuth délivré au
client first-party de Microsoft pour appeler l'API en se faisant passer pour lui. C'est le geste
d'un voleur de jetons, pas d'un lecteur de courrier. Aucune politique de confidentialité honnête ne
le décrirait, aucune revue de store ne l'accepterait, et le principe 1 ne parle pas de cela quand il
dit « la requête que votre navigateur fait déjà ».

**B — Notre propre application OAuth (Microsoft Graph, `Mail.Read`).** Techniquement la voie propre :
`GET /me/messages/{id}/$value` rend le MIME. Mais elle impose une requête vers `graph.microsoft.com`
— un serveur tiers du point de vue de l'utilisateur —, un enregistrement Azure, une vérification
d'éditeur, un consentement administrateur pour les locataires professionnels. Elle réécrit le
principe 1 et la politique de confidentialité. Écartée à l'ouverture du spike, en connaissance de
cause.

**C — Analyse depuis le DOM seul.** Interdite par le §2.2 : sans en-têtes, l'extension afficherait
« aucun signal détecté » sur un message dont elle n'a lu ni l'authentification ni le transit. Une
dégradation silencieuse est pire qu'une absence.

**D — Import manuel du `.eml`.** L'utilisateur télécharge le message depuis Outlook et le dépose
dans l'extension. `src/core/message-source/eml-source.ts` le fait déjà tourner, et le spike a montré
que le fichier produit par Outlook est complet et fidèle.

## Décision

**Pas d'analyse automatique dans Outlook Web.** L'option A est refusée par principe, la B écartée,
la C interdite. Le webmail cible reste Gmail.

**D est la seule offre honnête pour Outlook**, et elle reste à instruire : ce n'est pas une
« analyse dans Outlook », c'est un import, avec ses propres questions d'interface. Elle n'est pas
décidée ici.

Le refactoring `WebmailAdapter` est conservé. Il n'a pas été fait pour rien : il a supprimé une
lecture DOM redondante qui pouvait attribuer à un message les preuves d'un autre, préfixé les clés
de cache par fournisseur, et sorti de `src/core/` du code propre à Gmail. Le registre restera à un
seul adaptateur tant qu'un second webmail n'aura pas franchi la barrière que celui-ci vient de
manquer.

## Conséquences

- `wxt.config.ts` et les `matches` des content scripts **restent** sur `mail.google.com`. Aucune
  permission d'hôte Outlook n'est demandée — il n'y a rien à y faire.
- Le dossier store (`docs/store/permissions.md`, `listing.*`, `privacy.md`) n'a pas à être rouvert.
- `docs/PROJET.md:45` promettait Outlook « plus tard ». La promesse est corrigée : ce n'est pas une
  question de calendrier, c'est un obstacle d'architecture chez Microsoft.
- La ligne de confidentialité de la page d'options nomme désormais le registre des adaptateurs. Avec
  un seul adaptateur, elle dit « Gmail (« Afficher l'original ») » — ce qui reste exact.

## Points ouverts

- **`outlook.office.com` (Microsoft 365 professionnel) n'a pas été testé** — aucun compte
  disponible. Le modèle d'authentification y est vraisemblablement identique, puisque c'est la même
  application OWA sur la même pile MSAL, mais ce n'est **pas vérifié**. Ne pas l'écrire comme acquis.
- Microsoft peut restaurer une voie authentifiée par cookies, ou exposer un endpoint public de
  message brut. Rien ne le laisse prévoir. Cet ADR serait alors à rouvrir, pas à contourner.
- L'option D — import `.eml` — mérite sa propre décision : point d'entrée, sort du fichier déposé,
  ce que l'interface promet à quelqu'un qui n'est pas dans Gmail.
