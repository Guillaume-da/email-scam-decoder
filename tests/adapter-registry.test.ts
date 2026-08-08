import { describe, expect, it, vi } from 'vitest';

/**
 * Le registre tire à sa suite la source de brut, donc le cache, donc `wxt/browser` — dont le
 * polyfill refuse de se charger hors extension. Rien de ce qui est testé ici n'y touche : un
 * stockage inerte suffit à laisser le module s'importer.
 */
vi.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        get: () => Promise.resolve({}),
        set: () => Promise.resolve(),
        remove: () => Promise.resolve(),
      },
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
  },
}));

const { ADAPTERS, describeProviders, pickAdapter } = await import('../src/adapters/registry');

/**
 * Le registre des webmails — la charnière de l'architecture annoncée au §5 de docs/PROJET.md.
 *
 * Tant qu'un seul adaptateur existe, ces tests paraissent modestes. Ils tiennent pourtant la
 * propriété qui décide de tout : le point de montage ne choisit rien, il demande. Le jour où un
 * second adaptateur arrive, c'est ici que se voit une revendication d'hôte qui déborde — un
 * adaptateur qui répondrait pour un domaine qu'il ne sait pas lire ferait pire que ne rien faire,
 * il ferait taire l'extension en prétendant s'en occuper.
 */

/** Un `Location` réduit à ce que le registre interroge. */
function at(hostname: string, pathname = '/'): Location {
  return { hostname, pathname, hash: '' } as Location;
}

describe('choix de l’adaptateur', () => {
  it('reconnaît Gmail', () => {
    const adapter = pickAdapter(at('mail.google.com', '/mail/u/0/'));
    expect(adapter?.id).toBe('gmail');
    expect(adapter?.label).toBe('Gmail');
  });

  it('ne revendique aucun autre hôte', () => {
    // Outlook n'a pas encore d'adaptateur : le registre doit le dire, pas laisser Gmail répondre.
    expect(pickAdapter(at('outlook.live.com'))).toBeNull();
    expect(pickAdapter(at('outlook.office.com'))).toBeNull();
    expect(pickAdapter(at('example.com'))).toBeNull();
  });

  it('ne se laisse pas prendre à un hôte qui ressemble', () => {
    // Comparaison d'hôte exacte, pas de suffixe : `mail.google.com.attaquant.tld` n'est pas Gmail.
    expect(pickAdapter(at('mail.google.com.attaquant.tld'))).toBeNull();
    expect(pickAdapter(at('notmail.google.com'))).toBeNull();
  });

  it('donne un identifiant distinct à chaque adaptateur', () => {
    // L'identifiant préfixe les clés de cache : deux adaptateurs homonymes partageraient leurs
    // bruts, ce qui est précisément le défaut que le préfixe existe pour empêcher.
    const ids = ADAPTERS.map((adapter) => adapter.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('description des fournisseurs', () => {
  it('nomme le service et l’action qui montre le brut, dans la langue demandée', () => {
    // Espaces insécables à l'intérieur des chevrons : c'est la règle typographique française, et
    // c'est aussi ce qui rend l'écart invisible à l'œil s'il n'est pas écrit explicitement ici.
    expect(describeProviders('fr')).toBe('Gmail (« Afficher l’original »)');
    expect(describeProviders('en')).toBe('Gmail (“Show original”)');
  });

  it('couvre tout le registre, sans en oublier un', () => {
    // La ligne de confidentialité de la page d'options est bâtie là-dessus : un webmail absent de
    // cette phrase serait une requête réseau que l'extension émet sans l'avoir annoncée.
    for (const adapter of ADAPTERS) {
      expect(describeProviders('fr')).toContain(adapter.label);
    }
  });
});
