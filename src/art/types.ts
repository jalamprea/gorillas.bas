/** Pixel art stored as data: one character per pixel, looked up in the palette. */
export interface PixelSprite {
  readonly width: number;
  readonly height: number;
  /** `height` strings of `width` characters. A space or a dot is transparent. */
  readonly rows: readonly string[];
  /** Character to CSS color. */
  readonly palette: Readonly<Record<string, string>>;
}

/** Arms are named from the point of view of the screen. */
export type GorillaPose = 'idle' | 'leftArmUp' | 'rightArmUp' | 'bothArmsUp';

export interface GorillaArt {
  readonly id: string;
  /** Key in the gorilla names dictionary. */
  readonly nameKey: string;
  /** Every pose is exactly GORILLA_SIZE x GORILLA_SIZE and matches GORILLA_HIT_BOXES. */
  readonly poses: Readonly<Record<GorillaPose, PixelSprite>>;
  /** Square profile picture. */
  readonly portrait: PixelSprite;
}

export interface SceneArt {
  /** Falls back to the default gorilla for unknown ids. */
  gorilla(id: string): GorillaArt;
  /** Rotation frames, in order. */
  readonly banana: readonly PixelSprite[];
  readonly sun: { readonly happy: PixelSprite; readonly shocked: PixelSprite };
}
