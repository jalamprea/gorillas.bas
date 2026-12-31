// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { language } from '../i18n';
import {
  GorillaFigure,
  GorillaPortrait,
  type PixelSprite,
  rasterize,
  useGorillaName,
} from './index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  language.value = 'en';
});

describe('gorilla images', () => {
  it('is decorative unless it has a label', () => {
    const { container } = render(<GorillaPortrait id="snow" size={64} />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();

    render(<GorillaPortrait id="snow" size={64} label="Snowy" />);
    expect(screen.getByRole('img', { name: 'Snowy' })).toBeTruthy();
  });

  it('draws the requested pose and falls back for unknown ids', () => {
    const markup = (id: string, pose: 'idle' | 'leftArmUp') =>
      render(<GorillaFigure id={id} pose={pose} size={60} />).container.innerHTML;
    expect(markup('snow', 'leftArmUp')).not.toBe(markup('snow', 'idle'));
    expect(markup('nobody', 'idle')).toBe(markup('rusty', 'idle'));
  });

  it('names a gorilla in the current language', () => {
    const Name = () => <p>{useGorillaName('snow')}</p>;
    language.value = 'es';
    render(<Name />);
    expect(screen.getByText('Nieve')).toBeTruthy();
  });
});

describe('rasterize', () => {
  it('paints one canvas pixel per sprite pixel, once per sprite', () => {
    const painted: unknown[][] = [];
    class FakeCanvas {
      constructor(
        readonly width: number,
        readonly height: number,
      ) {}
      getContext() {
        return {
          fillStyle: '',
          fillRect(...area: number[]) {
            painted.push([this.fillStyle, ...area]);
          },
        };
      }
    }
    vi.stubGlobal('OffscreenCanvas', FakeCanvas);
    const sprite: PixelSprite = {
      width: 3,
      height: 2,
      rows: ['a. ', '.ab'],
      palette: { a: 'red', b: 'blue' },
    };

    const canvas = rasterize(sprite);

    expect([canvas.width, canvas.height]).toEqual([3, 2]);
    expect(painted).toEqual([
      ['red', 0, 0, 1, 1],
      ['red', 1, 1, 1, 1],
      ['blue', 2, 1, 1, 1],
    ]);
    expect(rasterize(sprite)).toBe(canvas);
    expect(painted).toHaveLength(3);
  });
});
