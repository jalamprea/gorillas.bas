import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { useMessages } from '../../i18n';
import { messages } from './messages';
import { Modal } from './modal';

export interface GorillaOption {
  readonly id: string;
  readonly name: string;
}

export type RenderPortrait = (id: string, size: number) => ComponentChildren;

interface GorillaPickerProps {
  readonly open: boolean;
  readonly gorillas: readonly GorillaOption[];
  readonly selectedId: string;
  /** Gorilla of the other player, which cannot be chosen. */
  readonly takenId?: string | undefined;
  readonly renderPortrait: RenderPortrait;
  readonly onSelect: (id: string) => void;
  readonly onClose: () => void;
}

export function GorillaPicker(props: GorillaPickerProps) {
  const t = useMessages(messages);
  const group = useId();
  return (
    <Modal open={props.open} title={t.choose} onClose={props.onClose}>
      <fieldset class="gorilla-picker">
        <legend class="visually-hidden">{t.choose}</legend>
        {props.gorillas.map(({ id, name }) => (
          <label key={id} class="gorilla-picker__option">
            <input
              class="visually-hidden"
              type="radio"
              name={group}
              value={id}
              checked={id === props.selectedId}
              disabled={id === props.takenId}
              onChange={() => props.onSelect(id)}
            />
            <span class="gorilla-picker__portrait" aria-hidden="true">
              {props.renderPortrait(id, 96)}
            </span>
            <span class="gorilla-picker__name">{name}</span>
            {id === props.takenId && <span class="gorilla-picker__taken">{t.taken}</span>}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        class="gorilla-picker__done button button--primary"
        onClick={props.onClose}
      >
        {t.done}
      </button>
    </Modal>
  );
}
