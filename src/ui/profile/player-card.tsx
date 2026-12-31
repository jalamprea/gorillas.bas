import { useState } from 'preact/hooks';
import { useMessages } from '../../i18n';
import { type GorillaOption, GorillaPicker, type RenderPortrait } from './gorilla-picker';
import { messages } from './messages';
import { NameField } from './name-field';
import './player-card.css';

export type { GorillaOption, RenderPortrait };

interface PlayerCardProps {
  readonly name: string;
  readonly gorillaId: string;
  readonly gorillas: readonly GorillaOption[];
  readonly takenId?: string;
  readonly renderPortrait: RenderPortrait;
  readonly onNameChange: (name: string) => void;
  readonly onGorillaChange: (id: string) => void;
}

/** Who is playing: a gorilla and a name, both editable in place. */
export function PlayerCard(props: PlayerCardProps) {
  const t = useMessages(messages);
  const [choosing, setChoosing] = useState(false);
  const { gorillaId, gorillas, renderPortrait } = props;
  const gorilla = gorillas.find(({ id }) => id === gorillaId);

  return (
    <div class="player-card">
      <button
        type="button"
        class="player-card__portrait"
        aria-haspopup="dialog"
        onClick={() => setChoosing(true)}
      >
        <span class="player-card__picture" aria-hidden="true">
          {renderPortrait(gorillaId, 128)}
        </span>
        <span class="player-card__change">{t.change}</span>
        {gorilla && <span class="visually-hidden">: {gorilla.name}</span>}
      </button>
      <NameField name={props.name} onChange={props.onNameChange} />
      <GorillaPicker
        open={choosing}
        gorillas={gorillas}
        selectedId={gorillaId}
        takenId={props.takenId}
        renderPortrait={renderPortrait}
        onSelect={props.onGorillaChange}
        onClose={() => setChoosing(false)}
      />
    </div>
  );
}
