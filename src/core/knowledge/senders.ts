/**
 * Routeurs, raccourcisseurs et hébergeurs — les listes qui décident des faux positifs.
 *
 * Le §7 traite l'anti-faux-positif comme une fonctionnalité à part entière, et c'est ici qu'elle
 * vit. `newsletter-sendgrid.eml` est la fixture la plus importante du corpus : sans la liste des
 * ESP, une newsletter ordinaire est classée dangereuse et l'extension est désinstallée dès le
 * premier message.
 */

/**
 * Domaines de routage et de suivi des ESP.
 *
 * Un lien vers `u4471.ct.sendgrid.net` dans un message envoyé par `boutique-lumen.fr` n'est pas un
 * lien « sans rapport avec l'expéditeur » : c'est du click-tracking, le fonctionnement normal de
 * l'ESP. `C5` les ignore et suit l'URL réellement encodée dans le paramètre.
 */
export const ESP_DOMAINS: ReadonlySet<string> = new Set([
  'sendgrid.net',
  'sendgrid.com',
  'sparkpostmail.com',
  'mailgun.org',
  'mailgun.net',
  'mailchimp.com',
  'mcsv.net',
  'list-manage.com',
  'brevo.com',
  'sendinblue.com',
  'amazonses.com',
  'mailjet.com',
  'mandrillapp.com',
  'postmarkapp.com',
  'salesforce.com',
  'exacttarget.com',
  'hubspot.com',
  'hubspotemail.net',
  'customeriomail.com',
  'sendgrid.info',
  'klaviyomail.com',
  'intercom-mail.com',
]);

/** §6 C6 — les raccourcisseurs masquent la destination réelle. */
export const URL_SHORTENERS: ReadonlySet<string> = new Set([
  'bit.ly',
  'tinyurl.com',
  'cutt.ly',
  'is.gd',
  't.co',
  'goo.gl',
  'ow.ly',
  'buff.ly',
  'rebrand.ly',
  'shorturl.at',
  'rb.gy',
  's.id',
  'lnkd.in',
  'urlz.fr',
  'tiny.cc',
]);

/**
 * §6 C13 — hébergements gratuits utilisés comme pages de collecte d'identifiants.
 *
 * Le point commun : n'importe qui y publie un formulaire en quelques minutes, sous un domaine qui
 * inspire confiance parce qu'il appartient à un grand acteur.
 */
export const FREE_HOSTING_DOMAINS: ReadonlySet<string> = new Set([
  'web.app',
  'firebaseapp.com',
  'netlify.app',
  'vercel.app',
  'pages.dev',
  'github.io',
  'gitlab.io',
  'weebly.com',
  'wixsite.com',
  'blogspot.com',
  'glitch.me',
  'repl.co',
  'herokuapp.com',
  'ipfs.io',
  'cloudflare-ipfs.com',
  'r2.dev',
  'workers.dev',
  'formspree.io',
  'jotform.com',
  'typeform.com',
  'forms.gle',
  'docs.google.com',
]);

/** §6 C10 — TLD sur-représentés dans l'hameçonnage. Poids faible, jamais un signal fort. */
export const RISKY_TLDS: ReadonlySet<string> = new Set([
  'zip',
  'mov',
  'top',
  'click',
  'icu',
  'xyz',
  'cfd',
  'sbs',
  'rest',
  'quest',
  'monster',
  'buzz',
]);

export function isEspDomain(registrableDomain: string): boolean {
  return ESP_DOMAINS.has(registrableDomain.toLowerCase());
}

export function isShortener(registrableDomain: string): boolean {
  return URL_SHORTENERS.has(registrableDomain.toLowerCase());
}

export function isFreeHosting(host: string): boolean {
  const normalized = host.toLowerCase();
  for (const domain of FREE_HOSTING_DOMAINS) {
    if (normalized === domain || normalized.endsWith(`.${domain}`)) return true;
  }
  return false;
}
