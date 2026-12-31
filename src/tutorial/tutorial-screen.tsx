import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createMatchRenderer, MatchLayout } from '../app/match-screen';
import type { MatchSetup } from '../app/types';
import type { AudioPlayer } from '../audio/types';
import type { Throw } from '../core';
import { format, useMessages } from '../i18n';
import { ThrowControls } from '../ui/controls';
import { Hud } from '../ui/hud';
import { feedbackMessages, messages, stepMessages } from './messages';
import { createPractice, type PracticeStep, playPracticeThrow } from './practice';
import './tutorial-screen.css';

const STEPS: readonly PracticeStep[] = ['throw', 'velocity', 'angle', 'wind'];

interface TutorialScreenProps {
  /** Who plays, and the match to offer at the end. */
  readonly setup: MatchSetup;
  readonly audio: AudioPlayer;
  onPlay(): void;
  onLeave(): void;
}

/** Guided practice: the scene and the controls of a match, without anyone throwing back. */
export function TutorialScreen({ setup, audio, onPlay, onLeave }: TutorialScreenProps) {
  const t = useMessages(messages);
  const steps = useMessages(stepMessages);
  const feedbacks = useMessages(feedbackMessages);
  const [renderer] = useState(() => createMatchRenderer(setup, audio));
  const [view, setView] = useState(() => ({ practice: createPractice(), flying: false }));
  const [announcement, setAnnouncement] = useState('');
  const announcedStep = useRef<PracticeStep | null>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const below = useRef<HTMLDivElement>(null);

  // On phones the text is above the controls: the aiming instrument floats over the scene, not
  // over the text.
  useLayoutEffect(() => {
    const element = below.current!;
    const observer = new ResizeObserver(() => {
      const controls = element.querySelector<HTMLElement>('.throw-controls');
      element.style.setProperty('--aim-lift', `${controls?.offsetTop ?? 0}px`);
    });
    for (const child of [element, ...element.children]) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  const { practice, flying } = view;
  const { step, state, feedback, previousThrow } = practice;
  const done = step === 'done';
  const heading = done
    ? t.ready
    : format(t.progress, { step: STEPS.indexOf(step) + 1, total: STEPS.length });

  useEffect(() => {
    renderer.show(state);
    return () => renderer.destroy();
  }, []);

  useEffect(() => {
    const skip = (event: KeyboardEvent) => {
      // An open dialog closes first.
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onLeave();
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [onLeave]);

  // Empty during the flight, so the same advice twice in a row is announced twice.
  useEffect(() => {
    if (flying) return setAnnouncement('');
    const texts = feedback ? [feedbacks[feedback]] : [];
    if (announcedStep.current !== step) texts.push(`${heading}.`, steps[step]);
    announcedStep.current = step;
    setAnnouncement(texts.join(' '));
  }, [view]);

  useEffect(() => {
    if (done) playButton.current?.focus();
  }, [done]);

  const play = async (shot: Throw) => {
    const { practice: next, result } = playPracticeThrow(practice, shot);
    setView({ practice, flying: true });
    await renderer.animateTurn(state, result);
    setView({ practice: next, flying: false });
  };

  return (
    <MatchLayout
      renderer={renderer}
      audio={audio}
      leave={
        !done && (
          <button
            type="button"
            class="button button--quiet match__leave tutorial__skip"
            aria-label={t.skipLong}
            onClick={onLeave}
          >
            {t.skip}
          </button>
        )
      }
      hud={
        <Hud
          names={[setup.players[0].name, setup.players[1].name]}
          scores={state.scores}
          pointsToWin={state.config.pointsToWin}
          turn={0}
          status={flying ? 'flying' : 'aiming'}
          wind={state.round.wind}
        />
      }
    >
      <div ref={below} class="match__controls tutorial__below">
        <section class="tutorial__coach" aria-labelledby="tutorial-heading">
          <div class="tutorial__progress">
            <h1 class="tutorial__heading" id="tutorial-heading">
              {heading}
            </h1>
            {feedback === 'hit' && !flying && <p class="tutorial__hit">{feedbacks.hit}</p>}
          </div>
          <p class="tutorial__goal">{steps[step]}</p>
          {feedback && feedback !== 'hit' && !flying && (
            <p class="tutorial__advice">{feedbacks[feedback]}</p>
          )}
        </section>
        {done ? (
          <div class="tutorial__end">
            <button ref={playButton} type="button" class="button button--primary" onClick={onPlay}>
              {t.playSolo}
            </button>
            <button type="button" class="button tutorial__home" onClick={onLeave}>
              {t.home}
            </button>
          </div>
        ) : (
          <ThrowControls
            player={0}
            disabled={flying}
            previousThrow={previousThrow}
            showHint={false}
            onHintDismiss={() => {}}
            onThrow={play}
          />
        )}
        <p class="visually-hidden" role="status">
          {announcement}
        </p>
      </div>
    </MatchLayout>
  );
}
