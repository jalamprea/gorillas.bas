import { useEffect, useRef, useState } from 'preact/hooks';
import { useMessages } from '../i18n';
import { appMessages } from './messages';

type FullscreenSupport = 'button' | 'homeScreen' | 'none';

interface Environment {
  readonly fullscreenEnabled: boolean | undefined;
  /** Only Safari on iOS defines it. True when opened from the home screen. */
  readonly standalone: boolean | undefined;
}

/** iPhone cannot make a page full screen, but can open it from the home screen without bars. */
export function fullscreenSupport({
  fullscreenEnabled,
  standalone,
}: Environment): FullscreenSupport {
  if (standalone) return 'none';
  if (fullscreenEnabled) return 'button';
  return standalone === false ? 'homeScreen' : 'none';
}

function currentSupport(): FullscreenSupport {
  return fullscreenSupport({
    fullscreenEnabled: document.fullscreenEnabled,
    standalone: (navigator as Navigator & { standalone?: boolean }).standalone,
  });
}

export function FullscreenButton() {
  const t = useMessages(appMessages);
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  const dialog = useRef<HTMLDialogElement>(null);
  const support = currentSupport();

  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  if (support === 'none') return null;

  const toggle = () => {
    if (support === 'homeScreen') dialog.current?.showModal();
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    // The browser may refuse, for example inside a frame. The game works the same.
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  };

  return (
    <>
      <button
        type="button"
        class="button button--quiet icon-button"
        aria-label={active ? t.exitFullscreen : t.enterFullscreen}
        onClick={toggle}
      >
        <svg viewBox="0 0 12 12" width="24" height="24" aria-hidden="true">
          <path
            fill="currentColor"
            d={
              active
                ? 'M4 0h1v5H0V4h4zM7 0h1v4h4v1H7zM0 7h5v5H4V8H0zM7 7h5v1H8v4H7z'
                : 'M0 0h5v1H1v4H0zM7 0h5v5h-1V1H7zM0 7h1v4h4v1H0zM11 7h1v5H7v-1h4z'
            }
          />
        </svg>
      </button>
      {support === 'homeScreen' && (
        <dialog ref={dialog} class="panel dialog" aria-labelledby="home-screen-title">
          <h2 id="home-screen-title" class="panel__title">
            {t.homeScreenTitle}
          </h2>
          <p>{t.homeScreenHelp}</p>
          <form method="dialog" class="dialog__actions">
            <button type="submit" class="button">
              {t.close}
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
