# Dossier de soumission au Chrome Web Store

Tout ce que demande le tableau de bord développeur, rédigé d'avance. Ce dossier n'est pas publié
par GitHub Pages (`docs/_config.yml` exclut `store/`) : c'est un document de travail.

| Fichier | Contenu |
|---|---|
| [`listing.fr.md`](listing.fr.md) | Nom, descriptions et catégorie, en français |
| [`listing.en.md`](listing.en.md) | Idem, en anglais |
| [`permissions.md`](permissions.md) | Justification de chaque permission, déclaration de fonction unique |
| [`data-usage.md`](data-usage.md) | Réponses au formulaire de confidentialité et certifications |
| [`reviewer-notes.md`](reviewer-notes.md) | Note au relecteur — le monde page et la requête `view=om` |
| [`screenshots.md`](screenshots.md) | Ce qu'il faut montrer et comment obtenir chaque cas |

---

## À faire avant de soumettre

### Ce que le dépôt fournit déjà

- [x] Icônes 16, 32, 48 et 128 dans le paquet, plus le 128 comme icône de fiche
- [x] Nom et description en français et en anglais (`_locales`)
- [x] Politique de confidentialité rédigée, FR et EN
- [x] Licence
- [x] Textes de fiche, justifications de permissions, note au relecteur

### Ce qui demande une action hors dépôt

- [x] **Dépôt créé et poussé** — `Guillaume-da/email-scam-decoder`, **privé pour l'instant**
- [ ] **Basculer le dépôt en public.** C'est le verrou : GitHub Pages ne sert pas un site depuis un
      dépôt privé sans compte payant, donc pas d'URL de politique, donc pas de soumission possible.
      `gh repo edit Guillaume-da/email-scam-decoder --visibility public --accept-visibility-change-consequences`
- [ ] **Activer Pages** sur `main` / dossier `/docs` — Settings › Pages, ou
      `gh api -X POST repos/Guillaume-da/email-scam-decoder/pages -f 'source[branch]=main' -f 'source[path]=/docs'`
- [ ] **Vérifier la politique en navigation privée** :
      `https://guillaume-da.github.io/email-scam-decoder/privacy`
- [x] **Captures d'écran** — les cinq sont produites par `npm run build:screenshots`, en 1280 × 800,
      dans [`screenshots/`](screenshots/). Elles sont rendues hors de Gmail ;
      [`screenshots.md`](screenshots.md) dit pourquoi et ce que ça coûte
- [ ] **Compte développeur** Chrome Web Store, frais d'inscription unique
- [ ] **Adresse de contact vérifiée** dans le tableau de bord — obligatoire depuis 2024

### Le paquet

- [ ] `npm test` et `npm run compile` verts
- [ ] `npm run build` puis relire `.output/chrome-mv3/manifest.json` : `icons`, `default_locale`,
      version attendue, et **rien de plus** dans `permissions`
- [ ] Charger `.output/chrome-mv3/` en mode développeur et vérifier l'icône, le nom, et une analyse
      réelle de bout en bout
- [ ] `npm run zip`, et téléverser le zip de la **bonne version**

### Après la soumission

Le premier examen d'une extension qui lit du courrier prend plus longtemps que la moyenne, et une
demande de précisions est le cas normal, pas le mauvais signe. La note au relecteur existe pour y
répondre d'avance.

Deux points sur lesquels une objection est plausible, et ce qu'on répond :

- **Le content script en monde page** — 44 lignes, lit `window.GLOBALS`, ne touche à aucun contenu
  de message. Voir [`reviewer-notes.md`](reviewer-notes.md).
- **La requête `view=om`** — same-origin vers Gmail, celle du menu « Afficher l'original ». C'est le
  point le plus exposé du dossier, et il est acté dans
  [`../adr/017-publication-publique-sur-option-a.md`](../adr/017-publication-publique-sur-option-a.md),
  y compris son critère de bascule.
