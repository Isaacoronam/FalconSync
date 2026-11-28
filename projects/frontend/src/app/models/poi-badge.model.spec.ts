import { POI_BADGE_ASSETS, poiBadgeAsset } from './poi-badge.model';

describe('POI_BADGE_ASSETS', () => {
  it('mapea los 23 POI activos a 23 archivos distintos', () => {
    const entries = Object.entries(POI_BADGE_ASSETS);

    expect(entries).toHaveLength(23);
    expect(new Set(entries.map(([, asset]) => asset)).size).toBe(23);
    expect(entries.every(([slug, asset]) => asset.endsWith(`/${slug}.png`))).toBe(true);
  });

  it('resuelve el slug real del POI y devuelve null para un slug desconocido', () => {
    expect(poiBadgeAsset('catedral-de-coro')).toBe('images/badges/pois/catedral-de-coro.png');
    expect(poiBadgeAsset('heladeria-el-sol')).toBe('images/badges/pois/heladeria-el-sol.png');
    expect(poiBadgeAsset('gelateria-el-sol')).toBeNull();
    expect(poiBadgeAsset('otro-lugar')).toBeNull();
    expect(poiBadgeAsset(null)).toBeNull();
  });
});
