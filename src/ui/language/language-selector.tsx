import { useId } from 'preact/hooks';
import {
  defineMessages,
  LANGUAGES,
  type Language,
  language,
  setLanguage,
  useMessages,
} from '../../i18n';
import './language-selector.css';

const messages = defineMessages({
  en: { language: 'Language' },
  es: { language: 'Idioma' },
});

/** Each language is written in itself, so anyone can find theirs. */
const NATIVE_NAMES: Readonly<Record<Language, string>> = { en: 'English', es: 'Español' };

export function LanguageSelector() {
  const t = useMessages(messages);
  const group = useId();
  return (
    <fieldset class="language-selector">
      <legend class="visually-hidden">{t.language}</legend>
      {LANGUAGES.map((option) => (
        <label key={option} class="language-selector__option" lang={option}>
          <input
            class="visually-hidden"
            type="radio"
            name={group}
            value={option}
            checked={language.value === option}
            onChange={() => setLanguage(option)}
          />
          {NATIVE_NAMES[option]}
        </label>
      ))}
    </fieldset>
  );
}
