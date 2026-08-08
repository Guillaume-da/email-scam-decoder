# Justification des permissions

Le tableau de bord demande une justification par permission, plus une déclaration d'usage unique.
Les textes ci-dessous sont à recopier tels quels. Ils sont volontairement courts : chaque phrase
doit pouvoir être vérifiée dans le paquet en moins d'une minute.

Le manifeste ne déclare que ce qui suit. Il n'y a ni `tabs`, ni `activeTab`, ni `scripting`, ni
`cookies`, ni `webRequest`, ni `declarativeNetRequest`, ni `identity`, ni `<all_urls>`.

---

## `storage`

```
Conserve localement quatre choses, et rien d'autre : un cache des derniers messages bruts analysés
(50 au maximum, pour ne pas redemander à Gmail le même message à chaque réouverture), un carnet des
expéditeurs déjà vus (adresse, nom affiché, domaine d'authentification, nombre de messages) qui sert
à repérer qu'un correspondant habituel écrit soudain depuis un autre domaine, la liste des
expéditeurs que l'utilisateur a lui-même marqués comme légitimes, et la langue choisie.

Tout passe par storage.local. storage.sync est délibérément écarté : il ferait transiter ces données
par les serveurs du navigateur, et une liste d'expéditeurs est une liste de correspondants.

Fichiers concernés : src/adapters/cache/raw-cache.ts, src/adapters/storage/contact-book.ts,
src/adapters/storage/preferences.ts.
```

## Accès au site `https://mail.google.com/*`

```
C'est le seul site auquel l'extension accède, et le produit n'a de sens que là.

Deux usages. D'abord afficher l'analyse dans la page : une pastille dans l'en-tête du message et un
volet latéral, tous deux dans un Shadow DOM pour ne rien casser de l'interface de Gmail. Ensuite
lire le message brut, que le DOM de Gmail n'expose pas — il en donne une version déjà réécrite, avec
les liens passés par un redirecteur et les images proxifiées, et sans aucun en-tête
d'authentification. Or expliquer qu'un lien ne mène pas où il prétend, ou que DKIM a échoué, exige
les octets d'origine.

L'extension ne lit que le message ouvert. Elle ne parcourt pas la boîte de réception, ne lit pas les
messages fermés, et n'accède à aucun autre onglet.
```

---

## Déclaration d'usage unique

```
Expliquer, à l'intérieur de Gmail, les techniques de fraude présentes dans le message que
l'utilisateur a ouvert.
```

Une seule finalité, une seule interface, un seul site. Rien dans le paquet ne sert autre chose.

---

## Ce que l'utilisateur voit à l'installation

Chrome résume l'accès au site par « Lire et modifier vos données sur mail.google.com ». C'est la
formulation de Chrome, pas la nôtre, et elle est plus large que ce que fait l'extension — d'où
l'intérêt que la description de la fiche et la politique de confidentialité disent précisément ce
qui est lu et ce qui est écrit.

Note technique : `host_permissions` n'est pas strictement indispensable, la requête étant
same-origin depuis un content script déjà injecté sur ce domaine. Le retirer ne réduirait aucun
avertissement — la clause `content_scripts` produit déjà le même — et le garder est la déclaration
honnête de ce que fait le code.

## Le dépôt d'un fichier `.eml` ne demande aucune permission

La page d'options accepte un message enregistré, pour l'examiner avec les mêmes règles. C'est un
`<input type="file">` : le fichier est remis par l'utilisateur, comme dans n'importe quel formulaire
d'envoi. Aucune permission `downloads`, aucun accès au système de fichiers, aucun hôte supplémentaire
— et rien n'est conservé, contrairement au cache des messages Gmail. Voir
`docs/adr/019-import-eml-manuel.md`.
