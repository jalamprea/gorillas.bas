import { useId, useState } from 'preact/hooks';
import { useMessages } from '../../i18n';
import { cleanName, limitName } from '../../storage';
import { messages } from './messages';

interface NameFieldProps {
  readonly name: string;
  readonly onChange: (name: string) => void;
}

/** The name changes when leaving the field. An empty one brings back the previous name. */
export function NameField({ name, onChange }: NameFieldProps) {
  const t = useMessages(messages);
  const id = useId();
  /** Null unless the player is editing. */
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    const next = cleanName(draft ?? name) || name;
    setDraft(null);
    if (next !== name) onChange(next);
  };

  return (
    <div class="player-card__name">
      <label for={id}>{t.name}</label>
      <input
        id={id}
        class="field"
        type="text"
        value={draft ?? name}
        autocomplete="off"
        autocapitalize="words"
        spellcheck={false}
        enterkeyhint="done"
        onInput={(event) => {
          const input = event.currentTarget;
          // Cutting the text while a character is being composed would break it.
          if (!event.isComposing) input.value = limitName(input.value);
          setDraft(input.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
        }}
        onBlur={commit}
      />
    </div>
  );
}
