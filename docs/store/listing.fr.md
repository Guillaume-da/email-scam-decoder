# Fiche du Chrome Web Store — français

Texte à recopier dans le tableau de bord développeur. **Ne rien écrire ici qui ne soit vrai du
code** : un relecteur compare la fiche au paquet, et le §2.2 du projet interdit de promettre une
sûreté que rien ne mesure.

---

## Nom

```
Décodeur d’arnaques par e-mail
```

Vient de `src/public/_locales/fr/messages.json`, clé `extName`. Le store affiche le nom du
manifeste ; les deux ne doivent pas diverger.

## Description courte — 132 caractères maximum

```
Explique les techniques de fraude détectées dans l’e-mail ouvert. Analyse locale, aucun serveur tiers.
```

102 caractères. Identique à la clé `extDescription` du manifeste ; `tests/i18n.test.ts` en vérifie
la longueur et refuse les mots « sûr » et « sécurisé ».

## Catégorie

**Productivité.** Pas « Sécurité » : la catégorie attire des attentes d'antivirus et de blocage, que
l'extension refuse explicitement d'endosser.

## Langue de la fiche

Français, avec une fiche anglaise en parallèle (`listing.en.md`).

---

## Description détaillée

```
Gmail sait déjà écarter le spam. Ce que personne ne fait, c'est vous montrer POURQUOI un message
est douteux — quelle combine est employée, et avec quelles valeurs exactes.

C'est ce que fait cette extension. Elle n'est ni un antispam, ni un antivirus, et elle ne rend
aucun verdict binaire. Elle explique.

CE QUE VOUS VOYEZ

Une pastille discrète s'ajoute dans l'en-tête du message ouvert : un niveau, un décompte de
signaux, un lien vers l'analyse. Le détail vit dans un volet latéral, au bord de la fenêtre — le
message reste lisible pendant que vous lisez le diagnostic.

Chaque signal est expliqué en quatre blocs :
• ce qui a été détecté, avec les valeurs réelles du message ;
• la combine employée, en français simple ;
• ce que cherche l'attaquant ;
• une action concrète.

Un onglet technique donne les résultats SPF, DKIM et DMARC, le détail des liens, et la
contribution de chaque signal au score. Une page d'options contient le glossaire complet des
techniques, consultable hors contexte.

La même page accepte un message enregistré au format .eml, pour l'examiner avec les mêmes règles.
Utile pour un courrier reçu ailleurs que dans Gmail. Le fichier est lu sur votre machine et n'est
pas conservé ; ce n'est pas une surveillance de la boîte d'où il vient.

57 RÈGLES, HUIT FAMILLES

Usurpation de l'expéditeur — le nom affiché dit « Banque », l'adresse dit autre chose.
Authentification technique — SPF, DKIM, DMARC et leur alignement, expliqués quand ils échouent.
Domaines et liens — le texte du lien face à sa vraie destination, les domaines sosies.
Pièces jointes — les formats et les combinaisons qui servent à faire exécuter quelque chose.
Ingénierie sociale — l'urgence, la menace, le secret, la demande inhabituelle.
Évasion des filtres — les procédés qui servent à passer entre les mailles.
Contexte relationnel — ce premier contact ressemble-t-il aux messages que vous recevez d'habitude ?
Caractères trompeurs — le « а » cyrillique qui se fait passer pour un « a » latin.

100 % LOCAL

L'analyse se fait dans votre navigateur. Aucun contenu de message n'est transmis à quiconque —
pas de compte, pas d'inscription, pas de serveur d'analyse, pas de mesure d'audience. Il n'existe
aucune infrastructure derrière cette extension.

Une seule requête réseau est émise, et elle va à Gmail lui-même : celle que votre navigateur fait
déjà quand vous cliquez sur « Afficher l'original ». Elle sert à lire les en-têtes techniques que
Gmail n'affiche pas dans sa page. Dire « aucune requête réseau » serait plus court, et faux — la
politique de confidentialité la décrit en détail.

CE QU'ELLE NE FAIT JAMAIS

Elle ne supprime rien, ne bloque rien, ne déplace rien, ne répond à personne à votre place. Elle
informe, c'est tout.

Et elle ne vous dira jamais qu'un message est sûr. Le niveau le plus bas s'énonce « aucun signal
détecté », suivi de « cela ne garantit pas la légitimité de ce message ». Elle ne connaît que les
techniques qu'on lui a apprises ; une arnaque peut n'en employer aucune. Un outil qui affiche un
feu vert vous apprend à faire confiance à un feu vert.

LIMITES ASSUMÉES

Un message très volumineux n'est analysé qu'en partie, et la troncature est toujours affichée.
Le calibrage repose sur un corpus de messages en grande majorité synthétiques : un courrier
légitime inhabituel peut déclencher des signaux. Vous pouvez exclure un expéditeur que vous savez
légitime, et retirer cette exclusion depuis la page d'options.

Interface bureau de Gmail uniquement. Français et anglais.

Le code est public et vérifiable.
```

**Pour coller dans le tableau de bord, utiliser `listing.fr.txt`** : même texte, paragraphes sur une
seule ligne. Le champ du store conserve les retours à la ligne, et les coupures à 100 caractères du
bloc ci-dessus se retrouveraient telles quelles dans la fiche publiée. Toute modification du texte
doit être reportée dans les deux fichiers.

---

## Ce qu'il ne faut pas écrire

- « protège », « bloque », « sécurise » — l'extension n'agit sur rien.
- « détecte tous les phishings », « 99 % » — aucun chiffre de ce genre n'est mesuré.
- « alternative à un antivirus » — faux et dangereux.
- Un logo ou un nom de marque — Gmail est cité comme cible technique, jamais comme partenaire.
  Ne pas mettre « Gmail » dans le nom de l'extension.
