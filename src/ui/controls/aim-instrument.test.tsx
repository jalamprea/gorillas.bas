// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThrowControls, type ThrowControlsProps } from '.';

const onThrow = vi.fn();

const defaults: ThrowControlsProps = {
  player: 0,
  disabled: false,
  previousThrow: null,
  showHint: false,
  onHintDismiss: vi.fn(),
  onThrow,
  coarsePointer: false,
};

function setup(props: Partial<ThrowControlsProps> = {}) {
  const view = render(<ThrowControls {...defaults} {...props} />);
  return (next: Partial<ThrowControlsProps>) =>
    view.rerender(<ThrowControls {...defaults} {...props} {...next} />);
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const slider = (name: string) => screen.getByRole('slider', { name });
const dial = () => screen.getByRole('button', { name: 'Aim by dragging' });
const isOpen = () => screen.queryAllByRole('slider').length > 0;
const toggle = () => fireEvent.click(dial(), { detail: 1 });

// The instrument is drawn at 1 pixel per unit, with its top left corner at 0, 0.
const CENTER = { x: 180, y: 176 };
const polar = (degrees: number, radius = 140) => ({
  clientX: CENTER.x + Math.cos((degrees * Math.PI) / 180) * radius,
  clientY: CENTER.y - Math.sin((degrees * Math.PI) / 180) * radius,
});

type Kind = 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel';
/** Events are 1 second apart, unless told otherwise, so every position is a deliberate one. */
let now = 0;
function pointer(
  target: Element,
  kind: Kind,
  at: { clientX: number; clientY: number } = polar(45),
  { pointerId = 1, after = 1000 } = {},
) {
  now += after;
  vi.spyOn(Event.prototype, 'timeStamp', 'get').mockReturnValue(now);
  fireEvent[kind](target, { ...at, pointerId, button: 0 });
}

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.setPointerCapture = vi.fn();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 360, 184));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('opening', () => {
  it('is open from the start for both players', () => {
    const update = setup();
    expect(isOpen()).toBe(true);
    expect(dial().getAttribute('aria-expanded')).toBe('true');
    update({ player: 1 });
    expect(isOpen()).toBe(true);
  });

  it('the dial closes and opens it, and Escape closes it', () => {
    setup();
    toggle();
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(field('Angle'));
    toggle();
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(slider('Angle'), { key: 'Escape' });
    expect(isOpen()).toBe(false);
  });

  it('hides while the banana flies and stays closed only for the player who closed it', () => {
    const update = setup();
    toggle();
    update({ disabled: true, player: 1 });
    expect(isOpen()).toBe(false);
    update({ player: 1 });
    expect(isOpen()).toBe(true);
    update({ player: 0 });
    expect(isOpen()).toBe(false);
  });

  it('lends its place to the keypad and comes back', () => {
    setup({ coarsePointer: true });
    act(() => field('Angle').focus());
    expect(screen.getByRole('group', { name: 'Keypad' })).toBeTruthy();
    expect(isOpen()).toBe(false);
    act(() => field('Angle').blur());
    expect(isOpen()).toBe(true);
    act(() => field('Angle').focus());
    toggle();
    expect(screen.queryByRole('group', { name: 'Keypad' })).toBeNull();
    expect(isOpen()).toBe(true);
  });
});

describe('dragging', () => {
  it('sets the angle in its field and never throws', () => {
    setup();
    const angle = slider('Angle');
    pointer(angle, 'pointerDown', polar(70));
    expect(field('Angle').value).toBe('70');
    pointer(angle, 'pointerMove', polar(62));
    expect(field('Angle').value).toBe('62');
    expect(angle.getAttribute('aria-valuenow')).toBe('62');
    pointer(angle, 'pointerUp', polar(62));
    expect(field('Velocity').value).toBe('50');
    expect(onThrow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Throw' }));
    expect(onThrow).toHaveBeenCalledExactlyOnceWith({ angle: 62, velocity: 50 });
  });

  it('leaves the focus in the field, so typing goes on', () => {
    setup();
    field('Angle').focus();
    const canMoveFocus = fireEvent.mouseDown(slider('Velocity'));
    expect(canMoveFocus).toBe(false);
    pointer(slider('Angle'), 'pointerDown', polar(70));
    pointer(slider('Angle'), 'pointerUp', polar(70));
    const input = field('Angle');
    expect(document.activeElement).toBe(input);
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('70');
  });

  it('is mirrored for player 2', () => {
    setup({ player: 1 });
    pointer(slider('Angle'), 'pointerDown', polar(150));
    expect(field('Angle').value).toBe('30');
    // 320 pixels for 30 to 120, growing to the left.
    pointer(slider('Velocity'), 'pointerDown', { clientX: 180, clientY: 17 });
    expect(field('Velocity').value).toBe('75');
  });

  it('starts from the dial and moves the arrow in the same gesture', () => {
    setup();
    pointer(dial(), 'pointerDown', { clientX: 300, clientY: 300 });
    pointer(dial(), 'pointerMove', { clientX: 300, clientY: 280 });
    expect(isOpen()).toBe(true);
    expect(field('Angle').value).toBe('45');
    pointer(dial(), 'pointerMove', polar(30));
    expect(field('Angle').value).toBe('30');
    pointer(dial(), 'pointerUp', polar(30));
    fireEvent.click(dial(), { detail: 1 });
    expect(isOpen()).toBe(true);
  });

  it('keeps the value that was held when the finger rolls on release', () => {
    setup();
    const angle = slider('Angle');
    pointer(angle, 'pointerDown', polar(70));
    pointer(angle, 'pointerMove', polar(62));
    pointer(angle, 'pointerMove', polar(60), { after: 500 });
    expect(field('Angle').value).toBe('60');
    pointer(angle, 'pointerUp', polar(59), { after: 20 });
    expect(field('Angle').value).toBe('62');
  });

  it.each([
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['pointercancel', () => pointer(slider('Angle'), 'pointerCancel')],
  ])('%s restores the previous text, even an invalid one', (_, cancel) => {
    setup();
    fireEvent.input(field('Angle'), { target: { value: '4x' } });
    pointer(slider('Angle'), 'pointerDown', polar(70));
    pointer(slider('Angle'), 'pointerMove', polar(80));
    expect(field('Angle').value).toBe('80');
    cancel();
    expect(field('Angle').value).toBe('4x');
    pointer(slider('Angle'), 'pointerMove', polar(100));
    expect(field('Angle').value).toBe('4x');
    expect(isOpen()).toBe(true);
  });

  it('follows only the pointer that started', () => {
    setup();
    pointer(slider('Angle'), 'pointerDown', polar(70));
    pointer(slider('Angle'), 'pointerDown', polar(20), { pointerId: 2 });
    pointer(slider('Angle'), 'pointerMove', polar(20), { pointerId: 2 });
    expect(field('Angle').value).toBe('70');
  });

  it('ends when another finger throws, without touching the values of the next player', () => {
    const update = setup({ player: 1 });
    update({ player: 0 });
    pointer(dial(), 'pointerDown', { clientX: 300, clientY: 300 });
    pointer(dial(), 'pointerMove', polar(80));
    pointer(dial(), 'pointerMove', polar(70));
    update({ disabled: true });
    update({ player: 1 });
    pointer(dial(), 'pointerMove', polar(20));
    expect(field('Angle').value).toBe('45');
    update({ player: 0 });
    expect(field('Angle').value).toBe('70');
  });
});

describe('keyboard', () => {
  it('moves both sliders over the whole range of their fields', () => {
    setup();
    const press = (name: string, key: string) => fireEvent.keyDown(slider(name), { key });
    press('Angle', 'ArrowRight');
    press('Angle', 'PageUp');
    expect(field('Angle').value).toBe('56');
    press('Angle', 'End');
    expect(field('Angle').value).toBe('360');
    press('Velocity', 'ArrowDown');
    expect(field('Velocity').value).toBe('49');
    press('Velocity', 'Home');
    expect(slider('Velocity').getAttribute('aria-valuenow')).toBe('1');
  });
});

describe('typing from the arrow', () => {
  it('a digit continues in the field', () => {
    setup();
    fireEvent.keyDown(slider('Velocity'), { key: '8' });
    expect(document.activeElement).toBe(field('Velocity'));
  });

  it('Enter goes from the angle to the velocity, and from the velocity it throws', () => {
    setup();
    fireEvent.keyDown(slider('Angle'), { key: 'Enter' });
    expect(document.activeElement).toBe(field('Velocity'));
    expect(onThrow).not.toHaveBeenCalled();
    fireEvent.keyDown(slider('Velocity'), { key: 'Enter' });
    expect(onThrow).toHaveBeenCalledExactlyOnceWith({ angle: 45, velocity: 50 });
  });
});
