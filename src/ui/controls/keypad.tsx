import { useMessages } from '../../i18n';
import type { Field } from './draft';
import { messages } from './messages';

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'delete' | 'enter';

const KEYS: readonly Key[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'delete', 'enter'];

export function Keypad({ field, onKey }: { field: Field; onKey(key: Key): void }) {
  const t = useMessages(messages);
  const label = (key: Key) => {
    if (key === 'delete') return t.delete;
    if (key === 'enter') return field === 'angle' ? t.next : t.throw;
    return key;
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset inside the controls adds nothing
    <div class="throw-controls__keypad" role="group" aria-label={t.keypad}>
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          class={`button throw-controls__key throw-controls__key--${key === '0' ? 'zero' : key}`}
          onClick={() => onKey(key)}
        >
          {label(key)}
        </button>
      ))}
    </div>
  );
}
