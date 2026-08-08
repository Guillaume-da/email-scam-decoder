import { describe, expect, it } from 'vitest';
import { sameInstitution } from '../src/core/knowledge/institutions';
import {
  hasKnownPublicSuffix,
  publicSuffixOf,
  registrableDomainOf,
  sameRegistrableDomain,
  splitDomain,
} from '../src/core/knowledge/registrable-domain';

describe('publicSuffixOf', () => {
  it.each([
    ['exemple.fr', 'fr'],
    ['exemple.com', 'com'],
    ['impots.gouv.fr', 'gouv.fr'],
    ['bbc.co.uk', 'co.uk'],
    ['a.b.exemple.com', 'com'],
  ])('%s → %s', (host, expected) => {
    expect(publicSuffixOf(host)).toBe(expected);
  });

  it('rend le dernier label pour un TLD inconnu', () => {
    expect(publicSuffixOf('exemple.tldquinexistepas')).toBe('tldquinexistepas');
  });
});

describe('registrableDomainOf', () => {
  it('ignore les sous-domaines', () => {
    expect(registrableDomainOf('www.mail.exemple.fr')).toBe('exemple.fr');
    expect(registrableDomainOf('em4471.boutique-lumen.fr')).toBe('boutique-lumen.fr');
  });

  it('résiste à une marque placée en sous-domaine — le cas de C3', () => {
    // La combine : l'œil s'arrête sur « paypal.com » alors que le domaine réel est ailleurs.
    expect(registrableDomainOf('paypal.com.securite-verif.xyz')).toBe('securite-verif.xyz');
    expect(registrableDomainOf('impots.gouv.fr.remboursement-2026.top')).toBe(
      'remboursement-2026.top',
    );
  });

  it('gère les suffixes à plusieurs labels', () => {
    expect(registrableDomainOf('service.impots.gouv.fr')).toBe('impots.gouv.fr');
    expect(registrableDomainOf('news.bbc.co.uk')).toBe('bbc.co.uk');
  });

  it('normalise la casse et le point final', () => {
    expect(registrableDomainOf('WWW.Exemple.FR.')).toBe('exemple.fr');
  });
});

describe('splitDomain', () => {
  it('sépare sous-domaine, domaine enregistrable et suffixe', () => {
    expect(splitDomain('www.mail.exemple.co.uk')).toEqual({
      subdomain: 'www.mail',
      registrable: 'exemple.co.uk',
      suffix: 'co.uk',
    });
  });

  it('rend null sur une chaîne vide', () => {
    expect(splitDomain('')).toBeNull();
  });

  it("n'invente pas de domaine enregistrable pour un suffixe seul", () => {
    expect(splitDomain('co.uk')?.subdomain).toBe('');
    expect(splitDomain('co.uk')?.registrable).toBe('co.uk');
  });
});

describe('hasKnownPublicSuffix', () => {
  it('reconnaît un domaine d’Internet', () => {
    expect(hasKnownPublicSuffix('exemple.fr')).toBe(true);
    expect(hasKnownPublicSuffix('dgfip.finances.gouv.fr')).toBe(true);
    expect(hasKnownPublicSuffix('news.bbc.co.uk')).toBe(true);
  });

  it('rejette un nom d’hôte interne — le cas de A7', () => {
    // Le Message-ID de la DGFiP est émis sur le nom de la machine, pas sur un domaine.
    expect(hasKnownPublicSuffix('iusyjiu253.pnma')).toBe(false);
    expect(hasKnownPublicSuffix('mail-01.local')).toBe(false);
    expect(hasKnownPublicSuffix('')).toBe(false);
  });

  it('suit les jokers de la liste publique', () => {
    expect(hasKnownPublicSuffix('exemple.quelquechose.ck')).toBe(true);
  });
});

describe('sameInstitution', () => {
  it('rapproche deux services de l’État sous un suffixe restreint', () => {
    expect(sameInstitution('dgfip.finances.gouv.fr', 'economie.gouv.fr')).toBe(true);
    expect(sameInstitution('dgfip.finances.gouv.fr', 'transformation.gouv.fr')).toBe(true);
  });

  it('ne rapproche rien sous un suffixe ouvert', () => {
    // `.fr` s'achète : deux domaines qui le partagent n'ont aucun lien.
    expect(sameInstitution('exemple.fr', 'autre-chose.fr')).toBe(false);
    expect(sameInstitution('exemple.com', 'autre-chose.com')).toBe(false);
  });

  it('ne se laisse pas prendre à une imitation du suffixe', () => {
    expect(sameInstitution('dgfip.finances.gouv.fr', 'impots-gouv.fr')).toBe(false);
    expect(sameInstitution('dgfip.finances.gouv.fr', 'gouv-fr.com')).toBe(false);
  });
});

describe('sameRegistrableDomain', () => {
  it('rapproche un sous-domaine de son domaine', () => {
    expect(sameRegistrableDomain('em4471.boutique-lumen.fr', 'boutique-lumen.fr')).toBe(true);
  });

  it('sépare une marque en sous-domaine de la vraie marque', () => {
    expect(sameRegistrableDomain('paypal.com.securite-verif.xyz', 'paypal.com')).toBe(false);
  });

  it('est faux sur une chaîne vide plutôt que vrai par accident', () => {
    expect(sameRegistrableDomain('', '')).toBe(false);
  });
});
