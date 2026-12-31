import { useMessages } from '../i18n';
import { install, installPrompt } from './install';
import { pwaMessages } from './messages';

/** Renders nothing when the browser cannot install the game or it is already installed. */
export function InstallButton() {
  const t = useMessages(pwaMessages);
  if (!installPrompt.value) return null;
  return (
    <button type="button" class="button" onClick={install}>
      {t.install}
    </button>
  );
}
