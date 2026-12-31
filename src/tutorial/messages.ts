import { defineMessages } from '../i18n';
import type { Feedback } from './feedback';
import type { PracticeStep } from './practice';

export const messages = defineMessages({
  en: {
    skip: 'Skip',
    skipLong: 'Skip tutorial',
    progress: 'Step {step} of {total}',
    ready: 'You are ready',
    playSolo: 'Play solo',
    home: 'Back to start',
  },
  es: {
    skip: 'Saltar',
    skipLong: 'Saltar tutorial',
    progress: 'Paso {step} de {total}',
    ready: 'Ya sabes jugar',
    playSolo: 'Jugar en solitario',
    home: 'Volver al inicio',
  },
});

export const stepMessages = defineMessages({
  en: {
    throw: 'Hit the gorilla on the other side. Press Throw and watch.',
    velocity: 'Velocity is how hard you throw. Change it until you hit.',
    angle: 'A tower is in the way. Raise the angle to throw over it.',
    wind: 'The wind now blows against you. Throw harder to beat it.',
    done: 'Three hits win a match, but your rival will throw back.',
  } satisfies Record<PracticeStep, string>,
  es: {
    throw: 'Dale al gorila del otro lado. Pulsa Lanzar y mira.',
    velocity: 'La velocidad es la fuerza. Cámbiala hasta acertar.',
    angle: 'Hay una torre en medio. Sube el ángulo para pasar por encima.',
    wind: 'Ahora el viento sopla en contra. Lanza más fuerte.',
    done: 'Con tres aciertos ganas la partida, pero tu rival también lanza.',
  },
});

export const feedbackMessages = defineMessages({
  en: {
    hit: 'Hit!',
    self: 'You hit yourself: use an angle between 20 and 75.',
    behind: 'It went behind you: lower the angle.',
    blocked: 'A building stopped it: raise the angle.',
    steep: 'Too high and too short: lower the angle.',
    headwind: 'The wind held it back: more velocity.',
    short: 'Too short: more velocity.',
    almostShort: 'Almost! A little more velocity.',
    long: 'Too long: less velocity.',
    almostLong: 'Almost! A little less velocity.',
  } satisfies Record<Feedback, string>,
  es: {
    hit: '¡Acertaste!',
    self: 'Te diste a ti: usa un ángulo entre 20 y 75.',
    behind: 'Se fue hacia atrás: baja el ángulo.',
    blocked: 'La frenó un edificio: sube el ángulo.',
    steep: 'Muy alta y muy corta: baja el ángulo.',
    headwind: 'El viento la frenó: más velocidad.',
    short: 'Muy corta: más velocidad.',
    almostShort: '¡Casi! Un poco más de velocidad.',
    long: 'Muy larga: menos velocidad.',
    almostLong: '¡Casi! Un poco menos de velocidad.',
  },
});
