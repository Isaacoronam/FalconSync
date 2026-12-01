import { POI_BADGE_ASSETS, poiBadgeAsset } from './poi-badge.model';

describe('POI_BADGE_ASSETS', () => {
  it('mapea los 25 POI activos a 25 archivos distintos y conserva el alias legado', () => {
    const entries = Object.entries(POI_BADGE_ASSETS);
    const aliasEntries = entries.filter(([slug]) => slug === 'paseo-independencia');
    const activeEntries = entries.filter(([slug]) => slug !== 'paseo-independencia');

    expect(entries).toHaveLength(26);
    expect(activeEntries).toHaveLength(25);
    expect(new Set(entries.map(([, asset]) => asset)).size).toBe(25);
    expect(
      activeEntries.every(([slug, asset]) => asset.endsWith(`/${slug}.png`)),
    ).toBe(true);
    expect(aliasEntries).toHaveLength(1);
    expect(aliasEntries[0][1]).toBe('images/badges/pois/plaza-bicentenario.png');
  });

  it('resuelve el slug real del POI y devuelve null para un slug desconocido', () => {
    expect(poiBadgeAsset('catedral-de-coro')).toBe('images/badges/pois/catedral-de-coro.png');
    expect(poiBadgeAsset('heladeria-el-sol')).toBe('images/badges/pois/heladeria-el-sol.png');
    expect(poiBadgeAsset('gelateria-el-sol')).toBeNull();
    expect(poiBadgeAsset('otro-lugar')).toBeNull();
    expect(poiBadgeAsset(null)).toBeNull();
  });
});
