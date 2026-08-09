# Déclaration d'usage des données

Brouillon des réponses au formulaire « Confidentialité » du tableau de bord développeur.

**Les libellés exacts des catégories changent régulièrement.** Ce document donne la position à
tenir et son argumentaire ; recopier au moment de la soumission en relisant l'intitulé affiché.

---

## Le point à trancher, et pourquoi il n'est pas évident

Le Chrome Web Store définit la **collecte** comme le fait d'obtenir des données depuis l'appareil de
l'utilisateur **et de les transmettre hors de cet appareil**. Rien n'est jamais transmis ici. La
lecture littérale du formulaire autorise donc « aucune donnée collectée ».

C'est vrai, et c'est la réponse la plus fragile qu'on puisse cocher. Pour une extension qui lit du
courrier, qui demande l'accès à `mail.google.com` et qui conserve le contenu intégral de
cinquante messages dans `storage.local`, « aucune donnée » invite le relecteur à chercher ce qu'on
lui cache — et il trouvera le cache en cinq minutes.

**Position retenue : déclarer le traitement, et laisser la politique de confidentialité expliquer
qu'il ne sort pas de la machine.** Une déclaration plus large que le strict nécessaire ne coûte
rien ; une déclaration trop étroite coûte un refus et une reprise du dossier.

## Catégories à cocher

| Catégorie | Cochée | Ce qui la justifie |
|---|---|---|
| Communications personnelles | **oui** | Le contenu du message ouvert est lu, et jusqu'à 50 messages bruts sont conservés localement — `src/adapters/cache/raw-cache.ts`. Un fichier `.eml` déposé par l'utilisateur dans la page d'options est lu de la même façon, mais **jamais conservé** — `src/ui/options/EmlImport.tsx`. |
| Informations personnelles identifiables | **oui** | Le carnet appris retient les adresses et noms affichés des correspondants — `src/adapters/storage/contact-book.ts`. |
| Informations d'authentification | non | Aucun mot de passe, aucun jeton d'utilisateur n'est lu ni conservé. Le jeton `ik` de Gmail est un identifiant de session de page, jamais stocké, utilisé le temps d'une requête. |
| Informations financières | non | — |
| Informations de santé | non | — |
| Localisation | non | — |
| Activité sur le Web | non | Aucun historique, aucune URL visitée, aucune page autre que Gmail. |
| Activité de l'utilisateur | non | Aucune mesure d'audience, aucun clic remonté, aucune statistique. |

Si le formulaire distingue « collectées » et « utilisées », et qu'aucune option ne permet de dire
« traitées localement sans transmission », cocher la catégorie et **écrire la nuance dans le champ
libre** plutôt que de décocher.

## Champ libre — usage de chaque catégorie

```
Le contenu du message ouvert est lu pour être analysé, et jusqu'à 50 messages bruts sont conservés
dans le stockage local de l'extension afin de ne pas redemander le même message à Gmail à chaque
réouverture. Les adresses et noms affichés des correspondants sont conservés localement pour
repérer qu'un expéditeur habituel écrit soudain depuis un autre domaine.

Aucune de ces données n'est transmise hors de l'appareil, à aucun destinataire. Il n'existe aucun
serveur, aucun compte et aucune mesure d'audience derrière cette extension. La désinstallation
efface l'ensemble. Le détail figure dans la politique de confidentialité liée à cette fiche.
```

## Les trois certifications

Toutes trois cochées, et toutes trois vraies sans réserve — aucune donnée ne sortant de l'appareil,
aucun de ces usages n'est matériellement possible.

- Je ne vends ni ne transfère les données utilisateur à des tiers, hors cas d'usage approuvés.
- Je n'utilise ni ne transfère les données utilisateur à des fins étrangères à la fonction unique
  déclarée de l'extension.
- Je n'utilise ni ne transfère les données utilisateur pour déterminer une solvabilité ou à des fins
  de prêt.

## Les trois URL du formulaire

| Champ | URL |
|---|---|
| Politique de confidentialité | `https://guillaume-da.github.io/email-scam-decoder/privacy/` |
| Site web de l'extension | `https://guillaume-da.github.io/email-scam-decoder/` |
| Assistance | `https://github.com/Guillaume-da/email-scam-decoder/issues` |

Le dépôt est public et Pages est actif depuis le 9 août 2026 ; les deux premières répondent 200,
la version anglaise de la politique aussi (`/privacy-en/`).

La barre oblique finale n'est pas décorative : chaque page déclare son `permalink` dans son en-tête
YAML, et c'est cette forme-là qui est servie.

Vérifier tout de même qu'elles s'ouvrent **en navigation privée**, sans authentification : une
politique derrière une connexion vaut une politique absente, et c'est le genre de chose qu'on ne
voit pas depuis un navigateur déjà connecté à GitHub.

## Fonction unique

```
Expliquer, à l'intérieur de Gmail, les techniques de fraude présentes dans le message que
l'utilisateur a ouvert.
```
