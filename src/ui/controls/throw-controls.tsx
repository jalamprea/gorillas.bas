import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { LIMITS, type PlayerIndex, type Throw } from '../../core';
import { format, useMessages } from '../../i18n';
import { AimDial } from './aim-dial';
import { type Draft, type Entry, type Field, START_DRAFT, settle, stepText } from './draft';
import { type Key, Keypad } from './keypad';
import { messages } from './messages';
import { NumberField } from './number-field';
import './throw-controls.css';
import { useCoarsePointer } from './use-coarse-pointer';

export interface ThrowControlsProps {
  /** Whose turn it is. On wide screens the controls stay on their side. */
  player: PlayerIndex;
  /** The banana is flying or the computer is playing. */
  disabled: boolean;
  /** Last throw of this player in this round. */
  previousThrow: Throw | null;
  showHint: boolean;
  /** First interaction with any control while the hint is visible. */
  onHintDismiss(): void;
  /** Only called with a valid throw. */
  onThrow(shot: Throw): void;
  /** Use the on-screen keypad. Detected from the device by default. */
  coarsePointer?: boolean;
}

const FIELDS = ['angle', 'velocity'] as const;

/** Keep this mounted during the whole match: it remembers the values of each player. */
export function ThrowControls(props: ThrowControlsProps) {
  const { player, disabled, previousThrow, showHint, onHintDismiss, onThrow } = props;
  const t = useMessages(messages);
  const id = useId();
  const detected = useCoarsePointer();
  const touch = props.coarsePointer ?? detected;
  const [drafts, setDrafts] = useState<readonly [Draft, Draft]>([START_DRAFT, START_DRAFT]);
  const [active, setActive] = useState<Field | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const hintDismissed = useRef(false);
  const angleInput = useRef<HTMLInputElement>(null);
  const velocityInput = useRef<HTMLInputElement>(null);
  const inputs = { angle: angleInput, velocity: velocityInput };
  const draft = drafts[player];

  useEffect(() => {
    if (disabled) setActive(null);
    else if (!touch && !document.activeElement?.closest('dialog, [role="dialog"]')) {
      angleInput.current?.focus({ preventScroll: true });
    }
  }, [player, disabled, touch]);

  const update = (changes: Partial<Draft>) =>
    setDrafts(([left, right]) =>
      player === 0 ? [{ ...left, ...changes }, right] : [left, { ...right, ...changes }],
    );

  const changeText = (field: Field, text: string) => {
    // A visible message stays until the value is fixed, and none appears while typing.
    const problem = settle(field, text).problem && draft[field].problem;
    update({ [field]: { text, problem } });
  };

  const step = (field: Field, delta: number) => {
    const input = inputs[field].current;
    if (!input) return;
    const text = stepText(field, input.value, delta);
    input.value = text;
    if (document.activeElement === input) input.select();
    update({ [field]: { text, problem: null } });
    setAnnouncement(`${t[field]} ${text}`);
  };

  const submit = () => {
    if (disabled) return;
    const angle = settle('angle', draft.angle.text);
    const velocity = settle('velocity', draft.velocity.text);
    update({ angle, velocity });
    if (angle.problem || velocity.problem) {
      inputs[angle.problem ? 'angle' : 'velocity'].current?.focus();
      return;
    }
    if (touch) {
      setActive(null);
      for (const field of FIELDS) inputs[field].current?.blur();
    }
    onThrow({ angle: Number(angle.text), velocity: Number(velocity.text) });
  };

  const advance = (field: Field) => {
    if (field === 'angle') velocityInput.current?.focus();
    else submit();
  };

  const pressKey = (field: Field, key: Key) => {
    if (key === 'enter') return advance(field);
    const input = inputs[field].current;
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    if (key !== 'delete') input.setRangeText(key, start, end, 'end');
    else input.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
    changeText(field, input.value);
  };

  const finish = (field: Field, text: string, next: EventTarget | null) => {
    // Screen readers move the focus to the keypad. The value is not finished yet.
    if (next instanceof Element && next.closest('.throw-controls__keypad')) return;
    update({ [field]: settle(field, text) });
  };

  const dismissHint = (event: Event) => {
    if (!showHint || hintDismissed.current) return;
    if (!(event.target instanceof Element) || !event.target.closest('button, input')) return;
    if (event instanceof KeyboardEvent && ['Tab', 'Shift'].includes(event.key)) return;
    hintDismissed.current = true;
    onHintDismiss();
  };

  const errorText = (field: Field, { problem }: Entry) =>
    problem && format(t[`${field}_${problem}`], LIMITS[field]);
  // There is room for one message: the one of the active field goes first.
  const shownError =
    active && draft[active].problem ? active : FIELDS.find((field) => draft[field].problem);
  const keypadField = touch && !disabled ? active : null;

  return (
    <form
      class={`throw-controls throw-controls--player-${player}`}
      aria-label={t.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onPointerDownCapture={dismissHint}
      onKeyDownCapture={dismissHint}
      onClickCapture={dismissHint}
      // Not in the capture phase: hiding the hint renders the field again before its new text is read.
      onInput={dismissHint}
      onMouseDown={(event) => {
        // Pressing a button keeps the field active, and so its keypad open.
        if (event.target instanceof Element && event.target.closest('button')) {
          event.preventDefault();
        }
      }}
      onFocusOut={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node && event.currentTarget.contains(next))) setActive(null);
      }}
    >
      <fieldset
        class={`panel throw-controls__panel${keypadField ? ' throw-controls__panel--keypad' : ''}`}
        disabled={disabled}
      >
        <div class="throw-controls__main">
          {FIELDS.map((field) => (
            <NumberField
              key={field}
              field={field}
              entry={draft[field]}
              previous={previousThrow?.[field]}
              disabled={disabled}
              describedBy={`${id}-${field}-error ${id}-hint`}
              touch={touch}
              inputRef={inputs[field]}
              onText={(text) => changeText(field, text)}
              onStep={(delta) => step(field, delta)}
              onEnter={() => advance(field)}
              onFocus={() => setActive(field)}
              onBlur={(text, next) => finish(field, text, next)}
            />
          ))}
          <div class="throw-controls__message" aria-live="polite">
            {FIELDS.map((field) => {
              const text = errorText(field, draft[field]);
              return (
                text && (
                  <p
                    key={field}
                    id={`${id}-${field}-error`}
                    class={field === shownError ? 'throw-controls__error' : 'visually-hidden'}
                  >
                    {text}
                  </p>
                )
              );
            })}
            {showHint && !shownError && <p id={`${id}-hint`}>{t.hint}</p>}
          </div>
          <AimDial player={player} draft={draft} />
          <button type="submit" class="button button--primary throw-controls__throw">
            {t.throw}
          </button>
        </div>
        {keypadField && <Keypad field={keypadField} onKey={(key) => pressKey(keypadField, key)} />}
      </fieldset>
      <p class="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </form>
  );
}
