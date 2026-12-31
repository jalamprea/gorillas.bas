// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { language } from '../../i18n';
import { ThrowControls, type ThrowControlsProps } from '.';

const onThrow = vi.fn();
const onHintDismiss = vi.fn();

const defaults: ThrowControlsProps = {
  player: 0,
  disabled: false,
  previousThrow: null,
  showHint: false,
  onHintDismiss,
  onThrow,
  coarsePointer: false,
};

function setup(props: Partial<ThrowControlsProps> = {}) {
  const view = render(<ThrowControls {...defaults} {...props} />);
  return (next: Partial<ThrowControlsProps>) =>
    view.rerender(<ThrowControls {...defaults} {...props} {...next} />);
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const type = (name: string, value: string) => fireEvent.input(field(name), { target: { value } });

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  language.value = 'en';
});

describe('throwing', () => {
  it('sends the typed values', () => {
    setup();
    type('Angle', '60');
    type('Velocity', ' 75 ');
    fireEvent.click(button('Throw'));
    expect(onThrow).toHaveBeenCalledExactlyOnceWith({ angle: 60, velocity: 75 });
  });

  it('Enter goes from angle to velocity and then throws', () => {
    setup();
    fireEvent.keyDown(field('Angle'), { key: 'Enter' });
    expect(document.activeElement).toBe(field('Velocity'));
    expect(onThrow).not.toHaveBeenCalled();
    fireEvent.keyDown(field('Velocity'), { key: 'Enter', repeat: true });
    expect(onThrow).not.toHaveBeenCalled();
    fireEvent.keyDown(field('Velocity'), { key: 'Enter' });
    expect(onThrow).toHaveBeenCalledExactlyOnceWith({ angle: 45, velocity: 50 });
  });

  it('keeps the values of each player between turns', () => {
    const update = setup();
    type('Angle', '60');
    update({ player: 1 });
    expect(field('Angle').value).toBe('45');
    type('Angle', '70');
    update({ player: 0 });
    expect(field('Angle').value).toBe('60');
    update({ player: 1 });
    expect(field('Angle').value).toBe('70');
  });

  it('cannot be used while disabled', () => {
    setup({ disabled: true });
    for (const control of [...screen.getAllByRole('textbox'), ...screen.getAllByRole('button')]) {
      expect(control.matches(':disabled') || control.closest('fieldset')?.disabled).toBe(true);
    }
    fireEvent.submit(screen.getByRole('form'));
    expect(onThrow).not.toHaveBeenCalled();
  });
});

describe('validation', () => {
  it('explains an invalid value, links the message and does not throw', () => {
    setup();
    type('Velocity', '400');
    expect(field('Velocity').getAttribute('aria-invalid')).toBe('false');
    fireEvent.click(button('Throw'));

    const input = field('Velocity');
    expect(onThrow).not.toHaveBeenCalled();
    expect(input.value).toBe('400');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input);
    const described = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
      .join(' ');
    expect(described).toContain("Velocity can't be more than 360. Use 1 to 360.");
  });

  it('checks on blur and clears the message when the value is fixed', () => {
    setup();
    type('Angle', '');
    fireEvent.blur(field('Angle'));
    expect(screen.getByText(/Angle is missing/)).toBeTruthy();
    type('Angle', '30');
    expect(screen.queryByText(/Angle is missing/)).toBeNull();
  });

  it('explains errors in Spanish', () => {
    language.value = 'es';
    setup();
    type('Ángulo', '4.5');
    fireEvent.click(button('Lanzar'));
    expect(screen.getByText('El ángulo debe ser un número entero de 0 a 360.')).toBeTruthy();
  });
});

describe('stepping', () => {
  it('arrows change the value by 1, or 10 with Shift', () => {
    setup();
    fireEvent.keyDown(field('Angle'), { key: 'ArrowUp' });
    expect(field('Angle').value).toBe('46');
    fireEvent.keyDown(field('Angle'), { key: 'ArrowDown', shiftKey: true });
    expect(field('Angle').value).toBe('36');
  });

  it('a tap steps once and holding repeats until release', () => {
    vi.useFakeTimers();
    setup();
    const plus = button('Increase velocity');
    fireEvent.pointerDown(plus);
    fireEvent.pointerUp(plus);
    fireEvent.click(plus, { detail: 1 });
    expect(field('Velocity').value).toBe('51');

    fireEvent.pointerDown(plus);
    advance(1000);
    fireEvent.pointerUp(plus);
    fireEvent.click(plus, { detail: 1 });
    const held = Number(field('Velocity').value);
    expect(held).toBeGreaterThan(55);
    advance(1000);
    expect(Number(field('Velocity').value)).toBe(held);
  });

  it('stops repeating when the controls are disabled', () => {
    vi.useFakeTimers();
    const update = setup();
    fireEvent.pointerDown(button('Increase angle'));
    advance(600);
    update({ disabled: true });
    const value = field('Angle').value;
    advance(1000);
    expect(field('Angle').value).toBe(value);
  });
});

describe('focus', () => {
  it('goes to the arrow when a turn starts with a fine pointer', () => {
    const update = setup({ disabled: true });
    expect(document.activeElement).toBe(document.body);
    update({ disabled: false });
    expect(document.activeElement).toBe(screen.getByRole('slider', { name: 'Angle' }));
  });

  it('is left alone on touch devices', () => {
    setup({ coarsePointer: true });
    expect(document.activeElement).toBe(document.body);
  });

  it('is not taken from an open dialog', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.innerHTML = '<button>Resume</button>';
    document.body.append(dialog);
    dialog.querySelector('button')?.focus();
    setup();
    expect(document.activeElement?.textContent).toBe('Resume');
    dialog.remove();
  });
});

describe('keypad', () => {
  it('only exists on touch devices, while a field is active', () => {
    setup();
    expect(field('Angle').inputMode).toBe('numeric');
    expect(screen.queryByRole('group', { name: 'Keypad' })).toBeNull();
    cleanup();

    setup({ coarsePointer: true });
    expect(field('Angle').inputMode).toBe('none');
    expect(screen.queryByRole('group', { name: 'Keypad' })).toBeNull();
    act(() => field('Angle').focus());
    expect(screen.getByRole('group', { name: 'Keypad' })).toBeTruthy();
    act(() => field('Angle').blur());
    expect(screen.queryByRole('group', { name: 'Keypad' })).toBeNull();
  });

  it('replaces the selected value, deletes, advances and throws', () => {
    setup({ coarsePointer: true });
    act(() => field('Angle').focus());
    for (const key of ['1', '2', '3']) fireEvent.click(button(key));
    fireEvent.click(button('Delete'));
    expect(field('Angle').value).toBe('12');
    fireEvent.click(button('Next'));
    expect(document.activeElement).toBe(field('Velocity'));
    for (const key of ['8', '0']) fireEvent.click(button(key));
    const throwKeys = screen.getAllByRole('button', { name: 'Throw' });
    fireEvent.click(throwKeys.at(-1)!);
    expect(onThrow).toHaveBeenCalledExactlyOnceWith({ angle: 12, velocity: 80 });
    expect(screen.queryByRole('group', { name: 'Keypad' })).toBeNull();
  });
});

describe('help', () => {
  it('shows the previous throw as part of each field', () => {
    setup({ previousThrow: { angle: 33, velocity: 88 } });
    expect(screen.getByText('last 33')).toBeTruthy();
    expect(screen.getByText('last 88')).toBeTruthy();
  });

  it('the hint stays during a press, so that nothing moves under the finger', () => {
    setup({ showHint: true });
    const press = button('Throw');
    fireEvent.pointerDown(press);
    fireEvent.mouseDown(press);
    fireEvent.pointerUp(press);
    fireEvent.mouseUp(press);
    expect(onHintDismiss).not.toHaveBeenCalled();
    fireEvent.click(press);
    expect(onThrow).toHaveBeenCalledOnce();
    expect(onHintDismiss).toHaveBeenCalledOnce();
  });

  it('the hint leaves its place to the keypad', () => {
    setup({ showHint: true, coarsePointer: true });
    act(() => field('Angle').focus());
    expect(onHintDismiss).toHaveBeenCalledOnce();
  });

  it('typing hides the hint and keeps the new text', () => {
    const update = setup({ showHint: true });
    onHintDismiss.mockImplementation(() => update({ showHint: false }));
    type('Angle', '72');
    expect(screen.queryByText(/Wind pushes the banana/)).toBeNull();
    expect(field('Angle').value).toBe('72');
  });

  it('the hint goes away with the first interaction, not with automatic focus', () => {
    setup({ showHint: true });
    expect(screen.getByText(/Wind pushes the banana/)).toBeTruthy();
    expect(onHintDismiss).not.toHaveBeenCalled();
    fireEvent.pointerDown(button('Increase angle'));
    fireEvent.click(button('Increase angle'));
    expect(onHintDismiss).toHaveBeenCalledOnce();
  });
});
