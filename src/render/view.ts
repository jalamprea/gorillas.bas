import type { Point } from '../core';
import type { CameraState, Extent, Placement, Size } from './camera';
import { clampCenter, isSettled, moveCamera, placeActive, placeScene } from './camera';
import { context2d, createCanvas } from './pixels';
import type { CameraName } from './types';

/** A canvas on the page, kept at one canvas pixel per screen pixel. */
export class View {
  size: Size = { width: 0, height: 0 };
  readonly ctx: CanvasRenderingContext2D;
  private readonly observer: ResizeObserver;
  private ratio = 0;
  private ratioQuery: MediaQueryList | null = null;
  private position: CameraState | null = null;
  private enlarged: HTMLCanvasElement | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly camera: CameraName,
    private readonly onResize: () => void,
  ) {
    this.ctx = context2d(canvas);
    this.observer = new ResizeObserver(this.measure);
    this.observer.observe(canvas);
    this.watchRatio();
    this.measure();
  }

  dispose(): void {
    this.observer.disconnect();
    this.ratioQuery?.removeEventListener('change', this.onRatioChange);
  }

  get visible(): boolean {
    return this.size.width > 0 && this.size.height > 0;
  }

  get placement(): Placement {
    return this.position ? placeActive(this.size, this.position) : placeScene(this.size);
  }

  /** Not every ratio change is announced, so check again before drawing. */
  refresh(): void {
    if (window.devicePixelRatio !== this.ratio) this.onRatioChange();
  }

  /** Returns true while the camera still has to move. */
  follow(focus: Point, ms: number, smoothMs: number): boolean {
    if (this.camera !== 'active' || !this.visible) return false;
    const target = clampCenter(this.size, focus);
    if (!this.position || smoothMs === 0) {
      this.position = { ...target, vx: 0, vy: 0 };
      return false;
    }
    this.position = moveCamera(this.position, target, ms, smoothMs);
    if (!isSettled(this.position, target)) return true;
    this.position = { ...target, vx: 0, vy: 0 };
    return false;
  }

  /** Forget where the camera was, so the next `follow` cuts straight to its target. */
  cut(): void {
    this.position = null;
  }

  /** Copy the frame, moved by `shake` world pixels. */
  blit(frame: HTMLCanvasElement, extent: Extent, background: string, shake: Point): void {
    const { ctx, canvas, size } = this;
    // Changing the size erases the canvas, so it only happens right before drawing.
    if (canvas.width !== size.width) canvas.width = size.width;
    if (canvas.height !== size.height) canvas.height = size.height;

    const { scale, x, y } = this.placement;
    ctx.globalAlpha = 1;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size.width, size.height);

    const whole = Number.isInteger(scale);
    const source = whole ? frame : this.enlarge(frame, Math.ceil(scale));
    ctx.imageSmoothingEnabled = !whole;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      source,
      Math.round(x + (extent.left + shake.x) * scale),
      Math.round(y + (extent.top + shake.y) * scale),
      frame.width * scale,
      frame.height * scale,
    );
  }

  /** Pixels stay square and even at any scale by enlarging first and shrinking after. */
  private enlarge(frame: HTMLCanvasElement, times: number): HTMLCanvasElement {
    if (times === 1) return frame;
    const width = frame.width * times;
    const height = frame.height * times;
    if (this.enlarged?.width !== width || this.enlarged.height !== height) {
      this.enlarged = createCanvas(width, height);
    }
    const ctx = context2d(this.enlarged);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame, 0, 0, width, height);
    return this.enlarged;
  }

  private readonly measure = (): void => {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.ratio = window.devicePixelRatio;
    const size = {
      width: Math.round(width * this.ratio),
      height: Math.round(height * this.ratio),
    };
    if (size.width === this.size.width && size.height === this.size.height) return;
    this.size = size;
    this.cut();
    this.onResize();
  };

  private readonly onRatioChange = (): void => {
    this.watchRatio();
    this.measure();
  };

  /** Moving to another screen changes the ratio without resizing the element. */
  private watchRatio(): void {
    this.ratioQuery?.removeEventListener('change', this.onRatioChange);
    this.ratioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    this.ratioQuery.addEventListener('change', this.onRatioChange);
  }
}
