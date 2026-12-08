import { poiBadgeAsset } from './poi-badge.model';

export type AchievementType = 'location' | 'adventure';

export interface UserAchievement {
  id: string;
  type: AchievementType;
  sourceId: string;
  sourceSlug: string;
  name: string;
  description: string;
  image: string | null;
  category: string | null;
  awardedAt: string;
  sourceActive: boolean;
}

export const LOCATION_CATEGORY_LABELS: Record<string, string> = {
  architecture: 'Arquitectura',
  monument: 'Monumento',
  nature: 'Naturaleza',
  religious: 'Religioso',
  urban: 'Espacio urbano',
  museum: 'Museo',
  viewpoint: 'Mirador',
  commerce: 'Comercio',
  service: 'Servicio',
};

const CATEGORY_ICONS: Record<string, string> = {
  architecture: '⌂',
  monument: '▲',
  nature: '❧',
  religious: '✦',
  urban: '▦',
  museum: '▣',
  viewpoint: '◉',
  commerce: '◆',
  service: '●',
};

export function achievementIcon(achievement: UserAchievement): string {
  if (achievement.type === 'adventure') {
    return '★';
  }

  return CATEGORY_ICONS[achievement.category ?? ''] ?? '✧';
}

const CATEGORY_BADGES: Record<string, string> = {
  architecture: 'images/badges/architecture.svg',
  monument: 'images/badges/monument.svg',
  nature: 'images/badges/nature.svg',
  religious: 'images/badges/religious.svg',
  urban: 'images/badges/urban.svg',
  museum: 'images/badges/museum.svg',
  viewpoint: 'images/badges/viewpoint.svg',
  commerce: 'images/badges/commerce.svg',
  service: 'images/badges/service.svg',
};

/**
 * Devuelve el medallón neutro de una categoría. Se usa como respaldo cuando un
 * POI todavía no tiene una insignia propia o cuando su imagen no carga.
 */
export function categoryBadgeImage(category: string | null): string {
  return CATEGORY_BADGES[category ?? ''] ?? 'images/badges/default.svg';
}

/**
 * Las insignias de lugar usan el parche bordado del POI, resuelto por slug.
 * La instantánea `image` se conserva para insignias heredadas de recorridos,
 * pero no se usa para pisar la insignia propia de un lugar. Si el slug no está
 * mapeado, se muestra el medallón de su categoría; nunca el de otro POI.
 */
export function achievementBadgeImage(achievement: UserAchievement): string {
  if (achievement.type === 'location') {
    return poiBadgeAsset(achievement.sourceSlug) ?? categoryBadgeImage(achievement.category);
  }

  if (achievement.image) {
    return achievement.image;
  }

  if (achievement.type === 'adventure') {
    return 'images/badges/adventure.svg';
  }

  return categoryBadgeImage(achievement.category);
}

export function achievementCategoryLabel(achievement: UserAchievement): string {
  if (achievement.type === 'adventure') {
    return 'Insignia anterior';
  }

  return LOCATION_CATEGORY_LABELS[achievement.category ?? ''] ?? 'Lugar';
}
