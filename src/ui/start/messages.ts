import type { CpuLevel } from '../../app/types';
import { defineMessages } from '../../i18n';

export const messages = defineMessages({
  en: {
    howToWin: 'Aim, throw, dodge. First to {points} points wins.',
    newGame: 'New game',
    playSolo: 'Play solo',
    level: 'Computer level',
    twoPlayers: '2 players',
    history: 'History',
    howToPlay: 'How to play',
    cpuName: 'Colonel Kernel',
    playerTwo: 'Player 2',
    startMatch: 'Start match',
    back: 'Back',
  },
  es: {
    howToWin: 'Apunta, lanza, esquiva. Gana quien llegue a {points} puntos.',
    newGame: 'Nueva partida',
    playSolo: 'Jugar en solitario',
    level: 'Nivel de la máquina',
    twoPlayers: '2 jugadores',
    history: 'Historial',
    howToPlay: 'Cómo se juega',
    cpuName: 'Coronel Kernel',
    playerTwo: 'Jugador 2',
    startMatch: 'Empezar partida',
    back: 'Volver',
  },
});

export const levelMessages = defineMessages({
  en: { easy: 'Easy', normal: 'Normal', hard: 'Hard' } satisfies Record<CpuLevel, string>,
  es: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
});
