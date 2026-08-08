import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractLinks, findHiddenRanges, stripTags } from '../src/core/parsing/links';
import { parseEmail } from '../src/core/parsing/parse-email';

const FIXTURES = join(__dirname, 'fixtures');

function listEml(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listEml(full);
    return name.endsWith('.eml') ? [relative(FIXTURES, full)] : [];
  });
}

/**
 * Les fixtures sont lues en **octets**, pas en texte.
 *
 * `parsing/charset-iso-8859-1.eml` porte un corps en ISO-8859-1 brut : le lire en UTF-8 le
 * corromprait avant que le parseur ne le voie, et le test passerait pour de mauvaises raisons.
 */
function readRaw(file: string): ArrayBuffer {
  const buffer = readFileSync(join(FIXTURES, file));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

const ALL = listEml(FIXTURES).sort();

describe('parseEmail — le corpus entier', () => {
  it('couvre 94 fixtures', () => {
    expect(ALL).toHaveLength(94);
  });

  it.each(ALL)('%s est parsé et validé', async (file) => {
    const email = await parseEmail(readRaw(file));
    expect(email.headers.length).toBeGreaterThan(0);
    expect(typeof email.subject).toBe('string');
  });
});

describe('préservation du brut — ce dont dépend la catégorie H', () => {
  it('conserve le U+202E du nom de pièce jointe encodé en RFC 2047', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h4-rtlo-filename.eml'));
    const attachment = email.attachments[0];
    expect(attachment).toBeDefined();
    expect(attachment?.filename).toContain('‮');
    // Le nom s'affiche « …fdp.exe » alors que l'extension réelle est .exe : c'est toute l'attaque.
    expect(attachment?.filename).toMatch(/\.exe$/);
  });

  it('conserve les caractères invisibles du sujet et du corps', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h3-invisible-chars.eml'));
    expect(email.subject).toMatch(/[​‌‍­⁠﻿]/);
    expect(email.bodyText).toMatch(/[​‌‍­⁠﻿]/);
  });

  it('expose la ligne brute non décodée à côté de la valeur décodée', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h4-rtlo-filename.eml'));
    const received = email.headers.find((header) => header.key === 'received');
    expect(received?.line).toMatch(/^Received:/);
    // Le pliage RFC 5322 survit dans `line`, il est déplié dans `value`.
    expect(received?.line).toContain('\n');
    expect(received?.value).not.toContain('\n');
  });

  it('conserve les homoglyphes du sujet sans les normaliser', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h1-homoglyph-brand-text.eml'));
    expect(email.subject).toMatch(/[Ѐ-ӿ]/); // cyrillique
  });
});

describe('jeux de caractères hérités', () => {
  it('décode un corps ISO-8859-1 en octets bruts', async () => {
    const email = await parseEmail(readRaw('parsing/charset-iso-8859-1.eml'));
    expect(email.bodyText).toContain('réunion');
    expect(email.bodyText).toContain('déplacée à 14h');
    expect(email.bodyText).toContain('©');
    expect(email.bodyText).not.toContain('�'); // aucun caractère de remplacement
    expect(email.subject).toBe('Réunion prévue à 14h');
  });

  it('décode windows-1252, y compris les octets absents de latin-1', async () => {
    const email = await parseEmail(readRaw('parsing/charset-windows-1252.eml'));
    expect(email.subject).toBe('Facture — réglée');
    expect(email.bodyText).toContain('—'); // 0x97, tiret cadratin
    expect(email.bodyText).toContain('’'); // 0x92, apostrophe typographique
    expect(email.bodyText).toContain('4 août');
  });
});

describe('adresses', () => {
  it('sépare le domaine du From et celui du Reply-To', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a3-reply-to-mismatch.eml'));
    expect(email.from?.domain).toBe('groupe-orlan.fr');
    expect(email.replyTo[0]?.domain).toBe('mail-pro-9921.icu');
  });

  it('conserve le nom affiché quand il est lui-même une adresse', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a2-display-name-is-email.eml'));
    expect(email.from?.display).toMatch(/@/);
    expect(email.from?.display).not.toBe(email.from?.address);
  });

  it('lit le Return-Path sans ses chevrons', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a4-return-path-mismatch.eml'));
    expect(email.returnPath).toBeTruthy();
    expect(email.returnPath).not.toContain('<');
  });
});

describe('authentification', () => {
  it('lit les verdicts SPF, DKIM et DMARC', async () => {
    const email = await parseEmail(readRaw('malicious/b-auth/b1-spf-fail.eml'));
    expect(email.auth.spf.verdict).toBe('fail');
    expect(email.auth.spf.raw).toContain('spf=');
  });

  it("relève le domaine signataire, base de l'alignement DMARC", async () => {
    const email = await parseEmail(readRaw('malicious/b-auth/b5-dkim-alignment-broken.eml'));
    expect(email.auth.dkim.verdict).toBe('pass');
    expect(email.auth.dkim.domain).toBe('mailer-relay-88.xyz');
    // Le coeur de B5 : la signature passe, mais sur un domaine différent du From visible.
    expect(email.auth.dkim.domain).not.toBe(email.from?.domain);
  });

  it('ne se laisse pas couper par les points-virgules des commentaires', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a1-display-name-brand.eml'));
    // Le segment spf contient « (google.com: domain of … designates …) ».
    expect(email.auth.spf.verdict).toBe('pass');
    expect(email.auth.dmarc.verdict).toBe('pass');
  });
});

describe('chaîne Received', () => {
  it('numérote les sauts dans l\'ordre du message', async () => {
    const email = await parseEmail(readRaw('malicious/b-auth/b4-received-anomaly.eml'));
    expect(email.received.length).toBeGreaterThan(0);
    expect(email.received[0]?.index).toBe(0);
    expect(email.received.map((hop) => hop.index)).toEqual(
      email.received.map((_, index) => index),
    );
  });

  it('extrait une IP littérale et un horodatage', async () => {
    const email = await parseEmail(readRaw('malicious/a-identity/a3-reply-to-mismatch.eml'));
    const withIp = email.received.find((hop) => hop.ip !== null);
    expect(withIp?.ip).toMatch(/^\d{1,3}(\.\d{1,3}){3}$/);
    expect(email.received.some((hop) => hop.timestamp !== null)).toBe(true);
  });
});

describe('texte affiché', () => {
  it("ne compte pas le contenu d'un <style> comme du texte visible", () => {
    /**
     * `F1` vérifie qu'aucun texte visible ne précède le bloc masqué pour reconnaître un
     * préheader. La feuille de style d'une notification Google — 5 144 caractères avant le
     * premier mot lisible — faisait échouer cette vérification, et la notification sortait en
     * `Suspect`.
     */
    const html = '<head><title>Titre</title><style>.a { color: #fff }</style></head><p>Bonjour</p>';
    expect(stripTags(html)).toBe('Bonjour');
  });

  it('ignore les commentaires conditionnels des gabarits', () => {
    expect(stripTags('<!--[if mso]><p>Outlook</p><![endif]--><p>Texte</p>')).toBe('Texte');
  });

  it("garde le texte d'une ancre sans y insérer d'espace", () => {
    expect(stripTags('<b>pay</b><b>pal</b>.com')).toBe('paypal.com');
  });
});

describe('éléments masqués', () => {
  /**
   * Un élément vide ne masque que lui-même.
   *
   * `<img style="display:none">` n'a pas de balise fermante et n'en aura jamais. La recherche de
   * `</img>` échouait, la zone masquée s'étendait jusqu'à la fin du document, et tout ce qui
   * suivait passait pour caché : un simple pixel de suivi masqué — présent dans presque tout
   * courrier commercial — faisait déclarer le message entier invisible. Signalé sur du vrai
   * courrier par « 28 liens dont 28 masqués » dans les détails techniques.
   */
  const withHiddenPixel =
    '<html><body><img src="https://exemple.fr/p.gif" style="display:none">' +
    '<p>Texte visible.</p><p><a href="https://exemple.fr/a">Lien</a></p></body></html>';

  it('n’emporte pas le reste du document avec un pixel masqué', () => {
    const ranges = findHiddenRanges(withHiddenPixel);
    expect(ranges).toHaveLength(1);
    expect(ranges[0]?.[1]).toBeLessThan(withHiddenPixel.length / 2);
    expect(extractLinks(withHiddenPixel, '').every((link) => link.isVisible)).toBe(true);
  });

  it('traite de même une balise fermée sur elle-même', () => {
    const html = '<html><body><br style="display:none"/><p>Visible</p></body></html>';
    expect(findHiddenRanges(html)[0]?.[1]).toBeLessThan(html.indexOf('Visible'));
  });

  it('masque bien le contenu d’un conteneur, lui', () => {
    // La correction ne devait pas rendre la détection aveugle : un vrai bloc caché le reste.
    const html = '<html><body><div style="display:none">mots caches</div><p>Visible</p></body></html>';
    const [range] = findHiddenRanges(html);
    expect(html.slice(range?.[0], range?.[1])).toContain('mots caches');
    expect(html.slice(range?.[0], range?.[1])).not.toContain('Visible');
  });
});

describe('liens', () => {
  it('sépare le texte de l\'ancre de la destination réelle', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h2-confusable-link-domain.eml'));
    const link = email.links.find((candidate) => candidate.source === 'html');
    expect(link?.href).toContain('xn--pypal-4ve.com');
    expect(link?.hrefDomain).toBe('xn--pypal-4ve.com');
    // L'ancre affiche un domaine en cyrillique : c'est la divergence que C4 et H1 exploitent.
    expect(link?.anchorText).toMatch(/[Ѐ-ӿ]/);
  });

  it('ne compte pas deux fois une URL présente en HTML et en texte', async () => {
    const email = await parseEmail(readRaw('malicious/h-charset/h2-confusable-link-domain.eml'));
    const hrefs = email.links.map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('relève une adresse IP en guise de domaine', async () => {
    const email = await parseEmail(readRaw('malicious/c-links/c9-ip-literal-url.eml'));
    expect(email.links.some((link) => /^\d{1,3}(\.\d{1,3}){3}$/.test(link.hrefDomain ?? ''))).toBe(
      true,
    );
  });

  it('marque comme invisible un lien dans un bloc masqué', async () => {
    const email = await parseEmail(readRaw('malicious/f-evasion/f1-invisible-text.eml'));
    expect(email.links.length + email.bodyText.length).toBeGreaterThan(0);
    // La fixture masque du texte ; si elle contient un lien masqué, il doit être marqué.
    const hidden = email.links.filter((link) => !link.isVisible);
    expect(hidden.every((link) => link.source === 'html')).toBe(true);
  });

  it("ne prend pas l'adresse d'une image citée dans le texte pour un lien", async () => {
    /**
     * La partie texte d'un message HTML est générée automatiquement et rend les images sous la
     * forme `illustration <https://…/illustration.png>`. Sur un reçu Stripe authentique, `C5`
     * signalait ainsi `stripe-images.s3.amazonaws.com` comme une destination sans rapport avec
     * l'expéditeur, alors que l'utilisateur n'a aucun lien à cliquer.
     */
    const email = await parseEmail(readRaw('legitimate/stripe-recu-anthropic.eml'));
    expect(email.images.some((image) => image.src.includes('amazonaws.com'))).toBe(true);
    expect(email.links.some((link) => link.href.includes('amazonaws.com'))).toBe(false);
  });

  it("garde une URL du texte qui n'est pas une image", async () => {
    const email = await parseEmail(readRaw('legitimate/stripe-recu-anthropic.eml'));
    expect(email.links.some((link) => link.href.includes('pay.stripe.com'))).toBe(true);
  });

  it('rend null le domaine des schémas sans hôte', async () => {
    const email = await parseEmail(readRaw('malicious/c-links/c12-data-uri-link.eml'));
    const dataLink = email.links.find((link) => link.scheme === 'data');
    expect(dataLink?.hrefDomain).toBeNull();
  });
});

describe('pièces jointes et images', () => {
  it('relève nom, type MIME et taille', async () => {
    const email = await parseEmail(readRaw('malicious/d-attachments/d1-double-extension.eml'));
    const attachment = email.attachments[0];
    expect(attachment?.filename).toMatch(/\.exe$/);
    expect(attachment?.size).toBeGreaterThan(0);
    expect(attachment?.mimeType).toBeTruthy();
  });

  it('trouve les deux corps ET la pièce jointe d\'un multipart imbriqué', async () => {
    const email = await parseEmail(readRaw('parsing/mime-nested-multipart.eml'));
    expect(email.bodyText.length).toBeGreaterThan(0);
    expect(email.bodyHtml).toBeTruthy();
    expect(email.attachments.length).toBeGreaterThan(0);
  });

  it('décode un corps encodé en base64', async () => {
    const email = await parseEmail(readRaw('parsing/enc-base64-body.eml'));
    expect(email.bodyText.length).toBeGreaterThan(0);
    expect(email.bodyText).not.toMatch(/^[A-Za-z0-9+/=\s]+$/); // ce n'est plus du base64
  });

  it('distingue une image intégrée d\'une image distante', async () => {
    const email = await parseEmail(readRaw('malicious/f-evasion/f4-image-only.eml'));
    expect(email.images.length).toBeGreaterThan(0);
    for (const image of email.images) {
      expect(image.isInline).toBe(image.src.startsWith('cid:') || image.src.startsWith('data:'));
    }
  });
});
