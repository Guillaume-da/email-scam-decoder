import type { Locale } from '../core/knowledge/locale';

/**
 * Tous les textes de l'interface, dans les deux langues.
 *
 * Le §8 l'impose : « les textes pédagogiques sont dans `core/knowledge`, jamais en dur dans les
 * composants ». Ce fichier étend la règle au reste de l'interface — libellés de boutons, en-têtes de
 * tableau, états transitoires. Un composant qui contient une phrase française est un composant
 * qu'on ne peut pas traduire sans le réécrire.
 *
 * Les fonctions plutôt que des gabarits à trous : « 3 signaux détectés » et « 3 signals detected »
 * ne s'accordent pas de la même façon, et une interpolation naïve produit du « 1 signaux ».
 */

export type Strings = {
  /** Nom de l'extension, affiché en en-tête de la page d'options. */
  appName: string;

  banner: {
    /** Étiquette du bloc pour les lecteurs d'écran. */
    region: string;
    analyzing: string;
    unavailableTitle: string;
    unavailableSuffix: string;
    expand: string;
    collapse: string;
    criticalBadge: string;
    /** « 3 signaux détectés · dont 1 critique » (§8). */
    count: (total: number, critical: number) => string;
    markLegitimate: string;
    markLegitimateHint: string;
    excludedTitle: string;
    excludedBody: string;
    undo: string;
  };

  /**
   * Le volet latéral (ADR 016).
   *
   * Distinct de `banner` : la pastille et le volet ne disent pas la même chose. La pastille annonce
   * qu'il y a quelque chose à lire, le volet le donne à lire.
   */
  panel: {
    /** Étiquette du volet pour les lecteurs d'écran. */
    region: string;
    /** Sur-titre de l'en-tête sombre. */
    kicker: string;
    close: string;
    /** Étiquette de l'échelle de risque, lue par un lecteur d'écran. */
    meter: (rungs: number, total: number) => string;
    /** Liste des signaux, pour les lecteurs d'écran. */
    signals: string;
    /** Invite affichée dans le détail tant qu'aucun signal n'est sélectionné. */
    pick: string;
    /** Titres des quatre blocs du détail, en capitales. */
    evidence: string;
    technique: string;
    goal: string;
    advice: string;
    context: string;
    /** Le lien complet, replié sous la preuve. */
    fullLink: string;
    /** Ligne de pied de volet. */
    privacy: string;
    /** Pastille repliée : « Message suspect · 3 signaux ». */
    pillLabel: (level: string, total: number) => string;
    open: string;
    /** Le message ne porte aucun signal : le volet n'a rien à détailler. */
    emptyTitle: string;
    emptyBody: string;
  };

  /** Les trois tons de la liste des signaux. Voir `ui/severity.ts`. */
  severity: {
    alert: string;
    warn: string;
    info: string;
  };

  finding: {
    technique: string;
    goal: string;
    advice: string;
  };

  technical: {
    summary: string;
    rows: {
      spf: string;
      dkim: string;
      dmarc: string;
      arc: string;
      sender: string;
      replyTo: string;
      hops: string;
      links: string;
      attachments: string;
      images: string;
      score: string;
      byCategory: string;
      timings: string;
    };
    arcAbsent: string;
    arcLinks: (count: number) => string;
    linksDetail: (total: number, hidden: number) => string;
    timings: (parseMs: number, rulesMs: number) => string;
    failedRules: (count: number, ids: string) => string;
    /** Ce que l'analyse n'a pas lu. Jamais tu, jamais présenté comme une analyse complète. */
    partial: (analyzedLinks: number, totalLinks: number, textTruncated: boolean) => string;
    none: string;
  };

  options: {
    title: string;
    intro: string;
    languageSection: string;
    languageAuto: string;
    languageHint: string;
    exclusionsSection: string;
    exclusionsIntro: string;
    exclusionsEmpty: string;
    exclusionsAddress: string;
    exclusionsDomain: string;
    remove: string;
    removeLabel: (value: string) => string;
    added: (isoDate: string) => string;
    glossarySection: string;
    glossaryIntro: string;
    search: string;
    searchPlaceholder: string;
    noMatch: string;
    ruleCount: (shown: number, total: number) => string;
    /**
     * La promesse réseau, nommant les webmails pris en charge.
     *
     * Paramétrée et non figée : cette page vit hors de tout webmail, la phrase doit donc décrire le
     * registre entier. Elle codait « Gmail » en dur, ce qui la rendait fausse le jour où un second
     * adaptateur arrive — et c'est la ligne sur laquelle repose la confiance de l'utilisateur.
     */
    privacy: (providers: string) => string;
    /**
     * Import d'un `.eml` (ADR 019).
     *
     * Les textes doivent dire ce que c'est — un examen ponctuel sur un fichier exporté — sans
     * laisser croire qu'une boîte est surveillée. Quelqu'un qui croirait son courrier analysé
     * automatiquement serait moins prudent qu'avant d'installer l'extension.
     */
    importSection: string;
    importIntro: string;
    importButton: string;
    importDrop: string;
    importBusy: string;
    importAgain: string;
    /** Les trois refus nommés, pour qu'une erreur de fichier ne passe pas pour une panne. */
    importEmpty: string;
    importTooLarge: (megabytes: number) => string;
    importNotAMessage: string;
    importFailed: string;
    /** Effacement des données locales — la contrepartie concrète de la ligne `privacy`. */
    eraseSection: string;
    eraseIntro: string;
    erase: string;
    eraseConfirm: string;
    eraseCancel: string;
    eraseBusy: string;
    eraseDone: string;
    eraseFailed: string;
  };
};

const FR: Strings = {
  appName: 'Décodeur d’arnaques par e-mail',

  banner: {
    region: 'Analyse des signaux de fraude',
    analyzing: 'Analyse en cours…',
    unavailableTitle: 'En-têtes indisponibles — message non analysé',
    unavailableSuffix: 'Aucune conclusion ne peut être tirée de ce message.',
    expand: 'Voir le détail',
    collapse: 'Replier',
    criticalBadge: 'critique',
    count: (total, critical) => {
      if (total === 0) return 'aucun signal';
      const signals = total === 1 ? '1 signal détecté' : `${total} signaux détectés`;
      if (critical === 0) return signals;
      return `${signals} · dont ${critical === 1 ? '1 critique' : `${critical} critiques`}`;
    },
    markLegitimate: 'Ce message est légitime',
    markLegitimateHint:
      'Les prochains messages de cet expéditeur ne seront plus analysés. Réversible dans les options.',
    excludedTitle: 'Expéditeur marqué comme légitime',
    excludedBody:
      'Ce message n’a pas été analysé, à votre demande. L’exclusion se retire dans les options.',
    undo: 'Annuler',
  },

  panel: {
    region: 'Analyse du message',
    kicker: 'ANALYSE DU MESSAGE',
    close: 'Fermer le volet',
    meter: (rungs, total) => `Niveau de risque ${rungs} sur ${total}`,
    signals: 'Signaux détectés',
    pick: 'Choisissez un signal pour en lire le détail.',
    evidence: 'PREUVE',
    technique: 'LA COMBINE',
    goal: 'CE QU’IL CHERCHE',
    advice: 'À FAIRE',
    context: 'CONTEXTE',
    fullLink: 'Voir la valeur complète',
    privacy: 'Analyse locale · aucun contenu transmis',
    pillLabel: (level, total) =>
      total === 0 ? level : `${level} · ${total === 1 ? '1 signal' : `${total} signaux`}`,
    open: 'Voir l’analyse',
    emptyTitle: 'Aucun signal détecté',
    emptyBody:
      'Cela ne garantit pas la légitimité de ce message : l’extension n’a trouvé aucune des combines qu’elle sait reconnaître, ce qui n’est pas la même chose.',
  },

  severity: {
    alert: 'ÉLEVÉ',
    warn: 'MOYEN',
    info: 'INFO',
  },

  finding: {
    technique: 'La combine : ',
    goal: 'Ce qu’il cherche : ',
    advice: 'À faire : ',
  },

  technical: {
    summary: 'Détails techniques',
    rows: {
      spf: 'SPF',
      dkim: 'DKIM',
      dmarc: 'DMARC',
      arc: 'Chaîne ARC',
      sender: 'Expéditeur',
      replyTo: 'Adresses de réponse',
      hops: 'Serveurs traversés',
      links: 'Liens',
      attachments: 'Pièces jointes',
      images: 'Images',
      score: 'Score',
      byCategory: 'Contributions par catégorie',
      timings: 'Durées',
    },
    arcAbsent: 'absente',
    arcLinks: (count) => `${count} maillon(s)`,
    linksDetail: (total, hidden) => `${total} dont ${hidden} masqué(s)`,
    timings: (parseMs, rulesMs) => `parsing ${parseMs} ms · règles ${rulesMs} ms`,
    failedRules: (count, ids) =>
      `${count} règle(s) n’ont pas pu s’exécuter : ${ids}. L’analyse est incomplète.`,
    partial: (analyzedLinks, totalLinks, textTruncated) => {
      const parts: string[] = [];
      if (textTruncated) parts.push('le corps du message a été tronqué');
      if (analyzedLinks < totalLinks) {
        parts.push(`${analyzedLinks} liens analysés sur ${totalLinks}`);
      }
      return `Message volumineux : ${parts.join(' · ')}. L’analyse ne porte pas sur la totalité du message.`;
    },
    none: '—',
  },

  options: {
    title: 'Réglages et glossaire',
    intro:
      'Cette extension explique les techniques de fraude repérées dans le message ouvert. Elle ne rend aucun verdict et ne bloque rien.',
    languageSection: 'Langue',
    languageAuto: 'Automatique (langue du navigateur)',
    languageHint: 'S’applique à la bannière, au panneau de détail et à cette page.',
    exclusionsSection: 'Expéditeurs marqués comme légitimes',
    exclusionsIntro:
      'Les messages de ces expéditeurs ne sont plus analysés. Retirez une entrée pour reprendre l’analyse.',
    exclusionsEmpty: 'Aucune exclusion enregistrée.',
    exclusionsAddress: 'Adresse',
    exclusionsDomain: 'Domaine',
    remove: 'Retirer',
    removeLabel: (value) => `Retirer l’exclusion de ${value}`,
    added: (isoDate) => `ajoutée le ${isoDate}`,
    glossarySection: 'Glossaire des combines',
    glossaryIntro:
      'Toutes les techniques du catalogue, consultables hors contexte. Une combine par entrée, avec ce qu’elle cherche et quoi faire.',
    search: 'Rechercher',
    searchPlaceholder: 'mot-clé, identifiant de règle…',
    noMatch: 'Aucune combine ne correspond à cette recherche.',
    ruleCount: (shown, total) =>
      shown === total ? `${total} combines` : `${shown} combines sur ${total}`,
    privacy: (providers) =>
      `Analyse entièrement locale : aucun contenu de message ne quitte ce navigateur, et aucun serveur tiers n’est contacté. La seule requête émise va au webmail lui-même — celle que votre navigateur fait déjà quand vous affichez l’original du message : ${providers}.`,
    importSection: 'Examiner un message enregistré',
    importIntro:
      'Déposez un fichier .eml : il sera analysé comme un message ouvert, avec les mêmes règles. Utile pour un courrier venu d’une boîte que l’extension ne lit pas — enregistrez-le depuis votre webmail, puis déposez-le ici. Rien n’est envoyé nulle part, et le fichier n’est pas conservé.',
    importButton: 'Choisir un fichier .eml',
    importDrop: 'ou glissez le fichier ici',
    importBusy: 'Analyse…',
    importAgain: 'Examiner un autre message',
    importEmpty: 'Ce fichier est vide.',
    importTooLarge: (megabytes) =>
      `Ce fichier dépasse ${megabytes} Mo et ne peut pas être transmis à l’analyse.`,
    importNotAMessage:
      'Ce fichier ne commence pas comme un message : il ne s’agit probablement pas d’un fichier .eml.',
    importFailed: 'Le fichier n’a pas pu être lu.',
    eraseSection: 'Effacer les données locales',
    eraseIntro:
      'Efface tout ce que l’extension conserve sur cet ordinateur : le cache des messages récemment analysés, le carnet des expéditeurs déjà vus, vos exclusions et la langue choisie. Rien n’est envoyé nulle part — il n’y a rien à effacer ailleurs.',
    erase: 'Effacer les données locales',
    eraseConfirm: 'Confirmer l’effacement',
    eraseCancel: 'Annuler',
    eraseBusy: 'Effacement…',
    eraseDone: 'Données effacées. L’extension repart de zéro.',
    eraseFailed: 'L’effacement a échoué. Réessayez, ou désinstallez l’extension pour tout retirer.',
  },
};

const EN: Strings = {
  appName: 'Email scam decoder',

  banner: {
    region: 'Fraud signal analysis',
    analyzing: 'Analysing…',
    unavailableTitle: 'Headers unavailable — message not analysed',
    unavailableSuffix: 'Nothing can be concluded about this message.',
    expand: 'Show details',
    collapse: 'Collapse',
    criticalBadge: 'critical',
    count: (total, critical) => {
      if (total === 0) return 'no signal';
      const signals = total === 1 ? '1 signal detected' : `${total} signals detected`;
      if (critical === 0) return signals;
      return `${signals} · ${critical === 1 ? '1 critical' : `${critical} critical`}`;
    },
    markLegitimate: 'This message is legitimate',
    markLegitimateHint:
      'Further messages from this sender will not be analysed. Reversible in the options page.',
    excludedTitle: 'Sender marked as legitimate',
    excludedBody:
      'This message was not analysed, at your request. The exclusion can be removed in the options.',
    undo: 'Undo',
  },

  panel: {
    region: 'Message analysis',
    kicker: 'MESSAGE ANALYSIS',
    close: 'Close the panel',
    meter: (rungs, total) => `Risk level ${rungs} of ${total}`,
    signals: 'Detected signals',
    pick: 'Pick a signal to read its details.',
    evidence: 'EVIDENCE',
    technique: 'THE TECHNIQUE',
    goal: 'WHAT THEY ARE AFTER',
    advice: 'WHAT TO DO',
    context: 'CONTEXT',
    fullLink: 'Show the full value',
    privacy: 'Local analysis · nothing transmitted',
    pillLabel: (level, total) =>
      total === 0 ? level : `${level} · ${total === 1 ? '1 signal' : `${total} signals`}`,
    open: 'Show the analysis',
    emptyTitle: 'No signal detected',
    emptyBody:
      'This does not establish that the message is genuine: the extension found none of the techniques it knows how to recognise, which is not the same thing.',
  },

  severity: {
    alert: 'HIGH',
    warn: 'MEDIUM',
    info: 'INFO',
  },

  finding: {
    technique: 'The technique: ',
    goal: 'What they are after: ',
    advice: 'What to do: ',
  },

  technical: {
    summary: 'Technical details',
    rows: {
      spf: 'SPF',
      dkim: 'DKIM',
      dmarc: 'DMARC',
      arc: 'ARC chain',
      sender: 'Sender',
      replyTo: 'Reply-to addresses',
      hops: 'Servers traversed',
      links: 'Links',
      attachments: 'Attachments',
      images: 'Images',
      score: 'Score',
      byCategory: 'Contributions by category',
      timings: 'Timings',
    },
    arcAbsent: 'none',
    arcLinks: (count) => `${count} link(s)`,
    linksDetail: (total, hidden) => `${total}, ${hidden} hidden`,
    timings: (parseMs, rulesMs) => `parsing ${parseMs} ms · rules ${rulesMs} ms`,
    failedRules: (count, ids) =>
      `${count} rule(s) failed to run: ${ids}. The analysis is incomplete.`,
    partial: (analyzedLinks, totalLinks, textTruncated) => {
      const parts: string[] = [];
      if (textTruncated) parts.push('the message body was truncated');
      if (analyzedLinks < totalLinks) {
        parts.push(`${analyzedLinks} of ${totalLinks} links analysed`);
      }
      return `Large message: ${parts.join(' · ')}. The analysis does not cover the whole message.`;
    },
    none: '—',
  },

  options: {
    title: 'Settings and glossary',
    intro:
      'This extension explains the fraud techniques found in the open message. It issues no verdict and blocks nothing.',
    languageSection: 'Language',
    languageAuto: 'Automatic (browser language)',
    languageHint: 'Applies to the banner, the detail panel and this page.',
    exclusionsSection: 'Senders marked as legitimate',
    exclusionsIntro:
      'Messages from these senders are no longer analysed. Remove an entry to resume analysis.',
    exclusionsEmpty: 'No exclusions saved.',
    exclusionsAddress: 'Address',
    exclusionsDomain: 'Domain',
    remove: 'Remove',
    removeLabel: (value) => `Remove the exclusion for ${value}`,
    added: (isoDate) => `added on ${isoDate}`,
    glossarySection: 'Glossary of techniques',
    glossaryIntro:
      'Every technique in the catalogue, readable out of context. One technique per entry, with what it is after and what to do.',
    search: 'Search',
    searchPlaceholder: 'keyword, rule identifier…',
    noMatch: 'No technique matches this search.',
    ruleCount: (shown, total) => (shown === total ? `${total} techniques` : `${shown} of ${total}`),
    privacy: (providers) =>
      `Fully local analysis: no message content leaves this browser, and no third-party server is contacted. The only request made goes to the webmail itself — the one your browser already makes when you view the original of the message: ${providers}.`,
    importSection: 'Examine a saved message',
    importIntro:
      'Drop an .eml file: it is analysed like an open message, with the same rules. Useful for mail from an account the extension does not read — save it from your webmail, then drop it here. Nothing is sent anywhere, and the file is not kept.',
    importButton: 'Choose an .eml file',
    importDrop: 'or drag the file here',
    importBusy: 'Analysing…',
    importAgain: 'Examine another message',
    importEmpty: 'This file is empty.',
    importTooLarge: (megabytes) => `This file is larger than ${megabytes} MB and cannot be analysed.`,
    importNotAMessage:
      'This file does not start like a message: it is probably not an .eml file.',
    importFailed: 'The file could not be read.',
    eraseSection: 'Erase local data',
    eraseIntro:
      'Erases everything the extension keeps on this computer: the cache of recently analysed messages, the book of senders already seen, your exclusions and the chosen language. Nothing is sent anywhere — there is nothing to erase elsewhere.',
    erase: 'Erase local data',
    eraseConfirm: 'Confirm erasure',
    eraseCancel: 'Cancel',
    eraseBusy: 'Erasing…',
    eraseDone: 'Data erased. The extension starts over.',
    eraseFailed: 'Erasure failed. Try again, or uninstall the extension to remove everything.',
  },
};

export const STRINGS: Readonly<Record<Locale, Strings>> = { fr: FR, en: EN };

export function stringsFor(locale: Locale): Strings {
  return STRINGS[locale];
}
