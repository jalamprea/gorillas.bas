import type { RefObject } from 'preact';
import { useId, useRef } from 'preact/hooks';
import { format, useMessages } from '../../i18n';
import type { Entry, Field } from './draft';
import { messages } from './messages';
import { useHoldRepeat } from './use-hold-repeat';

interface NumberFieldProps {
  field: Field;
  entry: Entry;
  previous: number | undefined;
  disabled: boolean;
  /** Ids of the texts that explain the field. */
  describedBy: string;
  touch: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onText(text: string): void;
  onStep(delta: number): void;
  onEnter(): void;
  onFocus(): void;
  onBlur(text: string, next: EventTarget | null): void;
}

export function NumberField(props: NumberFieldProps) {
  const { field, entry, previous, disabled, touch, inputRef, onText, onStep, onEnter } = props;
  const t = useMessages(messages);
  const id = useId();
  const less = useHoldRepeat(() => onStep(-1), disabled);
  const more = useHoldRepeat(() => onStep(1), disabled);
  const focusedByPress = useRef(false);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) onEnter();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      onStep((event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1));
    }
  };

  return (
    <div class="throw-controls__field">
      <div class="throw-controls__caption">
        <label for={id}>{t[field]}</label>
        {previous !== undefined && (
          <span id={`${id}-previous`}>
            <span class="visually-hidden">{format(t.previousLong, { value: previous })}</span>
            <span aria-hidden="true">{format(t.previous, { value: previous })}</span>
          </span>
        )}
      </div>
      <div class="throw-controls__stepper">
        <button type="button" class="button" aria-label={t[`${field}_less`]} {...less}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          ref={inputRef}
          id={id}
          class="field"
          type="text"
          inputMode={touch ? 'none' : 'numeric'}
          enterKeyHint={field === 'angle' ? 'next' : 'go'}
          autoComplete="off"
          value={entry.text}
          aria-invalid={entry.problem !== null}
          aria-describedby={`${props.describedBy} ${id}-previous`}
          onInput={(event) => onText(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          onFocus={(event) => {
            event.currentTarget.select();
            props.onFocus();
          }}
          onBlur={(event) => props.onBlur(event.currentTarget.value, event.relatedTarget)}
          onMouseDown={(event) => {
            focusedByPress.current = document.activeElement !== event.currentTarget;
          }}
          onClick={(event) => {
            // Releasing the pointer drops the selection made on focus.
            if (focusedByPress.current) event.currentTarget.select();
          }}
        />
        <button type="button" class="button" aria-label={t[`${field}_more`]} {...more}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  );
}
