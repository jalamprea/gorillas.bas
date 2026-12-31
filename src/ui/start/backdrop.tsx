import { type Building, createCity, createRng, WORLD_HEIGHT, WORLD_WIDTH } from '../../core';
import './backdrop.css';

const FAR = createCity(createRng(4)).buildings;
const NEAR = createCity(createRng(21)).buildings;

const WINDOW = { width: 3, height: 5, gapX: 9, gapY: 12, margin: 6 } as const;

/** Paths of the lit windows of a building. */
function litWindows({ x, width, top, detailSeed }: Building): string {
  const rng = createRng(detailSeed);
  const { width: w, height: h, gapX, gapY, margin } = WINDOW;
  let path = '';
  for (let wy = top + margin; wy < WORLD_HEIGHT; wy += gapY) {
    for (let wx = x + margin; wx + w <= x + width - 4; wx += gapX) {
      if (rng.oneIn(3)) path += `M${wx} ${wy}h${w}v${h}h${-w}z`;
    }
  }
  return path;
}

const LIGHTS = NEAR.map(litWindows).join('');

function outline(buildings: readonly Building[]): string {
  return buildings
    .map(({ x, width, top }) => `M${x} ${top}h${width}V${WORLD_HEIGHT}H${x}z`)
    .join('');
}

/** Night city behind the menus. Decorative. */
export function Backdrop() {
  return (
    <div class="backdrop">
      <svg
        class="backdrop__city"
        viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <path class="backdrop__far" d={outline(FAR)} />
        <path class="backdrop__near" d={outline(NEAR)} />
        <path class="backdrop__lights" d={LIGHTS} />
      </svg>
    </div>
  );
}
