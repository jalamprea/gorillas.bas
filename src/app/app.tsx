import { useEffect, useState } from 'preact/hooks';
import { GORILLAS, GorillaPortrait, gorillaMessages, isGorillaId } from '../art';
import { createAudioPlayer, MuteButton } from '../audio';
import { CURRENT_RULES, DEFAULT_POINTS_TO_WIN, type MatchState } from '../core';
import { useMessages } from '../i18n';
import { InstallButton, UpdateNotice } from '../pwa';
import {
  addHistoryEntry,
  buildHistoryEntry,
  clearHistory,
  clearOngoingMatch,
  createDefaultProfile,
  type HistoryEntry,
  history,
  loadHistory,
  loadOngoingMatch,
  loadProfile,
  type OngoingMatch,
  profile,
  saveOngoingMatch,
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
  | { readonly name: 'match'; readonly match: OngoingMatch }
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

/** Phones close the page while the player answers a message. The match waits for them. */
function firstScreen(): Screen {
  const match = loadOngoingMatch();
  return match ? { name: 'match', match } : { name: 'start' };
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
  const [screen, setScreen] = useState<Screen>(firstScreen);
  const [introPlayed, setIntroPlayed] = useState(false);
  useAudioUnlock();
  useDoubleClickGuard(screen);

  const goHome = () => setScreen({ name: 'start', returning: true });

  const startMatch = (setup: MatchSetup) => {
    if (!introPlayed) audio.play('intro');
    setIntroPlayed(true);
    const config = {
      seed: randomSeed(),
      pointsToWin: DEFAULT_POINTS_TO_WIN,
      rules: CURRENT_RULES,
    };
    const match = { id: randomId(), setup, record: { version: 1, config, throws: [] } } as const;
    saveOngoingMatch(match);
    setScreen({ name: 'match', match });
  };

  const finishMatch = ({ id, setup }: OngoingMatch, state: MatchState) => {
    const entry = buildHistoryEntry({ id, setup, state, finishedAt: new Date().toISOString() });
    const saved = addHistoryEntry(entry);
    clearOngoingMatch();
    setScreen({ name: 'result', setup, entry, saved });
  };

  const leaveMatch = () => {
    clearOngoingMatch();
    goHome();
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
          key={screen.match.id}
          setup={screen.match.setup}
          record={screen.match.record}
          audio={audio}
          onThrow={(record) => saveOngoingMatch({ ...screen.match, record })}
          onFinish={(state) => finishMatch(screen.match, state)}
          onLeave={leaveMatch}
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
