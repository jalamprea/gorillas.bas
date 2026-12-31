import { findGorilla } from './gorillas';
import { isTransparent } from './layers';
import type { GorillaPose, PixelSprite } from './types';

const pathCache = new WeakMap<PixelSprite, ReadonlyMap<string, string>>();

/** One SVG path per character, with neighbors of the same row merged. */
function spritePaths(sprite: PixelSprite): ReadonlyMap<string, string> {
  const cached = pathCache.get(sprite);
  if (cached) return cached;
  const paths = new Map<string, string>();
  sprite.rows.forEach((row, y) => {
    for (const run of row.matchAll(/(.)\1*/g)) {
      const char = run[1]!;
      if (isTransparent(char)) continue;
      const width = run[0].length;
      paths.set(char, `${paths.get(char) ?? ''}M${run.index} ${y}h${width}v1h-${width}z`);
    }
  });
  pathCache.set(sprite, paths);
  return paths;
}

interface ImageProps {
  /** Side in CSS pixels. Multiples of the sprite size (30 or 32) give even pixels. */
  readonly size: number;
  /** Accessible name. Without it the image is decorative. */
  readonly label?: string;
  readonly class?: string;
}

function PixelImage({
  sprite,
  size,
  label,
  class: className,
}: ImageProps & { sprite: PixelSprite }) {
  return (
    <svg
      class={className}
      width={size}
      height={size}
      viewBox={`0 0 ${sprite.width} ${sprite.height}`}
      shape-rendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {[...spritePaths(sprite)].map(([char, path]) => (
        <path key={char} fill={sprite.palette[char]} d={path} />
      ))}
    </svg>
  );
}

export function GorillaPortrait({ id, ...image }: ImageProps & { readonly id: string }) {
  return <PixelImage sprite={findGorilla(id).portrait} {...image} />;
}

export function GorillaFigure({
  id,
  pose = 'idle',
  ...image
}: ImageProps & { readonly id: string; readonly pose?: GorillaPose }) {
  return <PixelImage sprite={findGorilla(id).poses[pose]} {...image} />;
}
