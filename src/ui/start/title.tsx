import { BLOCK, type Crater, createTitleArt, dotsToPath, type TitleArt } from './title-art';
import './title.css';

const CRATER: Crater = { x: 108, y: 33, radius: 10 };
const NAME = createTitleArt('gorillas', CRATER);
const EXTENSION = createTitleArt('.bas');

const BANANA_DOTS = [
  '........##',
  '........##',
  '.......###',
  '......####',
  '#....####.',
  '##.#####..',
  '.######...',
  '..####....',
];
const BANANA = dotsToPath(10, BANANA_DOTS.length, (x, y) => BANANA_DOTS[y]?.[x] === '#');

/** A round shape built with dots, centered on 0,0. */
function blast(radius: number): string {
  const size = radius * 2;
  return dotsToPath(size, size, (x, y) => Math.hypot(x + 0.5 - radius, y + 0.5 - radius) < radius);
}

const BLASTS = [
  { radius: 14, name: 'outer' },
  { radius: 9, name: 'inner' },
].map(({ radius, name }) => ({ radius, name, path: blast(radius) }));

/** Shadow of the letters, one layer per dot. */
const DEPTH = [3, 2, 1];

function Letters({ art, struck = false }: { art: TitleArt; struck?: boolean }) {
  return (
    <svg
      class="title__letters"
      viewBox={`0 0 ${art.columns * BLOCK} ${art.rows * BLOCK}`}
      style={{ '--columns': art.columns, '--rows': art.rows }}
      aria-hidden="true"
    >
      {DEPTH.map((offset) => (
        <g key={offset} class="title__depth" transform={`translate(${offset} ${offset})`}>
          <path d={art.walls} />
          {struck && <path class="title__rubble" d={art.rubble} />}
        </g>
      ))}
      <path class="title__walls" d={art.walls} />
      <path class="title__windows" d={art.windows} />
      {struck && (
        <>
          <path class="title__scorch" d={art.scorch} />
          <path class="title__rubble" d={art.rubble} />
          <path class="title__rubble title__windows" d={art.rubbleWindows} />
          <g transform={`translate(${CRATER.x} ${CRATER.y})`}>
            {BLASTS.map(({ radius, name, path }) => (
              <g key={name} class={`title__blast title__blast--${name}`}>
                <path d={path} transform={`translate(${-radius} ${-radius})`} />
              </g>
            ))}
            <g class="title__flight">
              <g class="title__arc">
                <g class="title__banana">
                  <path d={BANANA} transform="translate(-5 -4)" />
                </g>
              </g>
            </g>
          </g>
        </>
      )}
    </svg>
  );
}

/** On arrival a banana blows a crater in the title, which stays there. */
export function Title() {
  return (
    <h1 class="title">
      <span class="visually-hidden">gorillas.bas</span>
      <Letters art={NAME} struck />
      <Letters art={EXTENSION} />
    </h1>
  );
}
