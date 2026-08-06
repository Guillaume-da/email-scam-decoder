/**
 * Extensions et types de pièces jointes — le socle de la catégorie D.
 *
 * La détection porte sur la **structure** : nom, extension, type MIME déclaré. Jamais sur le
 * contenu, que l'extension n'analyse pas et n'exécute pas.
 */

/** Exécutables et scripts : le fichier fait quelque chose au lieu de contenir quelque chose. */
export const EXECUTABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  'exe', 'scr', 'bat', 'cmd', 'com', 'pif', 'js', 'jse', 'vbs', 'vbe', 'wsf', 'wsh',
  'ps1', 'psm1', 'lnk', 'hta', 'msi', 'msp', 'cpl', 'jar', 'reg', 'inf', 'application',
  'gadget', 'apk', 'app', 'sh', 'run',
]);

/** Formats Office porteurs de macros, formats hérités compris. */
export const MACRO_EXTENSIONS: ReadonlySet<string> = new Set([
  'docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'potm', 'xlam', 'ppam',
  'doc', 'xls', 'ppt', 'xla', 'xlt', 'pot',
]);

/** Images disque : elles contournent le marquage de provenance de Windows. */
export const DISK_IMAGE_EXTENSIONS: ReadonlySet<string> = new Set([
  'iso', 'img', 'vhd', 'vhdx', 'dmg', 'udf',
]);

export const ARCHIVE_EXTENSIONS: ReadonlySet<string> = new Set([
  'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'cab', 'ace', 'arj',
]);

/** Extensions inoffensives qu'une double extension utilise comme façade. */
export const DECOY_EXTENSIONS: ReadonlySet<string> = new Set([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'jpg', 'jpeg', 'png', 'gif',
  'csv', 'rtf', 'odt', 'ods', 'html', 'htm', 'xml', 'json', 'mp3', 'mp4', 'avi',
]);

/** Toutes les extensions d'un nom de fichier, de la plus interne à la plus externe. */
export function extensionsOf(filename: string): string[] {
  const parts = filename.toLowerCase().split('.');
  return parts.length <= 1 ? [] : parts.slice(1);
}

export function lastExtensionOf(filename: string): string {
  return extensionsOf(filename).at(-1) ?? '';
}

/**
 * Une double extension : une façade inoffensive suivie d'une extension dangereuse.
 *
 * `facture.pdf.exe` s'affiche souvent `facture.pdf` — Windows masque les extensions connues par
 * défaut depuis des décennies, et c'est ce réglage que la combine exploite.
 */
export function findDoubleExtension(filename: string): { decoy: string; real: string } | null {
  const extensions = extensionsOf(filename);
  if (extensions.length < 2) return null;

  const real = extensions.at(-1);
  const decoy = extensions.at(-2);
  if (real === undefined || decoy === undefined) return null;
  if (!DECOY_EXTENSIONS.has(decoy)) return null;
  if (!EXECUTABLE_EXTENSIONS.has(real) && !MACRO_EXTENSIONS.has(real)) return null;

  return { decoy, real };
}

/**
 * Le corps donne-t-il un mot de passe pour ouvrir une archive ?
 *
 * Une archive chiffrée empêche l'antivirus d'inspecter son contenu. Fournir le mot de passe dans le
 * message annule tout le bénéfice supposé du chiffrement : la protection ne vise pas un tiers, elle
 * vise l'analyse.
 */
const PASSWORD_HINT =
  /\b(?:mot\s+de\s+passe|motdepasse|mdp|password|pass\s*:|code\s+d[’']?acc[èe]s)\b/i;

export function mentionsPassword(body: string): boolean {
  return PASSWORD_HINT.test(body);
}
