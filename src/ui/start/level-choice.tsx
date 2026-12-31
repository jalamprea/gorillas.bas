import { useId } from 'preact/hooks';
import type { CpuLevel } from '../../app/types';
import { useMessages } from '../../i18n';
import { CPU_LEVELS } from '../../storage';
import { levelMessages, messages } from './messages';

interface LevelChoiceProps {
  readonly level: CpuLevel;
  readonly onChange: (level: CpuLevel) => void;
}

export function LevelChoice({ level, onChange }: LevelChoiceProps) {
  const t = useMessages(messages);
  const names = useMessages(levelMessages);
  const group = useId();
  return (
    <fieldset class="level-choice">
      <legend>{t.level}</legend>
      {CPU_LEVELS.map((option) => (
        <label key={option} class="level-choice__option">
          <input
            class="visually-hidden"
            type="radio"
            name={group}
            value={option}
            checked={option === level}
            onChange={() => onChange(option)}
          />
          {names[option]}
        </label>
      ))}
    </fieldset>
  );
}
