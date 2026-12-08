export const CHIVITO = {
  name: 'Chivito',
  role: 'Guía patrimonial de FalconSync',
  avatar: 'brand/chivito-avatar.png',
  welcome: 'brand/chivito-welcome.webp',
  thinking: 'brand/chivito-thinking.webp',
  surprise: 'brand/chivito-surprise.webp',
  celebration: 'brand/chivito-celebration-cutout.webp',
  // La celebración rota estas poses para que Chivito no repita siempre la
  // misma reacción. La primera es la imagen principal de la felicitación y la
  // siguiente la de la insignia; el par avanza en cada celebración.
  celebrationPoses: [
    'brand/chivito-celebration-laugh.webp',
    'brand/chivito-celebration-cutout.webp',
    'brand/chivito-celebration-surprised.webp',
    'brand/chivito-celebration-sunglasses.webp',
  ],
  // Balido corto de cabra para la celebración. Se reproduce a volumen bajo.
  bleat: 'audio/chivito-bleat.wav',
} as const;

export const TECHNICAL_GUIDE_NAME = 'Chivito técnico';
