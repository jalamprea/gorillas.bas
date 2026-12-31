import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MatchSetup } from '../../app/types';
import { DEFAULT_POINTS_TO_WIN } from '../../core';
import { format, useMessages } from '../../i18n';
import { cpuLevel, type Profile, randomName, saveCpuLevel } from '../../storage';
import { type GorillaOption, PlayerCard, type RenderPortrait } from '../profile';
import { Backdrop } from './backdrop';
import { LevelChoice } from './level-choice';
import { messages } from './messages';
import { knownGorilla, localSetup, type Player, rivalGorilla, soloSetup } from './setup';
import { Title } from './title';
import './start-screen.css';

export interface StartScreenProps {
  /** Coming from another screen: the focus continues from the title of the panel. */
  readonly returning?: boolean;
  readonly profile: Profile;
  readonly gorillas: readonly GorillaOption[];
  readonly renderPortrait: RenderPortrait;
  readonly onProfileChange: (profile: Profile) => void;
  readonly onStart: (setup: MatchSetup) => void;
  readonly onOpenHistory: () => void;
  readonly hasHistory: boolean;
  /** Receives the solo match to offer after the tutorial. */
  readonly onOpenTutorial: (setup: MatchSetup) => void;
  /** Language, sound and full-screen buttons. */
  readonly corner?: ComponentChildren;
  /** Replaces the default night city. */
  readonly backdrop?: ComponentChildren;
}

export function StartScreen(props: StartScreenProps) {
  const t = useMessages(messages);
  const { profile, gorillas, renderPortrait, onProfileChange, onStart } = props;
  const [guest, setGuest] = useState<Player | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const player: Player = {
    name: profile.name,
    gorillaId: knownGorilla(gorillas, profile.gorillaId),
  };
  const rivalId = rivalGorilla(gorillas, player.gorillaId);
  const cards = { gorillas, renderPortrait };

  // The buttons of the previous step are gone, so the keyboard continues from the title.
  const step = guest ? 'guest' : 'home';
  const previousStep = useRef(props.returning ? null : step);
  useLayoutEffect(() => {
    if (previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step]);

  const solo = () => soloSetup(player, { name: t.cpuName, gorillaId: rivalId }, cpuLevel.value);

  return (
    <main class="start">
      {props.backdrop ?? <Backdrop />}
      <div class="start__menu">
        {props.hasHistory && (
          <button type="button" class="start__menu-item" onClick={props.onOpenHistory}>
            {t.history}
          </button>
        )}
        <div class="start__corner">{props.corner}</div>
      </div>

      <div class="start__title">
        <Title />
        <p>{format(t.howToWin, { points: DEFAULT_POINTS_TO_WIN })}</p>
      </div>

      <section class="start__panel panel" aria-labelledby="start-heading">
        <h2 class="panel__title" id="start-heading" tabIndex={-1} ref={heading}>
          {guest ? t.playerTwo : t.newGame}
        </h2>
        {!guest && (
          <button
            type="button"
            class="start__help"
            aria-label={t.howToPlay}
            title={t.howToPlay}
            onClick={() => props.onOpenTutorial(solo())}
          >
            ?
          </button>
        )}
        {guest ? (
          <div class="start__columns" key="guest">
            <PlayerCard
              {...cards}
              {...guest}
              takenId={player.gorillaId}
              onNameChange={(name) => setGuest({ ...guest, name })}
              onGorillaChange={(gorillaId) => setGuest({ ...guest, gorillaId })}
            />
            <div class="start__actions">
              <button
                type="button"
                class="start__play button button--primary"
                onClick={() => onStart(localSetup(player, guest))}
              >
                {t.startMatch}
              </button>
              <button type="button" class="start__other button" onClick={() => setGuest(null)}>
                {t.back}
              </button>
            </div>
          </div>
        ) : (
          <div class="start__columns" key="home">
            <PlayerCard
              {...cards}
              {...player}
              onNameChange={(name) => onProfileChange({ ...profile, name })}
              onGorillaChange={(gorillaId) => onProfileChange({ ...profile, gorillaId })}
            />
            <div class="start__actions">
              <button
                type="button"
                class="start__play button button--primary"
                onClick={() => onStart(solo())}
              >
                {t.playSolo}
              </button>
              <LevelChoice level={cpuLevel.value} onChange={saveCpuLevel} />
              <button
                type="button"
                class="start__other button"
                onClick={() => setGuest({ name: randomName(), gorillaId: rivalId })}
              >
                {t.twoPlayers}
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
