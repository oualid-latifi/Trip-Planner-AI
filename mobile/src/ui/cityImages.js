// Photos locales (800 px, ~150-300 Ko) issues de Wikimedia Commons, licence CC BY-SA 4.0.
// Détail des sources : assets/images/destinations/CREDITS.md
export const CITY_IMAGES = {
  marrakech: {
    source: require('../../assets/images/destinations/marrakech.jpg'),
    name: 'Marrakech',
    alt: 'Place Jemaa el-Fna et minaret de la Koutoubia à Marrakech au coucher du soleil',
    credit: 'Herokk · CC BY-SA 4.0',
    tint: '#B45309',
    focus: '50% 72%',
  },
  chefchaouen: {
    source: require('../../assets/images/destinations/chefchaouen.jpg'),
    name: 'Chefchaouen',
    alt: 'Ruelle bleue de la médina de Chefchaouen',
    credit: 'Allenfleming · CC BY-SA 4.0',
    tint: '#1E3A5F',
    focus: '50% 60%',
  },
  essaouira: {
    source: require('../../assets/images/destinations/essaouira.jpg'),
    name: 'Essaouira',
    alt: 'Barques bleues devant les remparts du port d’Essaouira',
    credit: 'Ahmed.magdy · CC BY-SA 4.0',
    tint: '#065F46',
    focus: '50% 55%',
  },
  fes: {
    source: require('../../assets/images/destinations/fes.jpg'),
    name: 'Fès',
    alt: 'Vue sur la médina de Fès et ses toits',
    credit: 'Petar Milošević · CC BY-SA 4.0',
    tint: '#5B21B6',
    focus: '50% 50%',
  },
};

export { cityKeyFor } from './cityKey';

export const CITY_KEYS = Object.keys(CITY_IMAGES);
