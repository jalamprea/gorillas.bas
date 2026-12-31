import { useMessages } from '../i18n';
import { audioMessages } from './messages';
import type { AudioPlayer } from './types';
import './mute-button.css';

const SPEAKER = 'M2 6h2V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H2z';
const WAVES = 'M10 6h1v4h-1zM12 4h1v1h1v6h-1v1h-1v-1h1V5h-1z';
const CROSS =
  'M10 5h2v1h-2zM14 5h2v1h-2zM11 6h4v1h-4zM12 7h2v2h-2zM11 9h4v1h-4zM10 10h2v1h-2zM14 10h2v1h-2z';

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg class="mute-button__icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={SPEAKER + (muted ? CROSS : WAVES)} />
    </svg>
  );
}

/** Needs a player whose `muted` is backed by a signal, like the one from `createAudioPlayer`. */
export function MuteButton({ player }: { player: AudioPlayer }) {
  const t = useMessages(audioMessages);
  const { muted } = player;

  function toggle() {
    player.unlock();
    player.setMuted(!muted);
  }

  return (
    <button
      type="button"
      class="button button--quiet mute-button"
      aria-pressed={muted}
      aria-label={t.mute}
      onClick={toggle}
    >
      <SpeakerIcon muted={muted} />
    </button>
  );
}
