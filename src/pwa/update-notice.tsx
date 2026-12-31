import { useMessages } from '../i18n';
import { pwaMessages } from './messages';
import { applyUpdate, updateReady } from './updates';
import './update-notice.css';

/** Place it on the start screen only, never during a match. */
export function UpdateNotice() {
  const t = useMessages(pwaMessages);
  // The live region exists before its text, or screen readers would not announce it.
  return (
    <div role="status">
      {updateReady.value && (
        <div class="update-notice">
          <p>{t.updateReady}</p>
          <button type="button" class="button" onClick={applyUpdate}>
            {t.update}
          </button>
        </div>
      )}
    </div>
  );
}
