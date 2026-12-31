import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sceneArt } from '../art';
import { MuteButton } from '../audio';
import type { AudioPlayer } from '../audio/types';
import { type MatchRecord, type MatchState, otherPlayer } from '../core';
import { format, useMessages } from '../i18n';
import { createCpuSource } from '../players/cpu';
import { createHumanSource } from '../players/human';
import { createSceneRenderer } from '../render';
import type { CameraName, SceneEvent, SceneRenderer } from '../render/types';
import { readText, writeText } from '../storage/safe-storage';
import { ThrowControls } from '../ui/controls';
import { Hud } from '../ui/hud';
import { FullscreenButton } from './fullscreen';
import { createMatchSession } from './match-session';
import { appMessages } from './messages';
import type { MatchSetup } from './types';
import { useMediaQuery } from './use-media-query';
import './match-screen.css';

const HINT_KEY = 'hint-seen';

export function createMatchRenderer(
  { players }: MatchSetup,
  audio: AudioPlayer,
  onEvent?: (event: SceneEvent) => void,
): SceneRenderer {
  const [first, second] = players;
  return createSceneRenderer(
    {
      gorillaIds: [first.gorillaId, second.gorillaId],
      onEvent: (event) => {
        audio.play(event);
        onEvent?.(event);
      },
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    },
    sceneArt,
  );
}

function createMatchRuntime({ setup, record, audio, onThrow }: MatchScreenProps) {
  const human = createHumanSource();
  const cpu = createCpuSource(setup.cpuLevel ?? 'normal');
  const [first, second] = setup.players;
  const renderer = createMatchRenderer(setup, audio, (event) => session.onSceneEvent(event));
  const session = createMatchSession({
    setup,
    record,
    onThrow,
    sources: [first.kind === 'cpu' ? cpu : human, second.kind === 'cpu' ? cpu : human],
    renderer,
  });
  return { human, renderer, session };
}

function SceneView(props: { renderer: SceneRenderer; camera: CameraName; label?: string }) {
  const { renderer, camera, label } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => renderer.addView(canvas.current!, camera), [renderer, camera]);
  return (
    <canvas
      ref={canvas}
      class="match__canvas"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}
    />
  );
}

interface MatchLayoutProps {
  readonly renderer: SceneRenderer;
  readonly audio: AudioPlayer;
  /** First button of the top bar. Give it the class `match__leave`. */
  readonly leave: ComponentChildren;
  readonly hud: ComponentChildren;
  /** Below the scene. */
  readonly children: ComponentChildren;
}

/** On phones the zoom may be low, but the aiming instrument can also cover some of the city. */
const MIN_PORTRAIT_ROOM = 220;

/** Top bar, scene views and whatever goes below them. */
export function MatchLayout({ renderer, audio, leave, hud, children }: MatchLayoutProps) {
  const t = useMessages(appMessages);
  const portrait = useMediaQuery('(orientation: portrait)');
  const root = useRef<HTMLElement>(null);

  // Space for the aiming instrument: the view right above the controls.
  useLayoutEffect(() => {
    const view = [...root.current!.querySelectorAll<HTMLElement>('.match__view')].at(-1)!;
    const observer = new ResizeObserver(() => {
      const room = Math.max(view.clientHeight, portrait ? MIN_PORTRAIT_ROOM : 0);
      root.current?.style.setProperty('--aim-room', `${room}px`);
    });
    observer.observe(view);
    return () => observer.disconnect();
  }, [portrait]);

  return (
    <main ref={root} class={`match ${portrait ? 'match--portrait' : 'match--landscape'}`}>
      <header class="match__top">
        {leave}
        <div class="match__hud">{hud}</div>
        <div class="match__tools">
          <MuteButton player={audio} />
          <FullscreenButton />
        </div>
      </header>
      <div class="match__view">
        <SceneView renderer={renderer} camera="scene" label={t.sceneLabel} />
      </div>
      {portrait && (
        <div class="match__view match__view--active">
          <SceneView renderer={renderer} camera="active" />
        </div>
      )}
      {children}
    </main>
  );
}

interface MatchScreenProps {
  readonly setup: MatchSetup;
  /** The match to start or to continue. */
  readonly record: MatchRecord;
  readonly audio: AudioPlayer;
  onThrow(record: MatchRecord): void;
  onFinish(state: MatchState): void;
  onLeave(): void;
}

/** One match from start to end. Give it a new `key` to start another. */
export function MatchScreen(props: MatchScreenProps) {
  const { setup, audio, onFinish, onLeave } = props;
  const t = useMessages(appMessages);
  const [{ human, renderer, session }] = useState(() => createMatchRuntime(props));
  const [showHint, setShowHint] = useState(() => readText(HINT_KEY) === null);
  const leaveDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    session.run(abort.signal).then(onFinish, (error: unknown) => {
      if (!abort.signal.aborted) throw error;
    });
    return () => {
      abort.abort();
      renderer.destroy();
    };
    // A match runs once: a new one mounts a new screen.
  }, []);

  const { state, scores, lastOutcome, status, player, previousThrows } = session.view.value;
  const { players } = setup;

  return (
    <MatchLayout
      renderer={renderer}
      audio={audio}
      leave={
        <button
          type="button"
          class="button button--quiet icon-button match__leave"
          aria-label={t.leave}
          onClick={() => leaveDialog.current?.showModal()}
        >
          <svg viewBox="0 0 12 12" width="24" height="24" aria-hidden="true">
            <path fill="currentColor" d="M6 1v3h6v4H6v3H5v-1H4V9H3V8H2V7H1V5h1V4h1V3h1V2h1V1z" />
          </svg>
        </button>
      }
      hud={
        <Hud
          names={[players[0].name, players[1].name]}
          scores={scores}
          pointsToWin={state.config.pointsToWin}
          turn={player}
          status={status}
          wind={state.round.wind}
        />
      }
    >
      <div class="match__controls">
        <ThrowControls
          player={player}
          disabled={status !== 'aiming'}
          previousThrow={previousThrows[player]}
          initialThrows={session.earlierThrows}
          showHint={showHint}
          onHintDismiss={() => {
            setShowHint(false);
            writeText(HINT_KEY, '1');
          }}
          onThrow={(shot) => human.submit(shot)}
        />
      </div>
      <p class="visually-hidden" role="status">
        {lastOutcome &&
          format(t[`outcome_${lastOutcome.hit}`], {
            name: players[lastOutcome.thrower].name,
            rival: players[otherPlayer(lastOutcome.thrower)].name,
          })}
      </p>
      <dialog ref={leaveDialog} class="panel dialog" aria-labelledby="leave-title">
        <h2 id="leave-title" class="panel__title">
          {t.leaveTitle}
        </h2>
        <p>{t.leaveHelp}</p>
        <form method="dialog" class="dialog__actions">
          <button type="submit" class="button">
            {t.leaveCancel}
          </button>
          <button type="button" class="button button--quiet" onClick={onLeave}>
            {t.leaveConfirm}
          </button>
        </form>
      </dialog>
    </MatchLayout>
  );
}
