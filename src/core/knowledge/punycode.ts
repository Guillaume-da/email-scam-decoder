/**
 * Décodage Punycode (RFC 3492).
 *
 * Écrit à la main faute d'alternative : `new URL()` rend l'hôte en ASCII, donc **encodé**, et le
 * module `punycode` de Node est déprécié et absent du navigateur. Or le §H.3 impose l'ordre
 * « décoder, analyser, puis normaliser » : sans décodage, `xn--pypal-4ve.com` est une chaîne ASCII
 * ordinaire dans laquelle aucune règle de la catégorie H ne verra jamais rien.
 *
 * C'est aussi ce qui rend la preuve affichable : montrer `pаypal.com` avec son `а` cyrillique
 * surligné, plutôt qu'un `xn--` que personne ne sait lire.
 */

const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;
const DELIMITER = '-';

function digitValue(codePoint: number): number {
  if (codePoint - 0x30 < 0x0a) return codePoint - 0x16; // 0-9
  if (codePoint - 0x41 < 0x1a) return codePoint - 0x41; // A-Z
  if (codePoint - 0x61 < 0x1a) return codePoint - 0x61; // a-z
  return BASE;
}

function adaptBias(delta: number, numPoints: number, firstTime: boolean): number {
  let adjusted = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  adjusted += Math.floor(adjusted / numPoints);

  let k = 0;
  while (adjusted > ((BASE - T_MIN) * T_MAX) >> 1) {
    adjusted = Math.floor(adjusted / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * adjusted) / (adjusted + SKEW));
}

/** Un label `xn--…` vers sa forme Unicode. Rend `null` si l'encodage est invalide. */
export function decodePunycodeLabel(label: string): string | null {
  const lower = label.toLowerCase();
  if (!lower.startsWith('xn--')) return null;

  const encoded = label.slice(4);
  const lastDelimiter = encoded.lastIndexOf(DELIMITER);
  const output: number[] = [];

  if (lastDelimiter > 0) {
    for (const character of encoded.slice(0, lastDelimiter)) {
      const code = character.codePointAt(0);
      if (code === undefined || code >= 0x80) return null; // partie littérale non ASCII
      output.push(code);
    }
  }

  let n = INITIAL_N;
  let bias = INITIAL_BIAS;
  let i = 0;
  let index = lastDelimiter > 0 ? lastDelimiter + 1 : 0;

  while (index < encoded.length) {
    const oldI = i;
    let weight = 1;

    for (let k = BASE; ; k += BASE) {
      if (index >= encoded.length) return null;
      const code = encoded.codePointAt(index);
      index += 1;
      if (code === undefined) return null;

      const digit = digitValue(code);
      if (digit >= BASE) return null;
      i += digit * weight;

      const threshold = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias;
      if (digit < threshold) break;
      weight *= BASE - threshold;
    }

    bias = adaptBias(i - oldI, output.length + 1, oldI === 0);
    n += Math.floor(i / (output.length + 1));
    i %= output.length + 1;
    output.splice(i, 0, n);
    i += 1;
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return null;
  }
}

/** `xn--pypal-4ve.com` → `pаypal.com`. Les labels non encodés sont laissés tels quels. */
export function decodePunycodeHost(host: string): string {
  return host
    .split('.')
    .map((label) => decodePunycodeLabel(label) ?? label)
    .join('.');
}

/** Le nom d'hôte contient-il au moins un label encodé ? Signal de `H7`. */
export function hasPunycodeLabel(host: string): boolean {
  return host.split('.').some((label) => label.toLowerCase().startsWith('xn--'));
}
