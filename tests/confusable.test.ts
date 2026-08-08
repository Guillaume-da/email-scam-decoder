import { describe, expect, it } from 'vitest';
import {
  deceptiveCharactersIn,
  isConfusableWith,
  isMixedScript,
  scriptsIn,
  skeleton,
  tokenize,
} from '../src/core/knowledge/confusable';
import {
  decodeTagCharacters,
  findBidiOverrides,
  findInvisibleCharacters,
  unmask,
} from '../src/core/knowledge/invisible';

/**
 * Les primitives du §H.1, et surtout les **contre-exemples** du §H.5.
 *
 * Un sous-système de caractères trompeurs se juge sur ce qu'il laisse passer, pas sur ce qu'il
 * attrape : signaler un emoji famille ou un mot persan le rend inutilisable en une journée.
 */

describe('squelette (UTS #39 §4)', () => {
  it('ramène un homoglyphe cyrillique à son prototype latin', () => {
    expect(skeleton('pаypal.com')).toBe(skeleton('paypal.com'));
  });

  it('reconnaît une usurpation : chaînes différentes, squelettes égaux', () => {
    expect(isConfusableWith('pаypal.com', 'paypal.com')).toBe(true);
  });

  it('ne signale pas une chaîne identique à elle-même', () => {
    expect(isConfusableWith('paypal.com', 'paypal.com')).toBe(false);
  });

  it('traite les substituts non cyrilliques — le point du §H.0', () => {
    // Pleine chasse et alphanumériques mathématiques visent le même prototype.
    expect(skeleton('ｐａｙｐａｌ')).toBe(skeleton('paypal'));
    expect(skeleton('𝗽𝗮𝘆𝗽𝗮𝗹')).toBe(skeleton('paypal'));
  });

  it('gère les confusions multi-caractères', () => {
    // `rn` lu comme `m` : aucune table caractère-à-caractère ne peut l'attraper.
    expect(skeleton('rnicrosoft.com')).toBe(skeleton('microsoft.com'));
  });

  it('nomme les caractères trompeurs, avec leur prototype attendu', () => {
    const hits = deceptiveCharactersIn('pаypal.com');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.codePoint).toBe('U+0430');
    expect(hits[0]?.expected).toBe('a');
  });
});

describe('mélange d’écritures', () => {
  it('détecte un mot mêlant cyrillique et latin', () => {
    expect(isMixedScript('Раypal')).toBe(true);
  });

  it('ne signale pas un mot entièrement latin', () => {
    expect(isMixedScript('paypal')).toBe(false);
  });

  it('ne signale pas un mot entièrement grec — contre-exemple du §H.5', () => {
    expect(isMixedScript('Καλημέρα')).toBe(false);
  });

  it('ne compte pas les chiffres comme une écriture à part', () => {
    // Les chiffres sont `Common` : les traiter comme un script ferait de `a1` un mot mixte.
    expect(isMixedScript('paypal2026')).toBe(false);
  });

  it('rapporte les écritures présentes, pour la preuve affichée', () => {
    expect(scriptsIn('Раypal')).toEqual(['Cyrillic', 'Latin']);
  });
});

describe('découpage en mots', () => {
  it('isole les mots d’une phrase', () => {
    expect(tokenize('Votre compte PayPal expire')).toEqual([
      'Votre',
      'compte',
      'PayPal',
      'expire',
    ]);
  });

  it('découpe une écriture sans séparateur', () => {
    // Un découpage sur les espaces rendrait un seul mot, donc systématiquement multi-script.
    expect(tokenize('日本語のテスト').length).toBeGreaterThan(1);
  });
});

describe('caractères invisibles — les exclusions du §H.5', () => {
  it('détecte une espace de largeur nulle au milieu d’un mot', () => {
    const hits = findInvisibleCharacters('mot de p​asse');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.codePoint).toBe('U+200B');
  });

  it('ne signale pas un liant entre deux emoji', () => {
    // Famille : 👨‍👩‍👧. Trois ZWJ parfaitement standards.
    expect(findInvisibleCharacters('👨‍👩‍👧')).toEqual([]);
  });

  it('ne signale pas un antiliant persan, grammaticalement obligatoire', () => {
    expect(findInvisibleCharacters('نمی‌شود')).toEqual([]);
  });

  it('ne signale pas le trait d’union conditionnel des gabarits', () => {
    expect(findInvisibleCharacters('cou­pure')).toEqual([]);
  });

  it('ne signale pas un bourrage de préheader, qui ne coupe aucun mot', () => {
    /**
     * Presque tout courrier de notification fait suivre sa phrase d'aperçu d'une alternance
     * `U+200C`-espace, pour empêcher la messagerie d'aspirer le début du corps dans la liste.
     * Une notification Google en portait 169. Entre deux espaces, un caractère invisible ne
     * sépare rien qui ne le fût déjà : il ne contourne aucun filtre lexical.
     */
    expect(findInvisibleCharacters('Complete your profile‌ ‌ ‌ ‌ ‌ ‌')).toEqual([]);
  });

  it('signale toujours l’insertion à l’intérieur d’un mot, elle', () => {
    expect(findInvisibleCharacters('mot de p‌asse')).toHaveLength(1);
    expect(findInvisibleCharacters('vir‍ement')).toHaveLength(1);
  });
});

describe('contrôles bidirectionnels', () => {
  it('détecte un forçage droite-à-gauche', () => {
    const hits = findBidiOverrides('facture‮fdp.exe');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.codePoint).toBe('U+202E');
  });

  it('ne signale pas les isolats, mécanisme moderne et correct', () => {
    expect(findBidiOverrides('⁦texte⁩')).toEqual([]);
  });
});

describe('caractères de tag', () => {
  it('décode l’ASCII invisible qu’ils transportent', () => {
    const smuggled = [...'secret'].map((c) => String.fromCodePoint(0xe0000 + c.codePointAt(0)!)).join('');
    expect(decodeTagCharacters(smuggled)).toBe('secret');
  });
});

describe('démasquage (§H.8)', () => {
  it('rend visible ce qui ne l’est pas', () => {
    expect(unmask('p​asse')).toBe('p[U+200B]asse');
    expect(unmask('facture‮fdp.exe')).toBe('facture[U+202E]fdp.exe');
  });

  it('laisse le texte ordinaire intact', () => {
    expect(unmask('votre facture')).toBe('votre facture');
  });
});
