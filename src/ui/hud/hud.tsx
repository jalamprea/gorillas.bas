import { useEffect, useId, useState } from 'preact/hooks';
import type { PlayerIndex } from '../../core';
import { defineMessages, format, useMessages } from '../../i18n';
import './hud.css';

const messages = defineMessages({
  en: {
    hud: 'Scoreboard',
    turn: 'Turn: {name}',
    points: '{score} of {goal} points',
    aiming: 'Aiming',
    thinking: 'Thinking',
    flying: 'Throwing',
    wind: 'Wind',
    windLeft: 'Wind {speed} to the left',
    windRight: 'Wind {speed} to the right',
    windNone: 'No wind',
  },
  es: {
    hud: 'Marcador',
    turn: 'Turno: {name}',
    points: '{score} de {goal} puntos',
    aiming: 'Apuntando',
    thinking: 'Pensando',
    flying: 'Lanzando',
    wind: 'Viento',
    windLeft: 'Viento {speed} hacia la izquierda',
    windRight: 'Viento {speed} hacia la derecha',
    windNone: 'Sin viento',
  },
});

export interface HudProps {
  names: readonly [string, string];
  scores: readonly [number, number];
  pointsToWin: number;
  turn: PlayerIndex;
  /** Who is acting, for the status text. */
  status: 'aiming' | 'thinking' | 'flying';
  /** Negative blows to the left. */
  wind: number;
}

export function Hud({ names, scores, pointsToWin, turn, status, wind }: HudProps) {
  const t = useMessages(messages);
  const id = useId();
  const turnText = format(t.turn, { name: names[turn] });
  // Set after mounting, because live regions only announce changes.
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => setAnnouncement(turnText), [turnText]);

  const player = (index: PlayerIndex) => {
    const active = index === turn;
    return (
      // biome-ignore lint/a11y/useSemanticElements: not a group of form fields
      <div
        class={`hud__player${active ? ' hud__player--active' : ''}`}
        role="group"
        aria-labelledby={`${id}-${index}`}
        aria-current={active ? 'true' : undefined}
      >
        <div class="hud__identity">
          <bdi id={`${id}-${index}`} class="hud__name" title={names[index]}>
            {names[index]}
          </bdi>
          {active && <span class="hud__status">{t[status]}</span>}
        </div>
        <div class="hud__score">
          <span class="visually-hidden">
            {format(t.points, { score: scores[index], goal: pointsToWin })}
          </span>
          <span aria-hidden="true">
            {scores[index]}
            <small>/{pointsToWin}</small>
          </span>
        </div>
      </div>
    );
  };

  return (
    <section class="hud-frame" aria-label={t.hud}>
      <div class="hud">
        {player(0)}
        <Wind wind={wind} />
        {player(1)}
      </div>
      <p class="visually-hidden" role="status">
        {announcement}
      </p>
    </section>
  );
}

function Wind({ wind }: { wind: number }) {
  const t = useMessages(messages);
  const speed = Math.abs(wind);
  const text = wind === 0 ? t.windNone : wind < 0 ? t.windLeft : t.windRight;
  // The shaft grows with the wind, up to the strongest gust.
  const shaft = 4 + Math.min(speed, 15) * 2;
  return (
    <div class="hud__wind">
      <span class="visually-hidden">{format(text, { speed })}</span>
      <span aria-hidden="true">{t.wind}</span>
      <span class="hud__wind-value" aria-hidden="true">
        {wind !== 0 && (
          <svg
            class={`hud__arrow${wind < 0 ? ' hud__arrow--left' : ''}`}
            width={shaft + 12}
            height="14"
            aria-hidden="true"
          >
            <path d={`M0 5h${shaft}v4H0zM${shaft} 0h3v2h3v2h3v2h3v2h-3v2h-3v2h-3v2h-3z`} />
          </svg>
        )}
        {speed}
      </span>
    </div>
  );
}
