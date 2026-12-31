import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { LIMITS, type PlayerIndex, type Throw } from '../../core';
import { format, useMessages } from '../../i18n';
import { AimDial } from './aim-dial';
import { AimInstrument, protractorCenter } from './aim-instrument';
import { type Reader, readAngleFromBelow } from './aiming';
import { type Draft, draftOf, type Entry, type Field, settle, stepText } from './draft';
import { type Key, Keypad } from './keypad';
import { messages } from './messages';
import { NumberField } from './number-field';
import './throw-controls.css';
import { useCoarsePointer } from './use-coarse-pointer';
import type { DragTarget } from './use-drag';

export interface ThrowControlsProps {
  /** Whose turn it is. On wide screens the controls stay on their side. */
  player: PlayerIndex;
  /** The banana is flying or the computer is playing. */
  disabled: boolean;
  /** Last throw of this player in this round. */
  previousThrow: Throw | null;
  /** Values each player starts with, when a match continues. */
  initialThrows?: readonly [Throw | null, Throw | null];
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
  const [drafts, setDrafts] = useState<readonly [Draft, Draft]>(() => [
    draftOf(props.initialThrows?.[0]),
    draftOf(props.initialThrows?.[1]),
  ]);
  const [active, setActive] = useState<Field | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // Open from the start. Whoever closes it finds it closed on their next turn.
  const [instruments, setInstruments] = useState<readonly [boolean, boolean]>([true, true]);
  const protractor = useRef<HTMLDivElement>(null);
  const hintDismissed = useRef(false);
  const angleInput = useRef<HTMLInputElement>(null);
  const velocityInput = useRef<HTMLInputElement>(null);
  const inputs = { angle: angleInput, velocity: velocityInput };
  const draft = drafts[player];
  const keypadField = touch && !disabled ? active : null;
  // The keypad needs the same space, and gives it back when it closes.
  const aiming = instruments[player] && !disabled && !keypadField;

  useEffect(() => {
    if (disabled) setActive(null);
    else if (!touch && !document.activeElement?.closest('dialog, [role="dialog"]')) {
      (protractor.current ?? angleInput.current)?.focus({ preventScroll: true });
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

  /** Change a field from outside. If it has the focus, typing replaces the new value. */
  const replace = (field: Field, entry: Entry) => {
    const input = inputs[field].current;
    if (input) input.value = entry.text;
    if (input && document.activeElement === input) input.select();
    update({ [field]: entry });
  };

  const stepSilently = (field: Field, delta: number): string => {
    const text = stepText(field, inputs[field].current?.value ?? draft[field].text, delta);
    replace(field, { text, problem: null });
    return text;
  };

  const step = (field: Field, delta: number) =>
    setAnnouncement(`${t[field]} ${stepSilently(field, delta)}`);

  const openInstrument = (open: boolean) => {
    setInstruments(([left, right]) => (player === 0 ? [open, right] : [left, open]));
    // Both need the space over the controls.
    if (open && touch) for (const field of FIELDS) inputs[field].current?.blur();
    // The instrument may take the focus away with it.
    if (!open && !touch) angleInput.current?.focus({ preventScroll: true });
  };

  const dragTarget = (field: Field): DragTarget => {
    const entry = draft[field];
    return {
      value: settle(field, entry.text).problem ? Number.NaN : Number(entry.text),
      onStart: () => () => replace(field, entry),
      onChange: (value) => replace(field, { text: String(value), problem: null }),
      onEnd() {
        setAnnouncement(`${t[field]} ${inputs[field].current?.value}`);
        // Touch screens send no click after a drag.
        dismissHint();
      },
    };
  };
  const targets = { angle: dragTarget('angle'), velocity: dragTarget('velocity') };

  /** The protractor may open with this same gesture, so its place is only known later. */
  const readFromDial = (): Reader => {
    let read: Reader | null = null;
    return (at) => {
      if (!protractor.current) return null;
      read ??= readAngleFromBelow(protractorCenter(protractor.current), player);
      return read(at);
    };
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

  const dismissHint = () => {
    if (!showHint || hintDismissed.current) return;
    hintDismissed.current = true;
    onHintDismiss();
  };

  const dismissHintAfter = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    if (!event.target.closest('button, input, [role="slider"]')) return;
    if (event instanceof KeyboardEvent && ['Tab', 'Shift'].includes(event.key)) return;
    dismissHint();
  };

  const errorText = (field: Field, { problem }: Entry) =>
    problem && format(t[`${field}_${problem}`], LIMITS[field]);
  // There is room for one message: the one of the active field goes first.
  const shownError =
    active && draft[active].problem ? active : FIELDS.find((field) => draft[field].problem);

  return (
    <form
      class={`throw-controls throw-controls--player-${player}`}
      aria-label={t.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      // Hiding the hint moves the controls and renders the fields again. It waits until the
      // click has landed and the new text has been read: never while pressing or capturing.
      onClick={dismissHintAfter}
      onInput={dismissHintAfter}
      onMouseDown={(event) => {
        // Pressing keeps the field active, and so its keypad open and the typing in place.
        if (event.target instanceof Element && event.target.closest('button, [role="slider"]')) {
          event.preventDefault();
        }
      }}
      onKeyDown={(event) => {
        dismissHintAfter(event);
        if (event.key !== 'Escape' || !aiming) return;
        event.preventDefault();
        openInstrument(false);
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
              onFocus={() => {
                setActive(field);
                if (!touch) return;
                // The keypad moves the field, so the click of this tap may land outside it.
                dismissHint();
              }}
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
            {aiming && !showHint && !shownError && <p class="throw-controls__help">{t.aimHelp}</p>}
          </div>
          <AimDial
            player={player}
            draft={draft}
            disabled={disabled}
            open={aiming}
            target={targets.angle}
            begin={readFromDial}
            onToggle={() => openInstrument(!aiming)}
          />
          {aiming && (
            <AimInstrument
              key={player}
              player={player}
              previous={previousThrow}
              targets={targets}
              protractor={protractor}
              onStep={stepSilently}
              onEnter={advance}
              onType={(field) => inputs[field].current?.focus()}
            />
          )}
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
