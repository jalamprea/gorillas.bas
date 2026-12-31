import { defineMessages, useMessages } from '../i18n';
import { findGorilla, type GorillaId } from './gorillas';

export const gorillaMessages = defineMessages({
  en: {
    rusty: 'Rusty',
    silver: 'Silverback',
    snow: 'Snowy',
    slugger: 'Slugger',
    shades: 'Shades',
    dandy: 'Dandy',
  } satisfies Record<GorillaId, string>,
  es: {
    rusty: 'Canelo',
    silver: 'Lomo Plateado',
    snow: 'Nieve',
    slugger: 'Bateador',
    shades: 'Gafas',
    dandy: 'Elegante',
  },
});

/** Display name in the current language. */
export function useGorillaName(id: string): string {
  return useMessages(gorillaMessages)[findGorilla(id).nameKey as GorillaId];
}
