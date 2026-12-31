import { useEffect, useState } from 'preact/hooks';
import { GORILLAS, GorillaPortrait, gorillaMessages, isGorillaId } from '../art';
import { createAudioPlayer, MuteButton } from '../audio';
import type { MatchState } from '../core';
import { useMessages } from '../i18n';
import { InstallButton, UpdateNotice } from '../pwa';
import {
  addHistoryEntry,
  buildHistoryEntry,
  clearHistory,
  createDefaultProfile,
  type HistoryEntry,
  history,
  loadHistory,
  loadProfile,
  profile,
  saveProfile,
  watchHistory,
  watchProfile,
} from '../storage';
import { TutorialScreen } from '../tutorial';
import { HistoryScreen } from '../ui/history';
import { LanguageSelector } from '../ui/language';
import { ResultScreen } from '../ui/result';
import { StartScreen } from '../ui/start';
import { FullscreenButton } from './fullscreen';
import { MatchScreen } from './match-screen';
import { randomId, randomSeed } from './random';
import type { MatchSetup } from './types';
import { useDoubleClickGuard } from './use-double-click-guard';
import './app.css';

type Screen =
  | { readonly name: 'start'; readonly returning?: boolean }
  | { readonly name: 'history' }
  | { readonly name: 'tutorial'; readonly setup: MatchSetup }
  | {
      readonly name: 'match';
      readonly id: string;
      readonly seed: number;
      readonly setup: MatchSetup;
    }
  | {
      readonly name: 'result';
      readonly setup: MatchSetup;
      readonly entry: HistoryEntry;
      readonly saved: boolean;
    };

const audio = createAudioPlayer();

/** Load what the browser remembers. Call it once, after choosing the language. */
export function initApp(): void {
  if (!loadProfile()) saveProfile(createDefaultProfile());
  loadHistory();
  watchProfile();
  watchHistory();
}

const renderPortrait = (id: string, size: number) => <GorillaPortrait id={id} size={size} />;

/** Browsers block sound until a gesture, and phones may suspend it again later. */
function useAudioUnlock(): void {
  useEffect(() => {
    const unlock = () => audio.unlock();
    const events = ['click', 'keydown'] as const;
    for (const event of events) window.addEventListener(event, unlock, true);
    return () => {
      for (const event of events) window.removeEventListener(event, unlock, true);
    };
  }, []);
}

export function App() {
  const names = useMessages(gorillaMessages);
  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [introPlayed, setIntroPlayed] = useState(false);
  useAudioUnlock();
  useDoubleClickGuard(screen);

  const goHome = () => setScreen({ name: 'start', returning: true });

  const startMatch = (setup: MatchSetup) => {
    if (!introPlayed) audio.play('intro');
    setIntroPlayed(true);
    setScreen({ name: 'match', id: randomId(), seed: randomSeed(), setup });
  };

  const finishMatch = (id: string, setup: MatchSetup, state: MatchState) => {
    const entry = buildHistoryEntry({ id, setup, state, finishedAt: new Date().toISOString() });
    setScreen({ name: 'result', setup, entry, saved: addHistoryEntry(entry) });
  };

  switch (screen.name) {
    case 'start':
      return (
        <>
          <StartScreen
            returning={screen.returning ?? false}
            profile={profile.value ?? createDefaultProfile()}
            gorillas={GORILLAS.map(({ id }) => ({ id, name: isGorillaId(id) ? names[id] : id }))}
            renderPortrait={renderPortrait}
            onProfileChange={saveProfile}
            onStart={startMatch}
            onOpenHistory={() => setScreen({ name: 'history' })}
            hasHistory={history.value.length > 0}
            onOpenTutorial={(setup) => setScreen({ name: 'tutorial', setup })}
            corner={
              <>
                <InstallButton />
                <LanguageSelector />
                <MuteButton player={audio} />
                <FullscreenButton />
              </>
            }
          />
          <UpdateNotice />
        </>
      );
    case 'history':
      return (
        <HistoryScreen
          entries={history.value}
          renderPortrait={renderPortrait}
          onBack={goHome}
          onClear={clearHistory}
        />
      );
    case 'tutorial':
      return (
        <TutorialScreen
          setup={screen.setup}
          audio={audio}
          onPlay={() => startMatch(screen.setup)}
          onLeave={goHome}
        />
      );
    case 'match':
      return (
        <MatchScreen
          key={screen.id}
          setup={screen.setup}
          seed={screen.seed}
          audio={audio}
          onFinish={(state) => finishMatch(screen.id, screen.setup, state)}
          onLeave={goHome}
        />
      );
    case 'result':
      return (
        <ResultScreen
          entry={screen.entry}
          saved={screen.saved}
          renderPortrait={renderPortrait}
          onRematch={() => startMatch(screen.setup)}
          onHome={goHome}
        />
      );
  }
}
