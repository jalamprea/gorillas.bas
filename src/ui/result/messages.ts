import { defineMessages } from '../../i18n';

export const messages = defineMessages({
  en: {
    youWin: 'You win!',
    playerWins: '{name} wins!',
    winner: 'Winner',
    score: '{own} to {rival}',
    throwsOne: '{count} throw',
    throwsOther: '{count} throws',
    winningThrow: 'Winning throw: angle {angle}, velocity {velocity}',
    ownBanana: '{name} got hit by their own banana',
    notSaved: 'This match could not be saved in this browser.',
    playAgain: 'Play again',
    home: 'Back to start',
  },
  es: {
    youWin: '¡Ganaste!',
    playerWins: '¡Gana {name}!',
    winner: 'Gana',
    score: '{own} a {rival}',
    throwsOne: '{count} tiro',
    throwsOther: '{count} tiros',
    winningThrow: 'Tiro ganador: ángulo {angle}, velocidad {velocity}',
    ownBanana: '{name} recibió su propia banana',
    notSaved: 'No se pudo guardar esta partida en este navegador.',
    playAgain: 'Jugar otra vez',
    home: 'Volver al inicio',
  },
});
