/**
 * Lexiques pondérés — français.
 *
 * Le §6 l'impose : des lexiques, pas des expressions régulières éparpillées. La différence n'est pas
 * cosmétique. Un lexique se relit, se pondère, se traduit et se teste ; une regex enfouie dans une
 * règle devient intouchable.
 *
 * **Règle d'or du §6 : un seul mot-clé ne déclenche jamais un signal fort.** Chaque entrée porte un
 * poids, et une règle exige un total minimal — souvent atteignable seulement par une combinaison.
 * « Urgent » seul ne veut rien dire ; « urgent » + « sous 24h » + « suspension » veut dire quelque
 * chose.
 */

export type LexiconEntry = {
  /** Motif recherché dans le texte normalisé : minuscules, sans accents, sans invisibles. */
  pattern: RegExp;
  weight: number;
  /** Ce qui sera montré à l'utilisateur comme preuve. */
  label: string;
};

/** `E1` — urgence artificielle. */
export const URGENCY: readonly LexiconEntry[] = [
  { pattern: /\bsous\s+\d{1,2}\s*(?:h|heures?|jours?)\b/, weight: 3, label: 'délai imposé' },
  { pattern: /\bdernier\s+(?:avertissement|rappel|delai)\b/, weight: 3, label: 'dernier avertissement' },
  { pattern: /\bsuspension\s+(?:immediate|de\s+votre\s+compte)\b/, weight: 3, label: 'menace de suspension' },
  { pattern: /\b(?:immediatement|sans\s+delai|de\s+toute\s+urgence)\b/, weight: 2, label: 'injonction d’immédiateté' },
  { pattern: /\bavant\s+(?:le\s+)?\d{1,2}[\s/-]/, weight: 2, label: 'échéance datée' },
  { pattern: /\ba\s+valider\b|\ba\s+traiter\b/, weight: 2, label: 'action à effectuer' },
  { pattern: /\bexpire(?:ra)?\b/, weight: 2, label: 'expiration annoncée' },
  { pattern: /\burgen(?:t|te|ce)\b/, weight: 2, label: 'mention de l’urgence' },
  { pattern: /\baction\s+requise\b/, weight: 3, label: 'injonction d’agir' },
  { pattern: /\bdefinitivement\s+(?:supprime|desactive|bloque)/, weight: 3, label: 'menace de suppression' },
  { pattern: /\bsera\s+(?:bloque|suspendu|desactive|clotur)/, weight: 3, label: 'menace de blocage' },
];

/** `E2` — demande d'identifiants. */
export const CREDENTIALS: readonly LexiconEntry[] = [
  { pattern: /\b(?:confirmez|saisissez|renseignez|mettez\s+a\s+jour)\s+(?:votre\s+)?mot\s+de\s+passe\b/, weight: 4, label: 'demande de mot de passe' },
  { pattern: /\bvotre\s+mot\s+de\s+passe\b/, weight: 4, label: 'votre mot de passe demandé' },
  { pattern: /\bmot\s+de\s+passe\b/, weight: 2, label: 'mention du mot de passe' },
  { pattern: /\bverifiez\s+votre\s+identite\b/, weight: 3, label: 'demande de vérification d’identité' },
  { pattern: /\b(?:reactivez|debloquez|confirmez)\s+votre\s+(?:compte|acces)\b/, weight: 3, label: 'demande de réactivation' },
  { pattern: /\bidentifiants?\s+de\s+connexion\b/, weight: 3, label: 'mention des identifiants' },
  { pattern: /\bdoivent\s+etre\s+(?:verifi|confirm|mis\s+a\s+jour)/, weight: 3, label: 'mise à jour de données exigée' },
  { pattern: /\brenouvel\w+\s+de\s+(?:vos|votre)\s+acces\b/, weight: 4, label: 'renouvellement d’accès demandé' },
  { pattern: /\bse\s+reconnecter\b|\breconnectez-vous\b/, weight: 2, label: 'invitation à se reconnecter' },
];

/** `E3` — changement de coordonnées bancaires, virement. */
export const BANK_DETAILS: readonly LexiconEntry[] = [
  { pattern: /\bnouve(?:au|l|lles?)\s+(?:rib|iban)\b/, weight: 4, label: 'nouveau RIB annoncé' },
  { pattern: /\bnouvelles?\s+coordonnees\s+(?:bancaires|de\s+reglement)\b/, weight: 4, label: 'nouvelles coordonnées de règlement' },
  { pattern: /\bchangeons?\s+d[’']?etablissement\s+bancaire\b/, weight: 4, label: 'changement de banque annoncé' },
  { pattern: /\bchangement\s+de\s+(?:nos\s+|vos\s+|mes\s+)?(?:rib|iban|coordonnees\s+bancaires|banque)\b/, weight: 4, label: 'changement de coordonnées bancaires' },
  { pattern: /\b[a-z]{2}\d{2}[\s]?[a-z0-9]{4}/, weight: 2, label: 'IBAN présent dans le message' },
  { pattern: /\bvirement\b/, weight: 2, label: 'mention d’un virement' },
  { pattern: /\bmise?\s+a\s+jour\s+de\s+(?:nos|vos)\s+coordonnees\s+bancaires\b/, weight: 4, label: 'mise à jour bancaire demandée' },
  { pattern: /\bmettre\s+a\s+jour\s+(?:nos|vos)\s+coordonnees\s+bancaires\b/, weight: 4, label: 'mise à jour bancaire demandée' },
];

/** `E4` — cartes cadeaux. */
export const GIFT_CARDS: readonly LexiconEntry[] = [
  { pattern: /\bcartes?\s+cadeaux?\b/, weight: 4, label: 'mention de cartes cadeaux' },
  { pattern: /\b(?:google\s+play|apple\s+store|amazon)\s+gift\b/, weight: 4, label: 'carte cadeau nommée' },
  { pattern: /\bcodes?\s+(?:au\s+dos|de\s+la\s+carte)\b/, weight: 4, label: 'demande des codes' },
  { pattern: /\bpaysafecard\b|\bsteam\s+card\b/, weight: 4, label: 'carte prépayée nommée' },
];

/**
 * `E5` — demande de transmission d'un code à usage unique.
 *
 * **Ce lexique ne contient aucune mention de code, uniquement des demandes de transmission.** La
 * distinction est tout le sujet : « voici votre code de vérification » est la phrase que tout
 * service légitime envoie à chaque connexion, tandis que « communiquez-nous le code » n'a aucune
 * version innocente. Le lexique précédent mélangeait les deux et faisait sortir en `Danger` le
 * courrier de double authentification le plus banal (ADR 008).
 *
 * Chaque motif exige donc une construction complète — un verbe de transmission **et** le mot
 * « code » — et non un mot-clé. C'est ce qui autorise `E5`, seule du catalogue, à se déclencher sur
 * une entrée unique.
 */
export const OTP: readonly LexiconEntry[] = [
  { pattern: /\b(?:communiquez|transmettez|envoyez|renvoyez|partagez|faites\s+parvenir)[- ](?:nous|moi)\b[^.]{0,50}\bcode\b/, weight: 5, label: 'demande explicite de transmettre le code' },
  { pattern: /\bnous\s+(?:communiquer|transmettre|envoyer|faire\s+parvenir)\b[^.]{0,50}\bcode\b/, weight: 5, label: 'demande explicite de transmettre le code' },
  { pattern: /\bpar\s+retour\s+(?:de\s+)?(?:mail|email|courriel)\b[^.]{0,50}\bcode\b|\bcode\b[^.]{0,50}\bpar\s+retour\s+(?:de\s+)?(?:mail|email|courriel)\b/, weight: 5, label: 'code réclamé par retour de message' },
  { pattern: /\brepondez\b[^.]{0,50}\bcode\b/, weight: 5, label: 'code réclamé en réponse au message' },
  { pattern: /\bnous\s+(?:aurons|avons)\s+besoin\s+(?:du|de\s+votre)\s+code\b/, weight: 5, label: 'code réclamé par le prétendu service' },
];

/** `E6` — trop beau pour être vrai. */
export const TOO_GOOD: readonly LexiconEntry[] = [
  { pattern: /\bremboursement\b/, weight: 3, label: 'promesse de remboursement' },
  { pattern: /\btrop[- ]percu\b/, weight: 3, label: 'mention d’un trop-perçu' },
  { pattern: /\bvous\s+avez\s+gagne\b/, weight: 4, label: 'annonce de gain' },
  { pattern: /\b(?:loterie|tirage\s+au\s+sort|heritage)\b/, weight: 4, label: 'loterie ou héritage' },
  { pattern: /\bcolis\s+(?:en\s+attente|bloque|non\s+livre)\b/, weight: 3, label: 'colis en attente' },
  { pattern: /\bfrais\s+de\s+(?:dedouanement|livraison)\s+/, weight: 2, label: 'frais réclamés' },
  { pattern: /\bsomme\s+de\s+\d/, weight: 2, label: 'somme annoncée' },
  { pattern: /\bde\s+\d+[.,]\d{2}\s*(?:eur|euros?)\b/, weight: 2, label: 'montant précis annoncé' },
  { pattern: /\bgains?\s+(?:sont\s+)?(?:disponibles?|a\s+reclamer)\b/, weight: 4, label: 'gains annoncés' },
];

/** `E7` — formule générique alors que l'expéditeur prétend vous connaître. */
export const GENERIC_GREETING: readonly LexiconEntry[] = [
  { pattern: /\b(?:cher|chere)\s+(?:client|cliente|utilisateur|utilisatrice|abonne|membre)\b/, weight: 3, label: 'formule impersonnelle' },
  { pattern: /\bbonjour\s*,?\s*$/m, weight: 2, label: 'salutation sans nom' },
  { pattern: /\bmadame,?\s+monsieur\b/, weight: 2, label: 'formule administrative générique' },
];

/** `E8` — demande de confidentialité ou d'indisponibilité. */
export const SECRECY: readonly LexiconEntry[] = [
  { pattern: /\bn[’']?en\s+parlez\s+a\s+personne\b/, weight: 5, label: 'demande de silence' },
  { pattern: /\brestez?\s+(?:discret|confidentiel)\b/, weight: 4, label: 'demande de discrétion' },
  { pattern: /\bje\s+suis\s+en\s+(?:reunion|deplacement|conference)\b/, weight: 3, label: 'indisponibilité annoncée' },
  { pattern: /\bne\s+m[’']?appelez\s+pas\b/, weight: 4, label: 'refus du téléphone' },
  { pattern: /\brepondez[- ]moi\s+(?:uniquement\s+)?par\s+(?:mail|email)\b/, weight: 3, label: 'canal imposé' },
  { pattern: /\bstrictement\s+confidentiel\b/, weight: 3, label: 'mention de confidentialité' },
];

/** `E9` — menace ou chantage. */
export const THREAT: readonly LexiconEntry[] = [
  { pattern: /\bj[’']?ai\s+(?:filme|enregistre|pirate)\b/, weight: 5, label: 'prétendu enregistrement' },
  { pattern: /\bwebcam\b/, weight: 3, label: 'mention de la webcam' },
  { pattern: /\b(?:vos\s+contacts|votre\s+entourage|vos\s+proches)\s+(?:recevront|verront)\b/, weight: 5, label: 'menace de diffusion' },
  { pattern: /\bbitcoin\b|\bportefeuille\s+crypto\b/, weight: 3, label: 'paiement en cryptomonnaie' },
  { pattern: /\bpoursuites?\s+(?:judiciaires?|penales?)\b/, weight: 3, label: 'menace de poursuites' },
  { pattern: /\bmandat\s+d[’']?arret\b/, weight: 4, label: 'menace d’arrestation' },
];
