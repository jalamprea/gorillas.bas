import { defineMessages } from '../i18n';

export const appMessages = defineMessages({
  en: {
    enterFullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    homeScreenTitle: 'Play in full screen',
    homeScreenHelp:
      'On iPhone, tap Share and then "Add to Home Screen". Open the game from its icon to play without the browser bars.',
    close: 'Got it',
    leave: 'Leave match',
    leaveTitle: 'Leave the match?',
    leaveHelp: 'It will not be saved in your history.',
    leaveConfirm: 'Leave',
    leaveCancel: 'Keep playing',
    outcome_opponent: '{name} hit {rival}.',
    outcome_self: '{name} got hit by their own banana.',
    outcome_building: 'The banana hit a building.',
    outcome_nothing: 'The banana left the city.',
    sceneLabel: 'City with two gorillas on the rooftops',
  },
  es: {
    enterFullscreen: 'Pantalla completa',
    exitFullscreen: 'Salir de pantalla completa',
    homeScreenTitle: 'Jugar en pantalla completa',
    homeScreenHelp:
      'En iPhone, toca Compartir y luego "Añadir a pantalla de inicio". Abre el juego desde su icono para jugar sin las barras del navegador.',
    close: 'Entendido',
    leave: 'Salir de la partida',
    leaveTitle: '¿Salir de la partida?',
    leaveHelp: 'No se guardará en tu historial.',
    leaveConfirm: 'Salir',
    leaveCancel: 'Seguir jugando',
    outcome_opponent: '{name} le dio a {rival}.',
    outcome_self: '{name} se dio con su propia banana.',
    outcome_building: 'La banana chocó con un edificio.',
    outcome_nothing: 'La banana salió de la ciudad.',
    sceneLabel: 'Ciudad con dos gorilas en las azoteas',
  },
});
