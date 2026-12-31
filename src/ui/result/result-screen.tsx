import { useLayoutEffect, useRef } from 'preact/hooks';
import type { PlayerIndex } from '../../core';
import { format, plural, useMessages } from '../../i18n';
import type { HistoryEntry } from '../../storage';
import type { RenderPortrait } from '../profile';
import { Backdrop } from '../start/backdrop';
import { messages } from './messages';
import { summarize } from './summary';
import './result-screen.css';

export interface ResultScreenProps {
  readonly entry: HistoryEntry;
  /** Whether the match is in the browser's storage. */
  readonly saved: boolean;
  readonly renderPortrait: RenderPortrait;
  readonly onRematch: () => void;
  readonly onHome: () => void;
}

export function ResultScreen({
  entry,
  saved,
  renderPortrait,
  onRematch,
  onHome,
}: ResultScreenProps) {
  const t = useMessages(messages);
  const heading = useRef<HTMLHeadingElement>(null);
  // Announces the result, and a key held during the last throw does not press any button.
  useLayoutEffect(() => heading.current?.focus(), []);

  const { winner, throws, lastThrow } = summarize(entry);
  const players = [entry.player, entry.opponent] as const;
  const title =
    entry.mode === 'solo' && entry.won
      ? t.youWin
      : format(t.playerWins, { name: players[winner].name });

  const renderSide = (index: PlayerIndex) => (
    <div class={`result__side ${index === winner ? 'result__side--winner' : ''}`}>
      <p class="result__badge">{index === winner && t.winner}</p>
      <div class="result__portrait" aria-hidden="true">
        {renderPortrait(players[index].gorillaId, 160)}
      </div>
      <p class="result__name">{players[index].name}</p>
      <p>{plural(throws[index], { one: t.throwsOne, other: t.throwsOther })}</p>
    </div>
  );

  return (
    <main class="result">
      <Backdrop />
      <h1 class="result__title" ref={heading} tabIndex={-1}>
        {title}
      </h1>
      <div class="result__panel panel">
        <div class="result__match">
          {renderSide(0)}
          <p class="result__score">
            <span aria-hidden="true">
              {entry.scores[0]}-{entry.scores[1]}
            </span>
            <span class="visually-hidden">
              {format(t.score, { own: entry.scores[0], rival: entry.scores[1] })}
            </span>
          </p>
          {renderSide(1)}
        </div>
        {lastThrow && (
          <p class="result__fact">
            {lastThrow.by === winner
              ? format(t.winningThrow, { ...lastThrow.shot })
              : format(t.ownBanana, { name: players[lastThrow.by].name })}
          </p>
        )}
        {!saved && (
          <p class="result__warning" role="status">
            {t.notSaved}
          </p>
        )}
        <div class="result__actions">
          <button type="button" class="result__again button button--primary" onClick={onRematch}>
            {t.playAgain}
          </button>
          <button type="button" class="result__home button" onClick={onHome}>
            {t.home}
          </button>
        </div>
      </div>
    </main>
  );
}
