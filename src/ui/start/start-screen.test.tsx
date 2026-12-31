// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../../app/types';
import { language } from '../../i18n';
import { cpuLevel, type Profile } from '../../storage';
import { StartScreen } from '.';

const gorillas = ['rusty', 'silver', 'snow'].map((id) => ({ id, name: id.toUpperCase() }));
const onStart = vi.fn<(setup: MatchSetup) => void>();
const onOpenTutorial = vi.fn<(setup: MatchSetup) => void>();
const onProfileChange = vi.fn<(profile: Profile) => void>();

function Home({ gorillaId = 'rusty', hasHistory = false }) {
  const [profile, setProfile] = useState<Profile>({ version: 1, name: 'Ana', gorillaId });
  return (
    <StartScreen
      profile={profile}
      gorillas={gorillas}
      renderPortrait={(id) => <i data-portrait={id} />}
      onProfileChange={(next) => {
        onProfileChange(next);
        setProfile(next);
      }}
      onStart={onStart}
      onOpenHistory={() => {}}
      hasHistory={hasHistory}
      onOpenTutorial={onOpenTutorial}
    />
  );
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const nameField = () => screen.getByLabelText<HTMLInputElement>('Name');

function writeName(name: string): void {
  fireEvent.input(nameField(), { target: { value: name } });
  fireEvent.blur(nameField());
}

beforeEach(() => {
  localStorage.clear();
  cpuLevel.value = 'normal';
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  language.value = 'en';
});

describe('solo', () => {
  it('starts with one tap', () => {
    render(<Home />);
    press('Play solo');
    expect(onStart).toHaveBeenCalledExactlyOnceWith({
      mode: 'solo',
      cpuLevel: 'normal',
      players: [
        { kind: 'human', name: 'Ana', gorillaId: 'rusty' },
        { kind: 'cpu', name: 'Colonel Kernel', gorillaId: 'silver' },
      ],
    });
  });

  it('remembers the level for the next time', () => {
    render(<Home />);
    fireEvent.click(screen.getByRole('radio', { name: 'Hard' }));
    cleanup();
    render(<Home />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Hard' }).checked).toBe(true);
    press('Play solo');
    expect(onStart.mock.lastCall?.[0].cpuLevel).toBe('hard');
    expect(localStorage.getItem('gorillas:cpu-level')).toBe('hard');
  });

  it('replaces a gorilla that no longer exists', () => {
    render(<Home gorillaId="extinct" />);
    press('Play solo');
    const ids = onStart.mock.lastCall?.[0].players.map((player) => player.gorillaId);
    expect(ids).toEqual(['rusty', 'silver']);
  });

  it('names the computer in the current language', () => {
    language.value = 'es';
    render(<Home />);
    press('Jugar en solitario');
    expect(onStart.mock.lastCall?.[0].players[1].name).toBe('Coronel Kernel');
  });
});

describe('profile', () => {
  it('saves a clean name when leaving the field', () => {
    render(<Home />);
    writeName('  Ana   María ');
    expect(onProfileChange).toHaveBeenCalledExactlyOnceWith({
      version: 1,
      name: 'Ana María',
      gorillaId: 'rusty',
    });
    expect(nameField().value).toBe('Ana María');
  });

  it('brings back the previous name when the field is left empty', () => {
    render(<Home />);
    writeName('   ');
    expect(onProfileChange).not.toHaveBeenCalled();
    expect(nameField().value).toBe('Ana');
  });

  it('does not accept more characters than a name can have', () => {
    render(<Home />);
    fireEvent.input(nameField(), { target: { value: '12345678901234567890' } });
    expect(nameField().value).toBe('1234567890123456');
  });

  it('changes the gorilla from the picker', () => {
    render(<Home />);
    press(/Change gorilla/);
    const dialog = within(screen.getByRole('dialog', { name: 'Choose a gorilla' }));
    fireEvent.click(dialog.getByRole('radio', { name: 'SNOW' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Done' }));
    expect(onProfileChange.mock.lastCall?.[0].gorillaId).toBe('snow');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('2 players', () => {
  it('starts without filling anything', () => {
    render(<Home />);
    press('2 players');
    press('Start match');
    const setup = onStart.mock.lastCall?.[0];
    expect(setup).toMatchObject({
      mode: 'local',
      cpuLevel: null,
      players: [
        { kind: 'human', name: 'Ana', gorillaId: 'rusty' },
        { kind: 'human', gorillaId: 'silver' },
      ],
    });
    expect(setup?.players[1].name).not.toBe('');
  });

  it('lets the guest choose a name and any gorilla but the one of player 1', () => {
    render(<Home />);
    press('2 players');
    writeName('Luis');
    press(/Change gorilla/);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /RUSTY/ }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'SNOW' }));
    press('Done');
    press('Start match');
    expect(onStart.mock.lastCall?.[0].players[1]).toEqual({
      kind: 'human',
      name: 'Luis',
      gorillaId: 'snow',
    });
    expect(onProfileChange).not.toHaveBeenCalled();
  });

  it('can go back', () => {
    render(<Home />);
    press('2 players');
    press('Back');
    expect(nameField().value).toBe('Ana');
    press('Play solo');
    expect(onStart).toHaveBeenCalledOnce();
  });
});

it('offers the history only when there is one', () => {
  render(<Home />);
  expect(screen.queryByRole('button', { name: 'History' })).toBeNull();
  cleanup();
  render(<Home hasHistory />);
  expect(screen.getByRole('button', { name: 'History' })).toBeTruthy();
});

it('opens the tutorial only on request, with the match that comes after it', () => {
  render(<Home />);
  expect(onOpenTutorial).not.toHaveBeenCalled();
  press('How to play');
  press('Play solo');
  expect(onOpenTutorial).toHaveBeenCalledExactlyOnceWith(onStart.mock.lastCall?.[0]);
  press('2 players');
  expect(screen.queryByRole('button', { name: 'How to play' })).toBeNull();
});
