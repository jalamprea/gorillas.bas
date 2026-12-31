import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { format, formatDateTime, formatNumber, plural, useMessages } from '../../i18n';
import type { HistoryEntry } from '../../storage';
import { Modal, type RenderPortrait } from '../profile';
import { levelMessages } from '../start/messages';
import { messages } from './messages';
import './history-screen.css';

export interface HistoryScreenProps {
  /** Newest first. */
  readonly entries: readonly HistoryEntry[];
  readonly renderPortrait: RenderPortrait;
  readonly onBack: () => void;
  readonly onClear: () => void;
}

interface MatchRowProps {
  readonly entry: HistoryEntry;
  readonly renderPortrait: RenderPortrait;
}

function MatchRow({ entry, renderPortrait }: MatchRowProps) {
  const t = useMessages(messages);
  const levels = useMessages(levelMessages);
  const { cpuLevel, opponent, scores, throwCount, won } = entry;
  return (
    <li class="history__row">
      <span class={`history__result ${won ? 'history__result--won' : ''}`}>
        {won ? t.won : t.lost}
      </span>
      <span class="history__score">
        <span aria-hidden="true">
          {scores[0]}-{scores[1]}
        </span>
        <span class="visually-hidden">{format(t.score, { own: scores[0], rival: scores[1] })}</span>
      </span>
      <span class="history__portrait" aria-hidden="true">
        {renderPortrait(opponent.gorillaId, 64)}
      </span>
      <span class="history__opponent">{format(t.versus, { name: opponent.name })}</span>
      <span class="history__mode">
        {cpuLevel ? format(t.solo, { level: levels[cpuLevel] }) : t.local}
      </span>
      <span class="history__throws">
        {plural(throwCount, { one: t.throwsOne, other: t.throwsOther })}
      </span>
      <time class="history__date" dateTime={entry.finishedAt}>
        {formatDateTime(entry.finishedAt)}
      </time>
    </li>
  );
}

export function HistoryScreen({ entries, renderPortrait, onBack, onClear }: HistoryScreenProps) {
  const t = useMessages(messages);
  const [confirming, setConfirming] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const isEmpty = entries.length === 0;
  // On arrival, and when the list and its buttons disappear.
  useLayoutEffect(() => heading.current?.focus(), [isEmpty]);

  return (
    <main class="history">
      <header class="history__bar">
        <button type="button" class="history__back" onClick={onBack}>
          {t.back}
        </button>
        <h1 class="history__title" ref={heading} tabIndex={-1}>
          {t.title}
        </h1>
      </header>

      {isEmpty ? (
        <div class="history__empty">
          <h2>{t.empty}</h2>
          <p>{t.emptyHint}</p>
          <button type="button" class="button button--primary" onClick={onBack}>
            {t.toStart}
          </button>
        </div>
      ) : (
        <div class="history__content">
          <div class="history__summary">
            <dl class="history__totals">
              <div>
                <dt>{t.played}</dt>
                <dd>{formatNumber(entries.length)}</dd>
              </div>
              <div>
                <dt>{t.totalWon}</dt>
                <dd>{formatNumber(entries.filter(({ won }) => won).length)}</dd>
              </div>
            </dl>
            <button type="button" class="button" onClick={() => setConfirming(true)}>
              {t.clear}
            </button>
          </div>
          <ol class="history__list">
            {entries.map((entry) => (
              <MatchRow key={entry.id} entry={entry} renderPortrait={renderPortrait} />
            ))}
          </ol>
        </div>
      )}

      <Modal open={confirming} title={t.clearTitle} onClose={() => setConfirming(false)}>
        <p class="history__warning">{t.clearWarning}</p>
        <div class="history__choices">
          <button type="button" class="history__cancel button" onClick={() => setConfirming(false)}>
            {t.cancel}
          </button>
          <button
            type="button"
            class="history__confirm button"
            onClick={() => {
              setConfirming(false);
              onClear();
            }}
          >
            {t.confirm}
          </button>
        </div>
      </Modal>
    </main>
  );
}
