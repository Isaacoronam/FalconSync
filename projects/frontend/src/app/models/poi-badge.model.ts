/**
 * Insignias bordadas por punto de interés.
 *
 * La clave es el slug real del POI en el catálogo. El mapeo es explícito para
 * que ninguna tarjeta dependa del orden del listado ni pueda recibir la
 * insignia de otro lugar.
 */
export const POI_BADGE_ASSETS = {
  'arco-de-la-federacion': 'images/badges/pois/arco-de-la-federacion.png',
  'casa-balcon-de-los-arcaya': 'images/badges/pois/casa-balcon-de-los-arcaya.png',
  'casa-museo-locos-de-la-vela': 'images/badges/pois/casa-museo-locos-de-la-vela.png',
  'casa-de-las-ventanas-de-hierro': 'images/badges/pois/casa-de-las-ventanas-de-hierro.png',
  'casa-del-sol': 'images/badges/pois/casa-del-sol.png',
  'catedral-de-coro': 'images/badges/pois/catedral-de-coro.png',
  'ciudad-deportiva': 'images/badges/pois/ciudad-deportiva.png',
  'cruz-de-san-clemente': 'images/badges/pois/cruz-de-san-clemente.png',
  'heladeria-el-sol': 'images/badges/pois/heladeria-el-sol.png',
  'iglesia-de-san-clemente': 'images/badges/pois/iglesia-de-san-clemente.png',
  'iglesia-de-san-francisco': 'images/badges/pois/iglesia-de-san-francisco.png',
  'mirador-ali-primera': 'images/badges/pois/mirador-ali-primera.png',
  'museo-alberto-henriquez': 'images/badges/pois/museo-alberto-henriquez.png',
  'museo-diocesano': 'images/badges/pois/museo-diocesano.png',
  'museo-guadalupano': 'images/badges/pois/museo-guadalupano.png',
  'museo-de-arte-de-coro': 'images/badges/pois/museo-de-arte-de-coro.png',
  'medanos-de-coro': 'images/badges/pois/medanos-de-coro.png',
  'parque-nacional-medanos-de-coro': 'images/badges/pois/parque-nacional-medanos-de-coro.png',
  'paseo-independencia': 'images/badges/pois/plaza-bicentenario.png',
  'plaza-bicentenario': 'images/badges/pois/plaza-bicentenario.png',
  'piedra-de-san-martin': 'images/badges/pois/piedra-de-san-martin.png',
  'plaza-antillana': 'images/badges/pois/plaza-antillana.png',
  'plaza-bolivar-de-coro': 'images/badges/pois/plaza-bolivar-de-coro.png',
  'teatro-armonia': 'images/badges/pois/teatro-armonia.png',
  'monumento-de-las-madres': 'images/badges/pois/monumento-de-las-madres.png',
  'virgen-de-santa-ana-de-coro': 'images/badges/pois/virgen-de-santa-ana-de-coro.png',
} as const satisfies Record<string, string>;

export type PoiBadgeSlug = keyof typeof POI_BADGE_ASSETS;

export function poiBadgeAsset(slug: string | null | undefined): string | null {
  if (!slug) {
    return null;
  }

  return (POI_BADGE_ASSETS as Record<string, string>)[slug] ?? null;
}
